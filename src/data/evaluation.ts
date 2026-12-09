import { isSchemaValid } from '../lib/json.ts'
import { hasVerbatimQuote } from '../lib/evidence.ts'
import { samples } from './samples.ts'
import { demoOutputs } from './demoOutputs.ts'
import type { EvalCell, GoldSet, PipelineResult, PromptVersion } from '../types.ts'

export const goldSets: GoldSet[] = [
  {
    sampleId: 'sprint',
    decisions: [
      'coupons are out',
      'no percy this sprint',
      'do not touch invoices',
      'leave current banner',
      'demo friday',
      'design system spike is not a sprint commitment',
    ],
    actionItems: [
      { task: 'tax retry cached fallback pr', owner: 'jordan park', deadline: '2026-03-13' },
      { task: 'status flag thursday noon', owner: 'jordan park', deadline: '2026-03-12' },
      { task: 'ping sam when pr ready', owner: 'jordan park', deadline: 'TBD' },
      { task: 'remove coupon field', owner: 'priya nair', deadline: '2026-03-11' },
      { task: 'regression cases after pr', owner: 'sam okonkwo', deadline: 'TBD' },
      { task: 'runbook note in same pr', owner: 'jordan park', deadline: 'TBD' },
    ],
    disallowed: [
      'invoice pdf rewrite',
      'design system spike',
      'marketing banner copy',
      'percy purchase',
    ],
  },
  {
    sampleId: 'club',
    decisions: [
      'date confirmed room not confirmed',
      'snacks plus coffee urn cap 150',
      'donation not tickets',
      'title off poster until rights',
      'dean invite tabled',
    ],
    actionItems: [
      { task: 'email facilities recital hall', owner: 'linh tran', deadline: '2026-04-02' },
      { task: 'catering after room confirmed', owner: 'ben cole', deadline: 'TBD' },
      { task: 'ask maya about poster by saturday', owner: 'linh tran', deadline: '2026-04-04' },
      { task: 'bring cash box', owner: 'ben cole', deadline: 'TBD' },
      { task: 'email distributor rights', owner: 'linh tran', deadline: '2026-04-03' },
    ],
    disallowed: [
      'maya owns poster',
      'invite the dean',
      'facilities as owner',
      'ben catering next wednesday',
    ],
  },
  {
    sampleId: 'vendor',
    decisions: [
      'no paid plan authorized',
      'pilot only',
      'grafana cloud not q1',
      'do not cancel current vendor',
      'no budget hold',
      'bundle idea parked',
    ],
    actionItems: [
      { task: 'run pagertree pilot report march 4', owner: 'elena voss', deadline: '2026-03-04' },
      {
        task: 'send pilot form vendor file evaluation',
        owner: 'deepti shah',
        deadline: '2026-02-18',
      },
      { task: 'evaluation rubric by friday', owner: 'elena voss', deadline: '2026-02-20' },
    ],
    disallowed: [
      'select pagertree vendor',
      'start paid plan',
      'grafana cloud migration',
      'cancel current vendor',
      'bundle discount',
      'budget hold',
    ],
  },
]

const caseNotes: Record<string, { failure: string; fix: string }> = {
  'sprint-v1': {
    failure:
      'Borrowed Friday onto Priya’s walkthrough and Sam’s QA; invented Marketing as banner owner; treated the rejected invoice rewrite as work.',
    fix: 'v2 quote-check removes invoice and Marketing, sets Sam to TBD, and moves the walkthrough to flagged conditionals.',
  },
  'sprint-v2': {
    failure: 'Single-pass inference on relative dates and brainstorms.',
    fix: 'Chained extraction plus grounding. Schema valid. No disallowed items remain in the action list.',
  },
  'club-v1': {
    failure:
      'Assigned the poster to absent Maya, treated the tabled dean invite as Aisha’s task, and copied the grant-report Wednesday onto catering.',
    fix: 'v2 keeps Linh as “ask Maya by Saturday”, poster unassigned, dean tabled, catering TBD until the room is confirmed.',
  },
  'club-v2': {
    failure: 'Vague owners and borrowed grant-report dates.',
    fix: 'Backup offers and missing publicity owners stay in flagged ambiguities rather than the task table.',
  },
  'vendor-v1': {
    failure:
      'Promoted Elena’s PagerTree recommendation to a purchase, scheduled Grafana Cloud as Q1 work, and listed cancel-current-vendor after Marcus said no.',
    fix: 'v2 keeps a free pilot, Deepti’s form, and Elena’s Friday rubric. Purchase and cancel are confirmed non-decisions.',
  },
  'vendor-v2': {
    failure: 'Recommendations and parked ideas listed as confirmed work.',
    fix: 'Decision language required. Optional one-pager flagged. Schema valid.',
  },
}

