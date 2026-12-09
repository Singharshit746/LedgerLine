import assert from 'node:assert/strict'
import { test } from 'node:test'
import { samples } from '../src/data/samples.ts'
import {
  applyReview,
  decodeLibrary,
  displayedClaim,
  eligibleForBulkReview,
  getClaims,
  makeSavedRun,
  newMeeting,
  readLibrary,
  storeLibrary,
  undoReview,
} from '../src/lib/meetings.ts'
import { exportLedger, safeExportName } from '../src/lib/ledgerExport.ts'
import { makeDemoRecord } from '../src/lib/pipeline.ts'

const sample = samples[0]
const scope = { approvedOnly: false, kind: 'all', owner: '' }
function savedRun() {
  const meeting = newMeeting({
    title: sample.title,
    transcript: sample.transcript,
    participants: sample.participants,
    meetingDate: sample.meetingDate,
  })
  meeting.runs = [
    makeSavedRun(meeting, makeDemoRecord(sample.id, 'v1', sample.meetingDate, 'sample')),
  ]
  return { meeting, run: meeting.runs[0] }
}

test('saved meeting snapshots round-trip and migrate version 1 without inventing runs', () => {
  const { meeting } = savedRun()
  const storage = new Map()
  const adapter = {
    setItem: (key, value) => storage.set(key, value),
    getItem: (key) => storage.get(key),
  }
  storeLibrary(adapter, [meeting])
  assert.deepEqual(readLibrary(adapter), JSON.parse(JSON.stringify([meeting])))
  const { archived: _a, timezone: _t, runs: _r, ...old } = meeting
  assert.deepEqual(decodeLibrary(JSON.stringify({ version: 1, meetings: [old] }))[0], {
    ...old,
    archived: false,
    timezone: '',
    runs: [],
  })
  assert.throws(() => decodeLibrary('{"version":9,"meetings":[]}'), /Unsupported/)
})

test('human edit and approval history preserve original claims and are reversible', () => {
  const { run } = savedRun()
  const claim = getClaims(run).find((item) => item.kind === 'action')
  assert.equal(eligibleForBulkReview(claim), false)
  const edit = applyReview(run, claim, { owners: ['Dana Liu'] })
  const approved = applyReview(edit, claim, { status: 'approved' })
  assert.deepEqual(getClaims(approved).find(({ id }) => id === claim.id).owners, claim.owners)
  assert.deepEqual(displayedClaim(claim, approved.reviews[claim.id]).owners, ['Dana Liu'])
  assert.equal(approved.history.length, 2)
  const undone = undoReview(approved)
  assert.deepEqual(undone.reviews, edit.reviews)
  assert.equal(undone.history.at(-1).undoOf, 1)
  assert.deepEqual(undoReview(undone).reviews, {})
  assert.match(exportLedger(approved, { ...scope, approvedOnly: true }, 'md'), /Dana Liu/)
  assert.equal(
    JSON.parse(exportLedger(edit, { ...scope, approvedOnly: true }, 'json')).claims.length,
    0,
  )
})

test('CSV, Markdown and calendar exports escape untrusted values and honor approval', () => {
  const { run } = savedRun()
  const claim = getClaims(run).find((item) => item.kind === 'action')
  const corrected = applyReview(run, claim, { text: '=HYPERLINK("<x>")', deadline: '2026-11-12' })
  assert.match(exportLedger(corrected, scope, 'csv'), /"'=HYPERLINK/)
  assert.match(exportLedger(corrected, scope, 'md'), /\\<x\\>/)
  assert.doesNotMatch(exportLedger(corrected, scope, 'ics'), /BEGIN:VEVENT/)
  const approved = applyReview(corrected, claim, { status: 'approved' })
  assert.match(exportLedger(approved, scope, 'ics'), /DTSTART;VALUE=DATE:20261112\r\n/)
  assert.equal(safeExportName('../secret/meeting.ics'), 'ledgerline-secret-meeting-ics')
})
