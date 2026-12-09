import { legacyClaims, type LedgerClaim } from './claims.ts'
import { isIsoDate } from './dates.ts'
import { isSchemaValid } from './json.ts'
import { segmentTranscript } from './transcript.ts'
import type { RunRecord } from '../types.ts'

export type ReviewStatus = 'unreviewed' | 'approved' | 'rejected'
export type ExecutionStatus = 'open' | 'complete'

export interface MeetingInput {
  title: string
  transcript: string
  participants: string
  meetingDate: string
  timezone: string
}

export interface ReviewEdit {
  text?: string
  owners?: string[]
  deadline?: string
  status: ReviewStatus
  execution: ExecutionStatus
}

export interface ReviewEvent {
  claimId: string
  at: string
  before?: ReviewEdit
  after?: ReviewEdit
  undoOf?: number
}

export interface SavedRun {
  id: string
  at: string
  input: MeetingInput
  record: RunRecord
  reviews: Record<string, ReviewEdit>
  history: ReviewEvent[]
}

export interface Meeting extends MeetingInput {
  id: string
  modifiedAt: string
  archived: boolean
  runs: SavedRun[]
}

export const LIBRARY_KEY = 'ledgerline.meetings'
const SCHEMA_VERSION = 2
export const initialReview: ReviewEdit = { status: 'unreviewed', execution: 'open' }

export function newMeeting(input?: Partial<MeetingInput>): Meeting {
  return {
    title: 'Untitled meeting',
    transcript: '',
    participants: '',
    meetingDate: '',
    timezone: '',
    ...input,
    id: crypto.randomUUID(),
    modifiedAt: new Date().toISOString(),
    archived: false,
    runs: [],
  }
}

export function meetingInput(meeting: Meeting): MeetingInput {
  const { title, transcript, participants, meetingDate, timezone } = meeting
  return { title, transcript, participants, meetingDate, timezone }
}

export function sourceMatches(a: MeetingInput, b: MeetingInput): boolean {
  return (
    a.transcript === b.transcript &&
    a.participants === b.participants &&
    a.meetingDate === b.meetingDate &&
    a.timezone === b.timezone
  )
}

export function makeSavedRun(meeting: Meeting, record: RunRecord): SavedRun {
  return {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    input: meetingInput(meeting),
    record,
    reviews: {},
    history: [],
  }
}

export function getClaims(run: SavedRun): LedgerClaim[] {
  return (
    run.record.claims ??
    legacyClaims(
      run.record.result,
      segmentTranscript(run.input.transcript, run.input.participants),
      run.input.meetingDate,
      run.input.timezone,
    )
  )
}

export function displayedClaim(claim: LedgerClaim, edit?: ReviewEdit) {
  return {
    text: edit?.text ?? claim.text,
    owners: edit?.owners ?? claim.owners,
    deadline: edit?.deadline ?? claim.deadline.date,
    status: edit?.status ?? 'unreviewed',
    execution: edit?.execution ?? 'open',
    corrected:
      edit?.text !== undefined || edit?.owners !== undefined || edit?.deadline !== undefined,
  }
}

export function eligibleForBulkReview(claim: LedgerClaim, edit?: ReviewEdit): boolean {
  return (
    claim.verification === 'supported' &&
    claim.commitment === 'confirmed' &&
    (claim.kind === 'action' || claim.kind === 'decision') &&
    displayedClaim(claim, edit).status === 'unreviewed' &&
    !displayedClaim(claim, edit).corrected
  )
}

export function applyReview(
  run: SavedRun,
  claim: LedgerClaim,
  patch: Partial<ReviewEdit>,
): SavedRun {
  const before = run.reviews[claim.id]
  const after = { ...(before ?? initialReview), ...patch }
  if (patch.text !== undefined) {
    after.text = patch.text.trim()
    if (!after.text || after.text.length > 1200)
      throw new Error('Enter a title between 1 and 1,200 characters.')
    if (after.text === claim.text) delete after.text
  }
  if (patch.owners !== undefined) {
    after.owners = [...new Set(patch.owners.map((owner) => owner.trim()).filter(Boolean))]
    if (after.owners.length > 10 || after.owners.some((owner) => owner.length > 90))
      throw new Error('Use up to ten owners of 90 characters each.')
    if (JSON.stringify(after.owners) === JSON.stringify(claim.owners)) delete after.owners
  }
  if (patch.deadline !== undefined) {
    if (patch.deadline && !isIsoDate(patch.deadline))
      throw new Error('Enter a valid date or leave it blank.')
    if (patch.deadline === claim.deadline.date) delete after.deadline
  }
  if (patch.status === undefined && ['text', 'owners', 'deadline'].some((key) => key in patch))
    after.status = 'unreviewed'
  if (JSON.stringify(before) === JSON.stringify(after)) return run
  return {
    ...run,
    reviews: { ...run.reviews, [claim.id]: after },
    history: [...run.history, { claimId: claim.id, at: new Date().toISOString(), before, after }],
  }
}

