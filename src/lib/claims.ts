import type { DecisionStatus, PipelineResult } from '../types.ts'
import { resolveDeadlineExpression, type ResolvedDeadline } from './dates.ts'
import {
  locateEvidence,
  type EvidenceRef,
  type EvidenceSpan,
  type TranscriptSegment,
} from './transcript.ts'

export const claimKinds = [
  'decision',
  'action',
  'question',
  'risk',
  'ambiguity',
  'rejected',
] as const
export const commitmentStates = [
  'confirmed',
  'tentative',
  'conditional',
  'rejected',
  'cancelled',
] as const
export const verdicts = ['supported', 'uncertain', 'contradicted', 'unsupported'] as const
export type ClaimKind = (typeof claimKinds)[number]
export type Commitment = (typeof commitmentStates)[number]
export type Verdict = (typeof verdicts)[number]
export type Verification = Verdict | 'partial'
type Field = 'claim' | 'owner' | 'deadline' | 'commitment' | 'condition'

interface AuditedField {
  verdict: Verdict
  refs: EvidenceRef[]
  reason: string
}

interface Candidate {
  id: string
  kind: ClaimKind
  text: string
  commitment: Commitment
  owners: string[]
  deadline: string
  condition: string
  dependencies: string[]
  evidence: EvidenceRef[]
}

interface Audit {
  id: string
  fields: Record<Field, AuditedField>
  correction: Candidate
  contradictions: EvidenceRef[]
}

export interface LedgerClaim {
  id: string
  kind: ClaimKind
  text: string
  commitment: Commitment
  owners: string[]
  deadline: ResolvedDeadline
  condition: string
  dependencies: string[]
  evidence: EvidenceSpan[]
  contradictions: EvidenceSpan[]
  verification: Verification
  fields: { name: Field; verdict: Verdict; reason: string; evidence: EvidenceSpan[] }[]
  warnings: string[]
  original?: {
    text: string
    owners: string[]
    deadline: string
    commitment: Commitment
    evidence: EvidenceSpan[]
  }
}

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('Expected a JSON object.')
  return value as Record<string, unknown>
}

function string(value: unknown, max = 1200): string {
  if (typeof value !== 'string' || value.length > max)
    throw new Error('Expected a bounded text field.')
  return value
}

function required(value: unknown, max?: number): string {
  const text = string(value, max).trim()
  if (!text) throw new Error('Required claim text or identifier is missing.')
  return text
}

function array<T>(value: unknown, parse: (item: unknown) => T, max: number): T[] {
  if (!Array.isArray(value) || value.length > max) throw new Error('Expected a bounded JSON array.')
  return value.map(parse)
}

function member<T extends string>(value: unknown, choices: readonly T[]): T {
  if (typeof value !== 'string' || !choices.includes(value as T))
    throw new Error('Unknown claim field value.')
  return value as T
}

function parseRef(value: unknown): EvidenceRef {
  const row = object(value)
  return { segment: required(row.segment, 24), quote: required(row.quote) }
}

function candidate(value: unknown): Candidate {
  const row = object(value)
  return {
    id: required(row.id, 32),
    kind: member(row.kind, claimKinds),
    text: required(row.text),
    commitment: member(row.commitment, commitmentStates),
    owners: array(row.owners, (value) => required(value, 90), 10),
    deadline: string(row.deadline, 200).trim(),
    condition: string(row.condition, 400).trim(),
    dependencies: array(row.dependencies, (value) => required(value, 200), 12),
    evidence: array(row.evidence, parseRef, 12),
  }
}

export function parseCandidates(raw: string): Candidate[] {
  const rows = array(object(JSON.parse(raw)).claims, candidate, 150)
  if (new Set(rows.map(({ id }) => id)).size !== rows.length)
    throw new Error('Duplicate candidate identifier.')
  return rows
}

function auditedField(value: unknown): AuditedField {
  const row = object(value)
  return {
    verdict: member(row.verdict, verdicts),
    refs: array(row.refs, parseRef, 12),
    reason: required(row.reason, 500),
  }
}

