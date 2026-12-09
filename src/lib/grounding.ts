import type { GroundingChange, PipelineResult } from '../types.ts'

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((word) => word.length > 2)
}

function similar(left: string, right: string): boolean {
  const a = tokens(left)
  const b = tokens(right)
  if (a.length === 0 || b.length === 0) return false
  const setB = new Set(b)
  const hits = a.filter((word) => setB.has(word)).length
  const need = Math.min(2, a.length, b.length)
  if (hits >= need) return true
  const compactA = a.join(' ')
  const compactB = b.join(' ')
  return compactA.includes(compactB) || compactB.includes(compactA)
}

export function diffPipeline(before: PipelineResult, after: PipelineResult): GroundingChange[] {
  const changes: GroundingChange[] = []
  const used = new Set<number>()

  for (const prior of before.action_items) {
    const matchIndex = after.action_items.findIndex(
      (item, index) => !used.has(index) && similar(item.task, prior.task),
    )
    if (matchIndex === -1) {
      const flagged = after.ambiguous_items.find((item) => similar(item.description, prior.task))
      changes.push({
        field: 'assignment',
        target: prior.task,
        before: `${prior.owner} · ${prior.deadline}`,
        after: flagged ? `Flagged: ${flagged.description}` : 'Removed from action items',
        reason: flagged?.reason || 'Grounding could not keep this as a confirmed task.',
      })
      continue
    }
    used.add(matchIndex)
    const next = after.action_items[matchIndex]
    if (!next) continue
    if (
      prior.deadline !== next.deadline ||
      prior.deadline_resolution !== next.deadline_resolution
    ) {
      changes.push({
        field: 'deadline',
        target: next.task,
        before: `${prior.deadline} (${prior.deadline_resolution})`,
        after: `${next.deadline} (${next.deadline_resolution})`,
        reason:
          next.deadline === 'TBD'
            ? 'No spoken date for this task. Grounding set the deadline to TBD.'
            : 'Relative date resolved against the meeting date.',
      })
    }
    if (prior.owner !== next.owner || prior.assignment_status !== next.assignment_status) {
      changes.push({
        field: 'owner',
        target: next.task,
        before: `${prior.owner} (${prior.assignment_status})`,
        after: `${next.owner} (${next.assignment_status})`,
        reason:
          next.owner === 'Unassigned'
            ? 'Named owner was not accepted or assigned in the transcript.'
            : 'Owner updated to a speaker who accepted the work.',
      })
    }
  }

  for (const prior of before.decisions) {
    if (prior.status !== 'confirmed') continue
    const kept = after.decisions.find(
      (item) => similar(item.statement, prior.statement) && item.status === 'confirmed',
    )
    if (kept) continue
    const parked = after.decisions.find((item) => similar(item.statement, prior.statement))
    const flagged = after.ambiguous_items.find((item) => similar(item.description, prior.statement))
    changes.push({
      field: 'decision',
      target: prior.statement,
      before: 'confirmed',
      after: parked ? parked.status : flagged ? 'Moved to Flagged Ambiguities' : 'Removed',
      reason:
        flagged?.reason ||
        'The group did not adopt this as a confirmed decision. Grounding treated it as tentative or parked.',
    })
  }

  return changes
}