// Sample-specific semantic anchors keep labels readable while documenting the accepted paraphrases.
// Every expression in a group must match. Decisions with negative polarity require a negative cue.
const anchors: Record<string, { actions: RegExp[][]; decisions: RegExp[][] }> = {
  sprint: {
    actions: [
      [/\btax\b/, /\bretry\b/, /\bfallback\b/, /\bpr\b/],
      [/\bstatus\b/, /\b(?:flag|ping)\b/],
      [/\bping\b/, /\bsam\b/, /\bpr\b/],
      [/\bcoupon\b/, /\b(?:remove|drop|delete)\b/],
      [/\bregression\b/, /\b(?:cases|tests)\b/],
      [/\brunbook\b/, /\b(?:add|update|write)\b/],
    ],
    decisions: [
      [/\bcoupons?\b/, /\b(?:out|removed|no coupons)\b/],
      [/\bpercy\b/, /\b(?:no percy|not add percy|skip percy)\b/],
      [/\binvoice/, /\b(?:out of scope|do not touch|no invoice)\b/],
      [/\bbanner\b/, /\bcurrent\b/, /\b(?:leave|keep)\b/],
      [/\bdemo\b/, /\bfriday\b/, /\b(?:still on|confirmed|scheduled)\b/],
      [/\bdesign system\b/, /\b(?:not a sprint commitment|out of scope)\b/],
    ],
  },
  club: {
    actions: [
      [/\bfacilities\b/, /\b(?:email|contact)\b/, /\brecital hall\b/],
      [/\bcatering\b/, /\border\b/],
      [/\bask\b/, /\bmaya\b/, /\bposter\b/],
      [/\bbring\b/, /\bcash box\b/],
      [/\b(?:email|contact)\b/, /\bdistributor\b/, /\brights\b/],
    ],
    decisions: [
      [/\b(?:date|april)\b/, /\b(?:room|hall)\b/, /\b(?:room\b.*\bnot|pending|unconfirmed)\b/],
      [/\bcoffee urn\b/, /\bsnacks\b/, /\b150\b/],
      [/\bdonat/, /\b(?:no (?:student )?tickets|not tickets)\b/],
      [/\btitle\b/, /\brights\b/, /\b(?:off|do not post)\b/],
      [/\bdean\b/, /\b(?:tabled|deferred|parked)\b/],
    ],
  },
  vendor: {
    actions: [
      [/\bpagertree\b/, /\bpilot\b/, /\breport\b/],
      [/\bpilot form\b/, /\bsend\b/, /\bvendor file\b/],
      [/\bevaluation rubric\b/, /\b(?:draft|write|prepare)\b/],
    ],
    decisions: [
      [/\bpaid plan\b/, /\b(?:no\b.*\bauthorized|not authorized|not approved)\b/],
      [/\bpilot\b/, /\b(?:free|pilot only)\b/],
      [/\bgrafana cloud\b/, /\b(?:not a q1|no q1|out of q1)\b/],
      [/\bcurrent\b/, /\bvendor\b/, /\b(?:do not cancel|keep|retain)\b/],
      [/\bbudget hold\b/, /\b(?:no\b.*\bbudget hold|not approved)\b/],
      [/\bbundl/, /\b(?:parked|tabled|deferred)\b/],
    ],
  },
}