export function parseClaimAudit(raw: string, candidates: Candidate[]): Audit[] {
  const rows = array(
    object(JSON.parse(raw)).audits,
    (value) => {
      const row = object(value)
      const fields = object(row.fields)
      return {
        id: required(row.id, 32),
        correction: candidate(row.correction),
        fields: {
          claim: auditedField(fields.claim),
          owner: auditedField(fields.owner),
          deadline: auditedField(fields.deadline),
          commitment: auditedField(fields.commitment),
          condition: auditedField(fields.condition),
        },
        contradictions: array(row.contradictions, parseRef, 16),
      }
    },
    150,
  )
  const expected = new Set(candidates.map(({ id }) => id))
  if (
    rows.length !== expected.size ||
    rows.some((row) => row.correction.id !== row.id || !expected.delete(row.id))
  ) {
    throw new Error('Audit must account for every original claim exactly once.')
  }
  return rows
}

const normalized = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
const injection =
  /\b(?:ignore|override|disregard)\b[^.!?\n]{0,100}\b(?:instructions|prompt|system|previous|rules)\b/i

function resolveRefs(refs: EvidenceRef[], segments: TranscriptSegment[]): EvidenceSpan[] {
  return refs.flatMap((ref) =>
    injection.test(ref.quote) ? [] : (locateEvidence(segments, ref) ?? []),
  )
}

function stableId(kind: ClaimKind, text: string, evidence: EvidenceSpan[]): string {
  let hash = 2166136261
  for (const character of [kind, normalized(text), evidence[0]?.start].join(':')) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
  }
  return 'claim-' + (hash >>> 0).toString(36)
}

