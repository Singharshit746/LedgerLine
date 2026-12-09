import type { ResearchCase, GoldClaim } from '../data/researchCases.ts'
import type { RunRecord } from '../types.ts'
import { hasVerbatimQuote } from './evidence.ts'
import { legacyClaims, type LedgerClaim } from './claims.ts'
import { segmentTranscript } from './transcript.ts'
import { maximumMatching } from './matching.ts'

const lex = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
const stop = new Set([
  'the',
  'a',
  'an',
  'to',
  'i',
  'we',
  'will',
  'do',
  'it',
  'for',
  'by',
  'on',
  'and',
])
const tokens = (text: string) =>
  new Set(
    lex(text)
      .split(' ')
      .filter((word) => word && !stop.has(word)),
  )
const ratio = (n: number, d: number) => (d ? n / d : 0)
const f1 = (precision: number, recall: number) => ratio(2 * precision * recall, precision + recall)

function evidenceSupportsGold(claim: LedgerClaim, label: GoldClaim) {
  return [
    ...claim.evidence,
    ...claim.fields.flatMap(({ evidence }) => evidence),
    ...claim.contradictions,
  ].some(
    ({ quote }) => hasVerbatimQuote(label.quote, quote) || hasVerbatimQuote(quote, label.quote),
  )
}

function matchQuality(claim: LedgerClaim, label: GoldClaim): number {
  if (claim.kind !== label.kind) return 0
  if (lex(claim.text) === lex(label.text)) return 2
  const expected = tokens(label.text)
  const actual = tokens(claim.text)
  const overlap = [...actual].filter((word) => expected.has(word)).length
  const sameEvidence = evidenceSupportsGold(claim, label)
  return overlap >= 2 && sameEvidence && ratio(overlap, Math.max(expected.size, actual.size)) >= 0.5
    ? 1
    : 0
}

export function scoreResearchCase(sample: ResearchCase, record: RunRecord) {
  const { transcript, participants, gold } = sample
  const claims =
    record.claims ??
    legacyClaims(record.result, segmentTranscript(transcript, participants), sample.meetingDate)
  const candidates = claims.map((claim) =>
    gold
      .map((label, index) => ({ index, quality: matchQuality(claim, label) }))
      .filter(({ quality }) => quality > 0)
      .sort((a, b) => b.quality - a.quality)
      .map(({ index }) => index),
  )
  const matching = maximumMatching(candidates)
  const matched = claims.flatMap((claim, index) => {
    const label = gold[matching.get(index) ?? -1]
    return label ? [{ claim, label }] : []
  })
  const counts = (kind: 'action' | 'decision') => {
    const correct = matched.filter(({ label }) => label.kind === kind).length
    const precision = ratio(correct, claims.filter((claim) => claim.kind === kind).length)
    const recall = ratio(correct, gold.filter((label) => label.kind === kind).length)
    return { precision, recall, f1: f1(precision, recall) }
  }
  const actionMatches = matched.filter(({ label }) => label.kind === 'action')
  const recognizedActions = claims.filter(({ kind }) => kind === 'action').length
  const namedOwners = (owners: string[]) => owners.map(lex).sort().join('|')
  const decisions = counts('decision')
  const actions = counts('action')
  const rawSchema = record.meta.trace.steps.flatMap((step) =>
    step.rawSchemaValid === undefined ? [] : [step.rawSchemaValid],
  )
  const unmergedKeys = [
    ...record.result.action_items.map(({ task }) => 'action:' + lex(task)),
    ...record.result.decisions.map(({ statement }) => 'decision:' + lex(statement)),
    ...record.result.ambiguous_items.map(({ description }) => 'ambiguity:' + lex(description)),
  ]
  const duplicates =
    record.meta.duplicatesMerged ?? unmergedKeys.length - new Set(unmergedKeys).size
  const evaluatedUnsupported = claims.filter(
    (claim, index) =>
      !matching.has(index) ||
      claim.verification === 'unsupported' ||
      (claim.verification === 'contradicted' && !gold[matching.get(index) ?? -1]?.contradicted),
  )
  return {
    matches: matched.map(({ claim, label }) => ({
      claimId: claim.id,
      goldId: label.id,
      quality: matchQuality(claim, label) === 2 ? 'exact label' : 'label and source overlap',
    })),
    metrics: {
      decisionPrecision: decisions.precision,
      decisionRecall: decisions.recall,
      decisionF1: decisions.f1,
      actionPrecision: actions.precision,
      actionRecall: actions.recall,
      actionF1: actions.f1,
      ownerAccuracy: ratio(
        actionMatches.filter(
          ({ claim, label }) => namedOwners(claim.owners) === namedOwners(label.owners),
        ).length,
        recognizedActions,
      ),
      deadlineAccuracy: ratio(
        actionMatches.filter(({ claim, label }) => claim.deadline.date === label.deadline).length,
        recognizedActions,
      ),
      evidenceQuoteValidity: ratio(
        claims.filter((claim) =>
          claim.evidence.some(({ quote }) => hasVerbatimQuote(transcript, quote)),
        ).length,
        claims.length,
      ),
      evidenceSupportAccuracy: ratio(
        matched.filter(({ claim, label }) => evidenceSupportsGold(claim, label)).length,
        claims.length,
      ),
      unsupportedClaimRate: ratio(evaluatedUnsupported.length, claims.length),
      duplicateRate: ratio(duplicates, record.meta.extractionCount ?? unmergedKeys.length),
      conditionalAccuracy: ratio(
        matched.filter(
          ({ claim, label }) =>
            label.commitment === 'conditional' && claim.commitment === 'conditional',
        ).length,
        gold.filter(({ commitment }) => commitment === 'conditional').length,
      ),
      contradictionAccuracy: ratio(
        matched.filter(
          ({ claim, label }) =>
            label.contradicted &&
            (claim.verification === 'contradicted' ||
              claim.commitment === 'cancelled' ||
              claim.commitment === 'rejected'),
        ).length,
        gold.filter(({ contradicted }) => contradicted).length,
      ),
      rawSchemaValidity: rawSchema.length
        ? ratio(rawSchema.filter(Boolean).length, rawSchema.length)
        : null,
      finalSchemaValidity: Number(record.meta.schemaValid),
      latencyMs: record.meta.source === 'live' ? record.meta.trace.totalMs : null,
      tokens: record.meta.trace.steps.some(({ usage }) => usage?.total !== undefined)
        ? record.meta.trace.steps.reduce((sum, { usage }) => sum + (usage?.total ?? 0), 0)
        : null,
    },
  }
}
