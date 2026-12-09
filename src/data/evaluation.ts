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
        { task: 'ping sam when pr ready', owner: 'jordan park', deadline: 'tbd' },
        { task: 'remove coupon field', owner: 'priya nair', deadline: '2026-03-11' },
        { task: 'regression cases after pr', owner: 'sam okonkwo', deadline: 'tbd' },
        { task: 'runbook note in same pr', owner: 'jordan park', deadline: 'tbd' },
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
        { task: 'catering after room confirmed', owner: 'ben cole', deadline: 'tbd' },
        { task: 'ask maya about poster by saturday', owner: 'linh tran', deadline: '2026-04-04' },
        { task: 'bring cash box', owner: 'ben cole', deadline: 'tbd' },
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

  function norm(value: string): string {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
  }

  function includesAny(haystack: string, needles: string[]): boolean {
    const n = norm(haystack)
    return needles.some((needle) => {
      const words = norm(needle)
        .split(' ')
        .filter((word) => word.length > 3)
      return words.length > 0 && words.every((word) => n.includes(word))
    })
  }

  function matchAction(
    item: { task: string; owner: string; deadline: string },
    gold: GoldSet['actionItems'][number],
  ): boolean {
    const taskHit =
      norm(item.task).includes(gold.task.split(' ')[0] ?? '') &&
      gold.task
        .split(' ')
        .filter((w) => w.length > 3)
        .some((word) => norm(item.task).includes(word))
    const ownerHit =
      gold.owner === 'unassigned' || norm(item.owner).includes(gold.owner.split(' ')[0] ?? '')
    const deadlineHit = gold.deadline === 'tbd' || item.deadline === gold.deadline
    return taskHit && ownerHit && (gold.deadline === 'tbd' ? true : deadlineHit)
  }

  function matchDecision(statement: string, gold: string): boolean {
    const words = gold.split(' ').filter((w) => w.length > 3)
    const n = norm(statement)
    const hits = words.filter((word) => n.includes(word)).length
    return hits >= Math.min(2, words.length)
  }

  function schemaValid(result: PipelineResult): boolean {
    if (!Array.isArray(result.decisions) || !Array.isArray(result.action_items)) return false
    if (!Array.isArray(result.ambiguous_items) || !result.grounding_audit) return false
    return result.action_items.every(
      (item) =>
        typeof item.task === 'string' &&
        typeof item.owner === 'string' &&
        typeof item.deadline === 'string' &&
        typeof item.quote === 'string' &&
        typeof item.deadline_resolution === 'string' &&
        typeof item.assignment_status === 'string',
    )
  }

  function scoreResult(sampleId: string, version: PromptVersion, result: PipelineResult): EvalCell {
    const gold = goldSets.find((set) => set.sampleId === sampleId)
    const caseId = `${sampleId}-${version}`
    const notes = caseNotes[caseId] ?? { failure: '', fix: '' }
    if (!gold) {
      return {
        caseId,
        sampleId,
        version,
        decisionPrecision: 0,
        actionRecall: 0,
        ownerAccuracy: 0,
        deadlineGrounding: 0,
        schemaValid: schemaValid(result),
        hallucinationRate: 1,
        failure: 'No gold set.',
        fix: '',
      }
    }

    const confirmed = result.decisions.filter((item) => item.status === 'confirmed')
    const matchedDecisions = confirmed.filter((item) =>
      gold.decisions.some((g) => matchDecision(item.statement, g)),
    )
    const matchedActions = gold.actionItems.filter((g) =>
      result.action_items.some((item) => matchAction(item, g)),
    )
    const leaked = gold.disallowed.filter((phrase) =>
      result.action_items.some((item) => includesAny(`${item.task} ${item.owner}`, [phrase])),
    )
    const ownerCorrect = result.action_items.filter((item) =>
      gold.actionItems.some(
        (g) => matchAction(item, g) && norm(item.owner).includes(g.owner.split(' ')[0] ?? ''),
      ),
    )
    const groundedDeadlines = result.action_items.filter(
      (item) => item.deadline_resolution !== 'inferred',
    )
    const inferredOwners = result.action_items.filter(
      (item) => item.assignment_status === 'inferred',
    ).length
    const inferredDeadlines = result.action_items.filter(
      (item) => item.deadline_resolution === 'inferred',
    ).length
    const denom = Math.max(result.action_items.length, 1)
    const hallucinationRate = Math.min(
      1,
      (inferredOwners + inferredDeadlines + leaked.length) / denom,
    )

    return {
      caseId,
      sampleId,
      version,
      decisionPrecision: confirmed.length === 0 ? 0 : matchedDecisions.length / confirmed.length,
      actionRecall:
        gold.actionItems.length === 0 ? 0 : matchedActions.length / gold.actionItems.length,
      ownerAccuracy:
        result.action_items.length === 0 ? 0 : ownerCorrect.length / result.action_items.length,
      deadlineGrounding:
        result.action_items.length === 0 ? 0 : groundedDeadlines.length / result.action_items.length,
      schemaValid: schemaValid(result),
      hallucinationRate,
      failure: notes.failure,
      fix: notes.fix,
    }
  }

  export function evaluationRows(): EvalCell[] {
    const rows: EvalCell[] = []
    for (const gold of goldSets) {
      const pair = demoOutputs[gold.sampleId]
      if (!pair) continue
      rows.push(scoreResult(gold.sampleId, 'v1', pair.v1))
      rows.push(scoreResult(gold.sampleId, 'v2', pair.v2))
    }
    return rows
  }

  export const rubric = [
    {
      name: 'Decision Precision',
      detail:
        'Confirmed decisions that match the gold list, divided by confirmed decisions extracted. Recommendations, wants, and parked ideas in the confirmed list lower the score.',
    },
    {
      name: 'Action-Item Recall',
      detail:
        'Gold action items recovered by the pipeline. A match requires overlapping task words, the gold owner family name, and the gold deadline or TBD.',
    },
    {
      name: 'Owner Accuracy',
      detail:
        'Extracted action items whose owner matches a gold item. Inferred names (Marketing, absent Maya, Facilities) count against the score.',
    },
    {
      name: 'Deadline Grounding',
      detail:
        'Share of action items whose deadline_resolution is not inferred. Borrowed dates from neighboring topics fail this metric.',
    },
    {
      name: 'Schema Validity',
      detail:
        'Output parses as JSON and includes decisions, action_items, ambiguous_items, and grounding_audit with the required fields.',
    },
    {
      name: 'Hallucination Rate',
      detail:
        'Inferred owners, inferred deadlines, and disallowed items divided by extracted action items. Lower is better. v2 is credited when those items are removed or set to TBD / Unassigned.',
    },
  ]
