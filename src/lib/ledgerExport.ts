import { csvCell } from './csv.ts'
import { displayedClaim, getClaims, type SavedRun } from './meetings.ts'
import { isIsoDate } from './dates.ts'

export interface ExportScope {
  approvedOnly: boolean
  kind: 'all' | 'decision' | 'action'
  owner: string
}

const markdown = (value: string) =>
  value
    .replace(/[\r\n]+/g, ' ')
    .replace(/([\\#*_{}[\]()<>|!~+$])/g, '\\$1')
    .replaceAll(String.fromCharCode(96), '\\' + String.fromCharCode(96))
const calendarText = (value: string) =>
  value
    .replaceAll('\\', '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replaceAll(',', '\\,')
    .replaceAll(';', '\\;')

export function safeExportName(title: string): string {
  const name = title
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
    .slice(0, 70)
  return 'ledgerline-' + (name || 'meeting')
}

export function scopeRows(run: SavedRun, scope: ExportScope) {
  return getClaims(run).flatMap((original) => {
    const value = displayedClaim(original, run.reviews[original.id])
    if (
      (scope.approvedOnly && value.status !== 'approved') ||
      (scope.kind !== 'all' && original.kind !== scope.kind) ||
      (scope.owner &&
        !value.owners.some((owner) => owner.toLowerCase() === scope.owner.toLowerCase()))
    )
      return []
    return [{ original, value }]
  })
}

export function exportLedger(
  run: SavedRun,
  scope: ExportScope,
  format: 'json' | 'md' | 'csv' | 'ics',
): string {
  const rows = scopeRows(run, scope)
  const title = run.input.title
  if (format === 'json') {
    const ids = new Set(rows.map(({ original }) => original.id))
    return (
      JSON.stringify(
        {
          title,
          meetingDate: run.input.meetingDate,
          participants: run.input.participants,
          timezone: run.input.timezone,
          run: run.record.meta,
          partial: run.record.meta.partial === true,
          claims: rows,
          reviewHistory: run.history.filter(({ claimId }) => ids.has(claimId)),
        },
        null,
        2,
      ) + '\n'
    )
  }
  if (format === 'csv')
    return (
      [
        ['Kind', 'Claim', 'Owners', 'Deadline', 'Verification', 'Review', 'Execution', 'Evidence'],
        ...rows.map(({ original, value }) => [
          original.kind,
          value.text,
          value.owners.join(', '),
          value.deadline,
          original.verification,
          value.status,
          value.execution,
          original.evidence.map(({ quote }) => quote).join(' / '),
        ]),
      ]
        .map((line) => line.map(csvCell).join(','))
        .join('\r\n') + '\r\n'
    )
  if (format === 'ics') {
    const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(run.at)
      ? run.at.replace(/[-:]/g, '').replace(/\.\d{3}/, '')
      : null
    const events = rows.flatMap(({ original, value }) => {
      if (
        !timestamp ||
        !/^[a-z0-9_-]+$/i.test(run.id) ||
        !/^[a-z0-9_-]+$/i.test(original.id) ||
        original.kind !== 'action' ||
        original.commitment !== 'confirmed' ||
        value.status !== 'approved' ||
        !isIsoDate(value.deadline) ||
        (!value.corrected && original.deadline.state !== 'resolved')
      )
        return []
      return [
        'BEGIN:VEVENT',
        'UID:' + run.id + '-' + original.id + '@ledgerline.local',
        'DTSTAMP:' + timestamp,
        'DTSTART;VALUE=DATE:' + value.deadline.replaceAll('-', ''),
        'SUMMARY:' + calendarText(value.text),
        'DESCRIPTION:' +
          calendarText(
            'Ledgerline approved action. Owners: ' + (value.owners.join(', ') || 'Unassigned'),
          ),
        'TRANSP:TRANSPARENT',
        'END:VEVENT',
      ]
    })
    return (
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Ledgerline//Meeting Ledger//EN',
        ...events,
        'END:VCALENDAR',
      ]
        .map(foldCalendarLine)
        .join('\r\n') + '\r\n'
    )
  }
  return [
    '# ' + markdown(title),
    '',
    'Source: ' +
      (run.record.meta.source === 'demo' ? 'Stored demo' : 'Live model') +
      ' / ' +
      run.record.meta.version,
    'Meeting date: ' + markdown(run.input.meetingDate || 'Unspecified'),
    '',
    ...rows.flatMap(({ original, value }) => [
      '## ' + markdown(value.text),
      '- Type: ' + original.kind + ' / ' + original.commitment,
      '- Owners: ' + markdown(value.owners.join(', ') || 'Unassigned'),
      '- Deadline: ' + markdown(value.deadline || original.deadline.expression || 'TBD'),
      '- Review: ' + value.status + (value.corrected ? ' (human correction)' : ''),
      '- AI verification: ' + original.verification,
      ...(original.condition ? ['- Condition: ' + markdown(original.condition)] : []),
      ...original.evidence.map(
        ({ quote, line, speaker }) =>
          '- Source line ' +
          line +
          ' (' +
          markdown(speaker || 'Unknown speaker') +
          '): ' +
          markdown(quote),
      ),
      '',
    ]),
  ].join('\n')
}

function foldCalendarLine(line: string): string {
  const encoder = new TextEncoder()
  let result = ''
  let bytes = 0
  for (const character of line) {
    const length = encoder.encode(character).length
    if (bytes + length > 75) {
      result += '\r\n '
      bytes = 1
    }
    result += character
    bytes += length
  }
  return result
}
