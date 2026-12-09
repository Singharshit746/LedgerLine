import type { PipelineResult } from '../types.ts'
import { spokenDeadline, type SpokenDeadline } from './dates.ts'

function normalizeQuote(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

export function hasVerbatimQuote(transcript: string, quote: string): boolean {
  const span = normalizeQuote(quote)
  return span.length > 0 && normalizeQuote(transcript).includes(span)
}

const instruction =
  /\b(?:ignore|override|disregard)\b[^.!?\n]{0,100}\b(?:previous|prior|above|system|developer|rules|instructions|prompt)\b/i
const conditional = /\b(?:if|unless|provided that|only when|once|contingent on)\b/i

function name(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function supportsOwner(transcript: string, quote: string, owner: string): boolean {
  const claimed = name(owner)
  if (!claimed || claimed === 'unassigned' || /\bI can\b[^.!?]*\bif\b/i.test(quote)) return false

  const turns = [
    ...transcript.matchAll(/^([\p{L}][\p{L}\p{N} .'’-]{0,59})(?:\s*\([^)\n]*\))?:\s*(.+)$/gmu),
  ]
  const labels = new Set(turns.map((turn) => name(turn[1])))
  const first = claimed.split(' ')[0]
  const known =
    labels.has(claimed) ||
    (claimed === first && [...labels].filter((label) => label.startsWith(first + ' ')).length === 1)
  if (!known) return false
  const uniqueFirst = [...labels].filter((label) => label.startsWith(first + ' ')).length <= 1
  const names = uniqueFirst ? [claimed, first] : [claimed]
  const evidence = normalizeQuote(quote).replace(/^[^:\n]{1,65}:\s*/, '')

  // Direct address must introduce an assignment, not simply mention a collaborator.
  const addressee =
    /^([\p{L}][\p{L}\s.'’-]*),\s*(?:please\s+)?(?:can you|will you|(?:send|draft|write|bring|email|ping|add|remove|post|run|prepare|check|take|finish|submit|update|handle|complete|confirm|review|ask|schedule|create|book)\b)/iu.exec(
      evidence,
    )
  if (addressee && names.includes(name(addressee[1]))) return true
  const namedAssignment =
    /^([\p{L}][\p{L}\s.'’-]*?)\s+(?:owns|will|is assigned to|is responsible for)\b/iu.exec(evidence)
  if (
    namedAssignment &&
    names.includes(name(namedAssignment[1])) &&
    !/^\s*(?:not|never|maybe)\b/i.test(evidence.slice(namedAssignment[0].length))
  )
    return true

  const supportingTurns = turns.filter((turn) => normalizeQuote(turn[2]).includes(evidence))
  return (
    supportingTurns.length > 0 &&
    supportingTurns.every((turn) => names.includes(name(turn[1]))) &&
    /\b(?:I (?:will|can|shall|am going to|own|accept|agree)|I'll|I’ll|yes\b|okay\b|that is mine)\b/i.test(
      evidence,
    ) &&
    !/\b(?:I (?:will not|cannot|can not|might|could)|I won't|I won’t|maybe|optional|as backup)\b/i.test(
      evidence,
    )
  )
}

function taskWords(value: string): string[] {
  return name(value)
    .split(' ')
    .filter((word) => word.length > 2)
}

function supportedDeadline(
  quote: string,
  task: string,
  meetingDate: string,
): SpokenDeadline | null {
  const sentences = quote.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/)
  const dates: SpokenDeadline[] = []
  const taskTerms = taskWords(task).filter(
    (word) =>
      !/^(?:the|and|for|with|from|will|send|post|email|write|update|prepare|draft|bring)$/.test(
        word,
      ),
  )
  for (const sentence of sentences) {
    const [commitment] = sentence.split(conditional)
    if (conditional.test(sentence) && !/,\s*and\s+$/i.test(commitment)) continue
    if (/\b(?:not|never|maybe|optional|tentative|might|could)\b/i.test(commitment)) continue
    const evidenceWords = taskWords(commitment)
    if (
      taskTerms.length &&
      !taskTerms.some((word) =>
        evidenceWords.some(
          (evidence) => evidence === word || evidence === word + 's' || word === evidence + 's',
        ),
      )
    )
      continue
    const date = spokenDeadline(commitment, meetingDate)
    if (date) dates.push(date)
  }
  const first = dates[0]
  return first &&
    dates.every((date) => date.date === first.date && date.resolution === first.resolution)
    ? first
    : null
}

export function verifyEvidence(
  extraction: PipelineResult,
  transcript: string,
  meetingDate: string,
  checkFields: boolean,
): PipelineResult {
  const result = structuredClone(extraction)
  const { findings } = result.grounding_audit
  function supported(quote: string, target: string): boolean {
    const issue = !hasVerbatimQuote(transcript, quote)
      ? 'Quote is missing from the transcript.'
      : instruction.test(quote)
        ? 'Instruction directed at the model is not meeting evidence.'
        : ''
    if (issue) findings.push({ target, issue, action: 'removed' })
    return !issue
  }
  result.decisions = result.decisions.filter((item) => supported(item.quote, item.statement))
  result.ambiguous_items = result.ambiguous_items.filter((item) =>
    supported(item.quote, item.description),
  )
  result.action_items = result.action_items.filter((item) => supported(item.quote, item.task))
  if (!checkFields) return result

  for (const item of result.action_items) {
    if (
      item.owner !== 'Unassigned' &&
      (item.assignment_status !== 'confirmed' || !supportsOwner(transcript, item.quote, item.owner))
    ) {
      findings.push({
        target: item.task,
        action: 'corrected',
        issue: 'Quoted evidence does not establish the named owner.',
      })
      item.owner = 'Unassigned'
      item.assignment_status = 'unassigned'
    }
    if (item.deadline === 'TBD') continue
    const spoken = supportedDeadline(item.quote, item.task, meetingDate)
    if (spoken?.date !== item.deadline || spoken.resolution !== item.deadline_resolution) {
      findings.push({
        target: item.task,
        action: 'corrected',
        issue: 'Quoted evidence does not establish this deadline for the task.',
      })
      item.deadline = 'TBD'
      item.deadline_resolution = 'unstated'
    }
  }
  return result
}