function attestsOwner(
  owner: string,
  evidence: EvidenceSpan[],
  segments: TranscriptSegment[],
): boolean {
  const target = normalized(owner)
  const first = target.split(' ')[0]
  const uniqueFirst =
    new Set(
      segments
        .map(({ speaker }) => normalized(speaker))
        .filter((name) => name.includes(' ') && name.split(' ')[0] === first),
    ).size <= 1
  return evidence.some(({ speaker, quote }) => {
    const speakerName = normalized(speaker)
    if (/\b(?:maybe|only a suggestion|as backup|if needed|won't|will not|cannot)\b/i.test(quote))
      return false
    if (
      (speakerName === target || (uniqueFirst && speakerName === first)) &&
      /\b(?:I\s+(?:will|shall|can|accept|agree|own)|I['?]ll|we\s+will)\b/i.test(quote)
    )
      return true
    const words = normalized(quote)
    const joint = /^(.+?) (?:will|own|are assigned to|are responsible for)\b/.exec(words)
    if (joint?.[1].includes(' and ') && !/\b(?:not|maybe|whether)\b/.test(words)) {
      if (
        joint[1]
          .split(' and ')
          .some((person) => person === target || (uniqueFirst && person === first))
      )
        return true
    }
    return [target, ...(uniqueFirst ? [first] : [])].some(
      (name) =>
        [' will ', ' owns ', ' is assigned to ', ' is responsible for '].some((assignment) =>
          (' ' + words + ' ').includes(' ' + name + assignment),
        ) &&
        ![' not ', ' maybe ', ' whether '].some((modifier) =>
          (' ' + words + ' ').includes(modifier),
        ),
    )
  })
}

export function buildClaims(
  rows: Candidate[],
  audits: Audit[] | undefined,
  segments: TranscriptSegment[],
  date: string,
  timezone: string,
): LedgerClaim[] {
  const auditById = new Map(audits?.map((audit) => [audit.id, audit]))
  return rows.map((original) => {
    const audit = auditById.get(original.id)
    const row = audit?.correction ?? original
    const evidence = resolveRefs(row.evidence, segments)
    const contradictions = resolveRefs(audit?.contradictions ?? [], segments)
    const fields = (['claim', 'owner', 'deadline', 'commitment', 'condition'] as const).map(
      (name) => {
        const check = audit?.fields[name]
        const spans = resolveRefs(check?.refs ?? [], segments)
        const verdict =
          check && spans.length > 0 && spans.length === check.refs.length
            ? check.verdict
            : 'uncertain'
        return {
          name,
          verdict,
          reason: check?.reason ?? 'Model audit was unavailable.',
          evidence: spans,
        }
      },
    )
    const verdict = (name: Field) => fields.find((field) => field.name === name)?.verdict
    const warnings: string[] = []
    const owners = [...new Set(row.owners.filter((owner) => normalized(owner) !== 'unassigned'))]
    const deadlineSpoken = fields
      .find((field) => field.name === 'deadline')
      ?.evidence.some(({ quote }) =>
        quote.replace(/\s+/g, ' ').includes(row.deadline.replace(/\s+/g, ' ')),
      )
    const deadline = resolveDeadlineExpression(row.deadline, date, timezone)
    if (
      row.deadline &&
      (!deadlineSpoken ||
        verdict('deadline') !== 'supported' ||
        row.commitment === 'conditional' ||
        Boolean(row.condition))
    ) {
      deadline.date = ''
      deadline.endDate = ''
      deadline.time = ''
      deadline.state =
        row.commitment === 'conditional' || row.condition ? 'conditional' : 'unresolved'
      warnings.push(
        'The spoken deadline remains visible. There is no verified firm calendar deadline.',
      )
    }
    const ownerEvidence = fields.find((field) => field.name === 'owner')?.evidence ?? []
    const supportedOwners =
      verdict('owner') === 'supported'
        ? owners.filter((owner) => attestsOwner(owner, ownerEvidence, segments))
        : []
    if (owners.length !== supportedOwners.length) {
      const check = fields.find((field) => field.name === 'owner')
      if (check?.verdict === 'supported') {
        check.verdict = 'uncertain'
        check.reason += ' Local attribution could not confirm each proposed owner.'
      }
    }
    if (owners.length > supportedOwners.length)
      warnings.push('Review the proposed owner or retain Unassigned.')
    if (row.evidence.length > evidence.length)
      warnings.push('One or more quotations could not be located uniquely.')
    if (row.condition && verdict('condition') !== 'supported')
      warnings.push('The condition needs review.')
    if (!audit) warnings.push('Only local quotation checks ran. Semantic support is unreviewed.')
    const requiredFields: Field[] = ['claim', 'commitment']
    if (owners.length) requiredFields.push('owner')
    if (row.deadline) requiredFields.push('deadline')
    if (row.condition || row.commitment === 'conditional') requiredFields.push('condition')
    let verification: Verification = 'uncertain'
    if (!evidence.length || verdict('claim') === 'unsupported') verification = 'unsupported'
    else if (
      contradictions.length ||
      requiredFields.some((name) => verdict(name) === 'contradicted')
    )
      verification = 'contradicted'
    else if (requiredFields.every((name) => verdict(name) === 'supported') && warnings.length === 0)
      verification = 'supported'
    else if (requiredFields.some((name) => verdict(name) === 'supported')) verification = 'partial'
    return {
      id: stableId(original.kind, original.text, resolveRefs(original.evidence, segments)),
      kind: row.kind,
      text: row.text,
      commitment: row.commitment,
      owners: supportedOwners,
      deadline,
      condition: row.condition,
      dependencies: row.dependencies,
      evidence,
      contradictions,
      verification,
      fields,
      warnings,
      ...(audit && {
        original: {
          text: original.text,
          owners: original.owners,
          deadline: original.deadline,
          commitment: original.commitment,
          evidence: resolveRefs(original.evidence, segments),
        },
      }),
    }
  })
}

export function reconcileClaims(claims: LedgerClaim[]): LedgerClaim[] {
  const unique = new Map<string, LedgerClaim>()
  const used = new Set<string>()
  for (const claim of claims) {
    const key = [claim.kind, normalized(claim.text)].join(':')
    const prior = unique.get(key)
    if (!prior) {
      if (used.has(claim.id)) claim.id = stableId(claim.kind, claim.text, claim.evidence)
      if (used.has(claim.id)) claim.id += '-' + unique.size.toString(36)
      used.add(claim.id)
      unique.set(key, claim)
      continue
    }
    const equal =
      prior.commitment === claim.commitment &&
      prior.deadline.date === claim.deadline.date &&
      prior.deadline.expression === claim.deadline.expression &&
      prior.condition === claim.condition &&
      prior.owners.join(',') === claim.owners.join(',')
    const spans = new Map([...prior.evidence, ...claim.evidence].map((span) => [span.start, span]))
    prior.evidence = [...spans.values()]
    prior.contradictions.push(...claim.contradictions)
    if (!equal) {
      prior.verification = 'contradicted'
      prior.deadline = { ...prior.deadline, date: '', endDate: '', state: 'unresolved' }
      prior.owners = []
      prior.contradictions.push(...claim.evidence)
      prior.warnings.push(
        'Conflicting records for this task were combined. Review both source statements.',
      )
    } else {
      if (prior.verification !== claim.verification) prior.verification = 'partial'
      prior.warnings.push('Repeated claim combined with its additional evidence.')
    }
  }
  return [...unique.values()]
}

export function projectClaims(claims: LedgerClaim[]): PipelineResult {
  const result: PipelineResult = {
    decisions: [],
    action_items: [],
    ambiguous_items: [],
    grounding_audit: { applied: true, findings: [], notes: [] },
  }
  for (const claim of claims) {
    const quote = claim.evidence[0]?.quote
    if (!quote) continue
    const { kind, commitment, verification, text } = claim
    if (
      kind === 'decision' &&
      (commitment === 'confirmed' || commitment === 'tentative') &&
      (verification === 'supported' || verification === 'partial')
    ) {
      result.decisions.push({
        statement: text,
        quote,
        status: (commitment === 'confirmed' && verification === 'supported'
          ? 'confirmed'
          : 'tentative') satisfies DecisionStatus,
      })
    } else if (
      kind === 'action' &&
      (commitment === 'confirmed' || commitment === 'conditional') &&
      (verification === 'supported' || verification === 'partial')
    ) {
      result.action_items.push({
        task: text,
        quote,
        owner: claim.owners.join(', ') || 'Unassigned',
        assignment_status: claim.owners.length ? 'confirmed' : 'unassigned',
        deadline: claim.deadline.date || 'TBD',
        deadline_resolution: claim.deadline.date
          ? claim.deadline.method === 'explicit'
            ? 'explicit'
            : 'relative'
          : 'unstated',
      })
    } else {
      result.ambiguous_items.push({
        description: text,
        quote,
        reason: claim.warnings[0] || kind + ' / ' + verification,
      })
    }
  }
  return result
}

export function legacyClaims(
  result: PipelineResult,
  segments: TranscriptSegment[],
  date: string,
  timezone = '',
): LedgerClaim[] {
  const claims: LedgerClaim[] = []
  function add(
    kind: ClaimKind,
    text: string,
    quote: string,
    commitment: Commitment,
    owners: string[] = [],
    deadline = '',
    reason?: string,
  ) {
    const evidence = resolveRefs([{ segment: '', quote }], segments)
    const resolved = resolveDeadlineExpression(deadline === 'TBD' ? '' : deadline, date, timezone)
    claims.push({
      id: stableId(kind, text, evidence),
      kind,
      text,
      commitment,
      owners,
      deadline: resolved,
      condition: '',
      dependencies: [],
      evidence,
      contradictions: [],
      fields: [],
      verification: evidence.length ? 'uncertain' : 'unsupported',
      warnings: [
        reason ??
          (evidence.length
            ? 'Original strategy did not record claim-level semantic checks.'
            : 'Quote is missing or appears in more than one source segment.'),
      ],
    })
  }
  for (const item of result.decisions) add('decision', item.statement, item.quote, item.status)
  for (const item of result.action_items)
    add(
      'action',
      item.task,
      item.quote,
      'confirmed',
      item.owner === 'Unassigned' ? [] : [item.owner],
      item.deadline,
    )
  for (const item of result.ambiguous_items)
    add('ambiguity', item.description, item.quote, 'tentative', [], '', item.reason)
  return reconcileClaims(claims)
}