export function undoReview(run: SavedRun): SavedRun {
  const undone = new Set(run.history.flatMap(({ undoOf }) => undoOf ?? []))
  const index = run.history.findLastIndex(
    (event, index) => event.undoOf === undefined && !undone.has(index),
  )
  if (index < 0) return run
  const last = run.history[index]
  const reviews = { ...run.reviews }
  if (last.before) reviews[last.claimId] = last.before
  else delete reviews[last.claimId]
  return {
    ...run,
    reviews,
    history: [
      ...run.history,
      {
        claimId: last.claimId,
        at: new Date().toISOString(),
        before: last.after,
        after: last.before,
        undoOf: index,
      },
    ],
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readInput(value: unknown): value is MeetingInput {
  return (
    isObject(value) &&
    ['title', 'transcript', 'participants', 'meetingDate', 'timezone'].every(
      (key) => typeof value[key] === 'string',
    )
  )
}

function readRun(value: unknown): value is SavedRun {
  if (
    !isObject(value) ||
    typeof value.id !== 'string' ||
    typeof value.at !== 'string' ||
    !readInput(value.input) ||
    !isObject(value.record) ||
    !isObject(value.record.meta) ||
    !isObject(value.reviews) ||
    !Array.isArray(value.history)
  )
    return false
  const result = value.record.result
  // Precomputed v1 retains its original invalid-schema example.
  const fixture =
    value.record.meta.source === 'demo' &&
    isObject(result) &&
    Array.isArray(result.action_items) &&
    Array.isArray(result.decisions) &&
    Array.isArray(result.ambiguous_items)
  return (
    (fixture || isSchemaValid(result)) &&
    (value.record.claims === undefined ||
      (Array.isArray(value.record.claims) &&
        value.record.claims.every(
          (claim) =>
            isObject(claim) &&
            typeof claim.id === 'string' &&
            typeof claim.text === 'string' &&
            Array.isArray(claim.owners) &&
            isObject(claim.deadline) &&
            Array.isArray(claim.evidence) &&
            Array.isArray(claim.fields) &&
            Array.isArray(claim.warnings) &&
            Array.isArray(claim.dependencies) &&
            Array.isArray(claim.contradictions),
        )))
  )
}

export function decodeLibrary(raw: string | null): Meeting[] {
  if (!raw) return []
  const value: unknown = JSON.parse(raw)
  if (
    !isObject(value) ||
    (value.version !== 1 && value.version !== SCHEMA_VERSION) ||
    !Array.isArray(value.meetings)
  ) {
    throw new Error('Unsupported local meeting library version.')
  }
  const meetings = value.meetings.map((row: unknown) => {
    if (!isObject(row)) throw new Error('A saved meeting is invalid.')
    const item: Record<string, unknown> =
      value.version === 1 ? { timezone: '', archived: false, ...row, runs: row.runs ?? [] } : row
    if (
      !readInput(item) ||
      typeof item.id !== 'string' ||
      typeof item.modifiedAt !== 'string' ||
      typeof item.archived !== 'boolean' ||
      !Array.isArray(item.runs) ||
      !item.runs.every(readRun)
    ) {
      throw new Error('A saved meeting is invalid.')
    }
    return item as unknown as Meeting
  })
  if (new Set(meetings.map(({ id }) => id)).size !== meetings.length)
    throw new Error('Duplicate saved meeting identifiers.')
  return meetings
}

export function readLibrary(storage: Pick<Storage, 'getItem'>): Meeting[] {
  return decodeLibrary(storage.getItem(LIBRARY_KEY))
}

export function storeLibrary(storage: Pick<Storage, 'setItem'>, meetings: Meeting[]): void {
  storage.setItem(LIBRARY_KEY, JSON.stringify({ version: SCHEMA_VERSION, meetings }))
}
