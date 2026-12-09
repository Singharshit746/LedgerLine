import { downloadText } from '../lib/export.ts'
import { exportLedger } from '../lib/ledgerExport.ts'
import { useState } from 'react'
import type { Meeting } from '../lib/meetings.ts'

interface Props {
  meetings: Meeting[]
  onNew: () => void
  onOpen: (meeting: Meeting) => void
  onDuplicate: (meeting: Meeting) => void
  onArchive: (meeting: Meeting) => void
  onDelete: (meeting: Meeting) => void
}

export function MeetingLibrary({
  meetings,
  onNew,
  onOpen,
  onDuplicate,
  onArchive,
  onDelete,
}: Props) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('active')
  const [date, setDate] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [approvedOnly, setApprovedOnly] = useState(false)
  const exportable = meetings.filter(
    (meeting) => selected.includes(meeting.id) && meeting.runs.length > 0,
  )
  function exportSelected() {
    const data = exportable.map((meeting) => ({
      title: meeting.title,
      ledger: JSON.parse(
        exportLedger(meeting.runs[0], { approvedOnly, kind: 'all', owner: '' }, 'json'),
      ),
    }))
    downloadText(
      'ledgerline-meetings.json',
      JSON.stringify({ meetings: data }, null, 2),
      'application/json',
    )
  }
  const visible = [...meetings]
    .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt))
    .filter(
      (meeting) =>
        (status === 'all' || (status === 'archived') === meeting.archived) &&
        (!date || meeting.meetingDate === date) &&
        [meeting.title, meeting.participants]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
    )

  return (
    <section className="product-section">
      <header className="page-heading">
        <div>
          <h1>Meetings</h1>
          <p>Saved transcripts, previous runs, and review history on this device.</p>
        </div>
        <button type="button" className="product-button" onClick={onNew}>
          New meeting
        </button>
      </header>
      <div className="product-panel library-panel">
        <div className="product-actions library-filters">
          <input
            type="search"
            aria-label="Search meetings"
            value={query}
            placeholder="Search meetings"
            onChange={(event) => setQuery(event.target.value)}
          />
          <select
            aria-label="Meeting archive filter"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All meetings</option>
          </select>
          <input
            type="date"
            aria-label="Filter by meeting date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
        {!visible.length && (
          <div className="product-empty">
            <strong>{meetings.length ? 'No matching meetings' : 'No saved meetings'}</strong>
            <p>
              {meetings.length
                ? 'Change the search, date, or archive filter.'
                : 'Save a meeting from the workspace to see it here.'}
            </p>
          </div>
        )}
        {exportable.length > 0 && (
          <div className="product-actions library-filters">
            <label className="product-checkbox">
              <input
                type="checkbox"
                checked={approvedOnly}
                onChange={(event) => setApprovedOnly(event.target.checked)}
              />{' '}
              Approved only
            </label>
            <button type="button" className="product-button secondary" onClick={exportSelected}>
              Export selected meetings ({exportable.length})
            </button>
          </div>
        )}
        <ul className="meeting-list">
          {visible.map((meeting) => (
            <li key={meeting.id}>
              <div>
                <label className="product-checkbox">
                  <input
                    type="checkbox"
                    checked={selected.includes(meeting.id)}
                    disabled={!meeting.runs.length}
                    onChange={(event) =>
                      setSelected((ids) =>
                        event.target.checked
                          ? [...ids, meeting.id]
                          : ids.filter((id) => id !== meeting.id),
                      )
                    }
                  />{' '}
                  Select for export
                </label>
                <button type="button" className="claim-button" onClick={() => onOpen(meeting)}>
                  {meeting.title}
                </button>
                <p className="product-muted">
                  {meeting.meetingDate || 'No meeting date'} · {meeting.runs.length} saved{' '}
                  {meeting.runs.length === 1 ? 'run' : 'runs'}
                  {meeting.archived ? ' · Archived' : ''}
                </p>
              </div>
              <div className="product-actions">
                <button
                  type="button"
                  className="product-button secondary"
                  onClick={() => onDuplicate(meeting)}
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  className="product-button secondary"
                  onClick={() => onArchive(meeting)}
                >
                  {meeting.archived ? 'Restore' : 'Archive'}
                </button>
                <button
                  type="button"
                  className="text-button danger"
                  onClick={() => onDelete(meeting)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