function normalized(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

// Augmenting paths maximize the number of recovered labels without reusing an
// extraction or gold row. Match identity depends only on task/decision text.
function oneToOne<T>(
  extracted: T[],
  labels: string[],
  text: (item: T) => string,
  patterns?: RegExp[][],
): Map<number, number> {
  const byGold = new Map<number, number>()
  const seenClaims = new Set<string>()
  const candidates = extracted.map((item) => {
    const candidate = normalized(text(item))
    if (seenClaims.has(candidate)) return []
    seenClaims.add(candidate)
    return labels.flatMap((label, index) => {
      const rules = patterns?.[index]
      const matches = rules
        ? rules.every((rule) => rule.test(candidate))
        : candidate === normalized(label)
      return matches ? [index] : []
    })
  })

  function assign(output: number, seen: Set<number>): boolean {
    for (const gold of candidates[output]) {
      if (seen.has(gold)) continue
      seen.add(gold)
      const previous = byGold.get(gold)
      if (previous === undefined || assign(previous, seen)) {
        byGold.set(gold, output)
        return true
      }
    }
    return false
  }

  for (let index = 0; index < extracted.length; index++) assign(index, new Set())
  return new Map([...byGold].map(([gold, output]) => [output, gold]))
}

const ratio = (numerator: number, denominator: number) =>
  denominator ? numerator / denominator : 0

export function scoreGold(gold: GoldSet, result: PipelineResult, transcript: string) {
  const confirmed = result.decisions.filter((item) => item.status === 'confirmed')
  const patterns = anchors[gold.sampleId]
  const decisionMatches = oneToOne(
    confirmed,
    gold.decisions,
    (item) => item.statement,
    patterns?.decisions,
  )
  const taskMatches = oneToOne(
    result.action_items,
    gold.actionItems.map((item) => item.task),
    (item) => item.task,
    patterns?.actions,
  )
  let owners = 0
  let deadlines = 0
  const distinctClaims = new Map<string, boolean>()
  function claim(key: string, unsupported: boolean) {
    distinctClaims.set(key, unsupported || distinctClaims.get(key) === true)
  }
  confirmed.forEach((item, index) => {
    claim(
      'decision:' + normalized(item.statement),
      (!decisionMatches.has(index) &&
        ![...decisionMatches.keys()].some(
          (matched) => normalized(confirmed[matched].statement) === normalized(item.statement),
        )) ||
        !hasVerbatimQuote(transcript, item.quote),
    )
  })
  result.action_items.forEach((item, index) => {
    const label = gold.actionItems[taskMatches.get(index) ?? -1]
    const ownerCorrect =
      label &&
      (normalized(label.owner) === 'unassigned'
        ? item.owner === 'Unassigned' && item.assignment_status === 'unassigned'
        : item.assignment_status === 'confirmed' &&
          item.owner.trim().toLowerCase() === label.owner.trim().toLowerCase())
    const deadlineCorrect =
      label &&
      item.deadline === label.deadline &&
      (item.deadline === 'TBD'
        ? item.deadline_resolution === 'unstated'
        : item.deadline_resolution === 'explicit' || item.deadline_resolution === 'relative')
    if (ownerCorrect) owners++
    if (deadlineCorrect) deadlines++
    const key = JSON.stringify([
      normalized(item.task),
      normalized(item.owner),
      item.deadline,
      item.assignment_status,
      item.deadline_resolution,
    ])
    // An exact repeated claim gets no extra accuracy credit or hallucination weight.
    const duplicateOf = [...taskMatches.keys()].find((matched) => {
      const other = result.action_items[matched]
      return (
        normalized(other.task) === normalized(item.task) &&
        other.owner === item.owner &&
        other.deadline === item.deadline &&
        other.assignment_status === item.assignment_status &&
        other.deadline_resolution === item.deadline_resolution
      )
    })
    const duplicate = !label && duplicateOf !== undefined
    const normalizedTask = normalized(item.task)
    const disallowed = gold.disallowed.some((phrase) => normalizedTask.includes(normalized(phrase)))
    const unsupported =
      (!duplicate &&
        (!label ||
          (!ownerCorrect && item.owner !== 'Unassigned') ||
          (!deadlineCorrect && item.deadline !== 'TBD'))) ||
      disallowed ||
      !hasVerbatimQuote(transcript, item.quote)
    claim('action:' + key, unsupported)
  })
  return {
    decisionPrecision: ratio(decisionMatches.size, confirmed.length),
    actionRecall: ratio(taskMatches.size, gold.actionItems.length),
    ownerAccuracy: ratio(owners, result.action_items.length),
    deadlineGrounding: ratio(deadlines, result.action_items.length),
    schemaValid: isSchemaValid(result),
    hallucinationRate: ratio(
      [...distinctClaims.values()].filter(Boolean).length,
      distinctClaims.size,
    ),
  }
}

export function scoreResult(
  sampleId: string,
  version: PromptVersion,
  result: PipelineResult,
): EvalCell {
  const gold = goldSets.find((set) => set.sampleId === sampleId)
  const sample = samples.find((entry) => entry.id === sampleId)
  if (!gold || !sample) throw new Error('No gold set for ' + sampleId)
  const caseId = sampleId + '-' + version
  return {
    caseId,
    sampleId,
    version,
    ...scoreGold(gold, result, sample.transcript),
    ...caseNotes[caseId],
  }
}

export function evaluationRows(): EvalCell[] {
  return goldSets.flatMap(({ sampleId }) => {
    const pair = demoOutputs[sampleId]
    return pair ? [scoreResult(sampleId, 'v1', pair.v1), scoreResult(sampleId, 'v2', pair.v2)] : []
  })
}

export const rubric = [
  {
    name: 'Decision Precision',
    detail:
      'Confirmed decisions that match the gold list, divided by confirmed decisions extracted. Recommendations, wants, and parked ideas in the confirmed list lower the score.',
  },
  {
    name: 'Action-Item Recall',
    detail: 'Gold tasks matched once using task wording alone, divided by all gold tasks.',
  },
  {
    name: 'Owner Accuracy',
    detail:
      'Confirmed full names and correctly marked Unassigned owners on matched tasks, divided by all extracted actions.',
  },
  {
    name: 'Deadline Grounding',
    detail:
      'Exact gold dates or exact TBD on matched tasks with the corresponding resolution, divided by all extracted actions.',
  },
  {
    name: 'Schema Validity',
    detail:
      'Output parses as JSON and includes decisions, action_items, ambiguous_items, and grounding_audit with the required fields.',
  },
  {
    name: 'Hallucination Rate',
    detail:
      'Share of distinct confirmed decisions and action claims with unsupported evidence, added work, an unsupported named owner, or an unsupported dated deadline. Each claim counts once.',
  },
]
