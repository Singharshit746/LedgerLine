import type { PipelineResult } from '../types.ts'

export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced?.[1]?.trim() ?? trimmed
  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(
      'The model response did not contain a JSON object. Try again or load a built-in sample.',
    )
  }
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as unknown
  } catch {
    throw new Error('The model response was malformed JSON. Try again or load a built-in sample.')
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

export function coercePipelineResult(value: unknown): PipelineResult {
  if (!isRecord(value)) {
    throw new Error('JSON root must be an object.')
  }

  const decisions = Array.isArray(value.decisions) ? value.decisions : []
  const actionItems = Array.isArray(value.action_items) ? value.action_items : []
  const ambiguous = Array.isArray(value.ambiguous_items) ? value.ambiguous_items : []
  const audit = isRecord(value.grounding_audit) ? value.grounding_audit : {}
  const findings = Array.isArray(audit.findings) ? audit.findings : []
  const notes = Array.isArray(audit.notes) ? audit.notes : []

  return {
    decisions: decisions.filter(isRecord).map((item) => ({
      statement: asString(item.statement),
      status: item.status === 'tentative' ? 'tentative' : 'confirmed',
      quote: asString(item.quote),
    })),
    action_items: actionItems.filter(isRecord).map((item) => ({
      task: asString(item.task),
      owner: asString(item.owner, 'Unassigned'),
      deadline: asString(item.deadline, 'TBD'),
      deadline_resolution:
        item.deadline_resolution === 'explicit' ||
        item.deadline_resolution === 'relative' ||
        item.deadline_resolution === 'inferred'
          ? item.deadline_resolution
          : 'unstated',
      quote: asString(item.quote),
      assignment_status:
        item.assignment_status === 'confirmed' || item.assignment_status === 'inferred'
          ? item.assignment_status
          : 'unassigned',
    })),
    ambiguous_items: ambiguous.filter(isRecord).map((item) => ({
      description: asString(item.description ?? item.statement),
      quote: asString(item.quote),
      reason: asString(item.reason),
    })),
    grounding_audit: {
      applied: Boolean(audit.applied),
      findings: findings.filter(isRecord).map((item) => ({
        target: asString(item.target),
        issue: asString(item.issue),
        action:
          item.action === 'corrected' || item.action === 'removed' || item.action === 'flagged'
            ? item.action
            : 'kept',
      })),
      notes: notes.map((note) => asString(note)).filter(Boolean),
    },
  }
}

export function isSchemaValid(result: PipelineResult): boolean {
  if (!Array.isArray(result.decisions) || !Array.isArray(result.action_items)) return false
  if (!Array.isArray(result.ambiguous_items) || !result.grounding_audit) return false
  if (
    !Array.isArray(result.grounding_audit.findings) ||
    !Array.isArray(result.grounding_audit.notes)
  ) {
    return false
  }
  return result.action_items.every(
    (item) => Boolean(item.task) && Boolean(item.owner) && Boolean(item.deadline),
  )
}
