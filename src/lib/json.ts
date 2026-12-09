import { isIsoDate } from './dates.ts'
import type { PipelineResult } from '../types.ts'

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

const decisionStatuses = ['confirmed', 'tentative']
const resolutions = ['explicit', 'relative', 'unstated', 'inferred']
const assignments = ['confirmed', 'unassigned', 'inferred']
const actions = ['kept', 'corrected', 'removed', 'flagged']

function oneOf(value: unknown, allowed: string[]): boolean {
  return typeof value === 'string' && allowed.includes(value)
}

export function isSchemaValid(value: unknown): value is PipelineResult {
  const root = record(value)
  const audit = record(root.grounding_audit)
  return (
    Array.isArray(root.decisions) &&
    root.decisions.every((value) => {
      const item = record(value)
      return (
        nonempty(item.statement) && nonempty(item.quote) && oneOf(item.status, decisionStatuses)
      )
    }) &&
    Array.isArray(root.action_items) &&
    root.action_items.every((value) => {
      const item = record(value)
      return (
        nonempty(item.task) &&
        nonempty(item.quote) &&
        nonempty(item.owner) &&
        oneOf(item.assignment_status, assignments) &&
        (item.owner === 'Unassigned') === (item.assignment_status === 'unassigned') &&
        oneOf(item.deadline_resolution, resolutions) &&
        (item.deadline === 'TBD' || isIsoDate(item.deadline)) &&
        (item.deadline === 'TBD') === (item.deadline_resolution === 'unstated')
      )
    }) &&
    Array.isArray(root.ambiguous_items) &&
    root.ambiguous_items.every((value) => {
      const item = record(value)
      return nonempty(item.description) && nonempty(item.quote) && nonempty(item.reason)
    }) &&
    typeof audit.applied === 'boolean' &&
    Array.isArray(audit.findings) &&
    audit.findings.every((value) => {
      const item = record(value)
      return nonempty(item.target) && nonempty(item.issue) && oneOf(item.action, actions)
    }) &&
    Array.isArray(audit.notes) &&
    audit.notes.every(nonempty)
  )
}

export function parseModelJson(raw: string): { result: PipelineResult; rawSchemaValid: boolean } {
  const trimmed = raw.trim()
  const fence = /^\x60\x60\x60(?:json)?\s*([\s\S]*?)\s*\x60\x60\x60$/i.exec(trimmed)
  let value: unknown
  try {
    value = JSON.parse(fence?.[1] ?? trimmed)
  } catch {
    throw new Error('The model response was malformed JSON. Try again or load a built-in sample.')
  }
  if (
    !['decisions', 'action_items', 'ambiguous_items'].some((key) =>
      Array.isArray(record(value)[key]),
    )
  ) {
    throw new Error('The model response did not contain any recognized extraction lists.')
  }
  const rawSchemaValid = !fence && isSchemaValid(value)
  if (isSchemaValid(value)) return { result: value, rawSchemaValid }

  const root = record(value)
  const audit = record(root.grounding_audit)
  const result: PipelineResult = {
    decisions: list(root.decisions).flatMap((value) => {
      const item = record(value)
      if (!nonempty(item.statement) || !nonempty(item.quote)) return []
      return [
        {
          statement: item.statement,
          quote: item.quote,
          status: item.status === 'confirmed' ? 'confirmed' : 'tentative',
        },
      ]
    }),
    action_items: list(root.action_items).flatMap((value) => {
      const item = record(value)
      if (!nonempty(item.task) || !nonempty(item.quote)) return []
      const named =
        nonempty(item.owner) &&
        item.owner.trim().toLowerCase() !== 'unassigned' &&
        (item.assignment_status === 'confirmed' || item.assignment_status === 'inferred')
      const dated =
        isIsoDate(item.deadline) &&
        (item.deadline_resolution === 'explicit' ||
          item.deadline_resolution === 'relative' ||
          item.deadline_resolution === 'inferred')
      return [
        {
          task: item.task,
          quote: item.quote,
          owner: named && typeof item.owner === 'string' ? item.owner.trim() : 'Unassigned',
          assignment_status: named
            ? item.assignment_status === 'confirmed'
              ? 'confirmed'
              : 'inferred'
            : 'unassigned',
          deadline: dated && typeof item.deadline === 'string' ? item.deadline : 'TBD',
          deadline_resolution: dated
            ? item.deadline_resolution === 'explicit'
              ? 'explicit'
              : item.deadline_resolution === 'relative'
                ? 'relative'
                : 'inferred'
            : 'unstated',
        },
      ]
    }),
    ambiguous_items: list(root.ambiguous_items).flatMap((value) => {
      const item = record(value)
      if (!nonempty(item.description) || !nonempty(item.quote) || !nonempty(item.reason)) return []
      return [{ description: item.description, quote: item.quote, reason: item.reason }]
    }),
    grounding_audit: {
      applied: audit.applied === true,
      findings: list(audit.findings).flatMap((value) => {
        const item = record(value)
        const action = item.action
        if (
          !nonempty(item.target) ||
          !nonempty(item.issue) ||
          (action !== 'kept' &&
            action !== 'corrected' &&
            action !== 'removed' &&
            action !== 'flagged')
        )
          return []
        return [{ target: item.target, issue: item.issue, action }]
      }),
      notes: [...list(audit.notes).filter(nonempty), 'The model output required schema repair.'],
    },
  }
  return { result, rawSchemaValid }
}
