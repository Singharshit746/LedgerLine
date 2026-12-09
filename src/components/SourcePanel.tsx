import { useEffect, useMemo, useRef, useState } from 'react'
import { edgePresets } from '../data/edgeCases.ts'
import { samples } from '../data/samples.ts'
import { MAX_PARTICIPANTS_CHARS, MAX_TRANSCRIPT_CHARS } from '../lib/limits.ts'
import type { MeetingInput } from '../lib/meetings.ts'
import { segmentTranscript, type EvidenceSpan } from '../lib/transcript.ts'

const fixtures = [...samples, ...edgePresets]

interface Props {
  input: MeetingInput
  disabled: boolean
  ageOk: boolean
  highlight?: EvidenceSpan
  onChange: (input: Partial<MeetingInput>) => void
  onSample: (sample: MeetingInput) => void
  onError: (message: string) => void
}

export function SourcePanel({
  input,
  disabled,
  ageOk,
  highlight,
  onChange,
  onSample,
  onError,
}: Props) {
  const [view, setView] = useState<'edit' | 'source'>('edit')
  const [filter, setFilter] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const selectedTurn = useRef<HTMLLIElement>(null)
  const importCounter = useRef(0)
  useEffect(
    () => () => {
      importCounter.current++
    },
    [],
  )
  const segments = useMemo(
    () => segmentTranscript(input.transcript, input.participants),
    [input.transcript, input.participants],
  )
  const query = filter.trim().toLowerCase()
  const visible = segments.filter(
    (segment) =>
      segment.id === highlight?.segment ||
      segment.text.toLowerCase().includes(query) ||
      segment.speaker.toLowerCase().includes(query),
  )
  useEffect(() => {
    if (highlight) selectedTurn.current?.scrollIntoView({ block: 'nearest' })
  }, [highlight])

  async function importText(chosen: File | undefined) {
    if (!chosen) return
    const request = ++importCounter.current
    try {
      if (!/\.(?:txt|md|markdown)$/i.test(chosen.name) || chosen.size > MAX_TRANSCRIPT_CHARS * 4) {
        throw new Error('Choose a plain text or Markdown file within the transcript limit.')
      }
      const transcript = await chosen.text()
      if (request !== importCounter.current) return
      if (transcript.length > MAX_TRANSCRIPT_CHARS || transcript.includes('\0')) {
        throw new Error('This file is oversized or contains binary data.')
      }
      onChange({ transcript })
      setView('edit')
    } catch (error) {
      if (request === importCounter.current)
        onError(error instanceof Error ? error.message : 'Could not import this file.')
    } finally {
      if (file.current && request === importCounter.current) file.current.value = ''
    }
  }

  return (
    <section className="product-panel source-panel" aria-labelledby="source-heading">
      <header className="panel-heading">
        <h2 id="source-heading">Source transcript</h2>
        <div className="segmented" aria-label="Source view">
          <button
            type="button"
            aria-pressed={view === 'edit' && !highlight}
            onClick={() => {
              setView('edit')
              onChange({})
            }}
          >
            Edit
          </button>
          <button
            type="button"
            aria-pressed={view === 'source' || Boolean(highlight)}
            onClick={() => setView('source')}
          >
            Read
          </button>
        </div>
      </header>
      <div className="panel-body source-body">
        <fieldset disabled={!ageOk || disabled} className="source-controls">
          <label>
            Built-in sample
            <select
              aria-label="Built-in sample"
              value=""
              onChange={(event) => {
                const sample = fixtures.find(({ id }) => id === event.target.value)
                if (sample) {
                  importCounter.current++
                  onSample({
                    title: sample.title,
                    transcript: sample.transcript,
                    participants: sample.participants,
                    meetingDate: sample.meetingDate,
                    timezone: '',
                  })
                  setView('edit')
                }
              }}
            >
              <option value="" disabled>
                Choose a transcript
              </option>
              {fixtures.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <details className="workspace-detail">
            <summary>Meeting details</summary>
            <div className="product-stack">
              <label>
                Participants{' '}
                <input
                  value={input.participants}
                  maxLength={MAX_PARTICIPANTS_CHARS}
                  onChange={(event) => onChange({ participants: event.target.value })}
                  placeholder="Comma-separated names"
                />
              </label>
              <label>
                Meeting date{' '}
                <input
                  type="date"
                  value={input.meetingDate}
                  onChange={(event) => onChange({ meetingDate: event.target.value })}
                />
              </label>
              <label>
                Timezone{' '}
                <input
                  value={input.timezone}
                  maxLength={80}
                  onChange={(event) => onChange({ timezone: event.target.value })}
                  placeholder="Asia/Kolkata"
                />
              </label>
            </div>
          </details>
          {view === 'edit' && !highlight && (
            <label className="transcript-label">
              Meeting notes
              <textarea
                className="source-editor"
                spellCheck={false}
                autoComplete="off"
                value={input.transcript}
                onChange={(event) => {
                  importCounter.current++
                  onChange({ transcript: event.target.value })
                }}
                placeholder="Paste your meeting notes or import a text file."
              />
            </label>
          )}
          <div className="source-actions">
            <input
              ref={file}
              type="file"
              hidden
              accept=".txt,.md,.markdown,text/plain,text/markdown"
              onChange={(event) => void importText(event.target.files?.[0])}
            />
            <button
              type="button"
              className="product-button secondary"
              onClick={() => file.current?.click()}
            >
              Import text
            </button>
            <button
              type="button"
              className="text-button"
              disabled={!input.transcript}
              onClick={() => {
                if (
                  window.confirm(
                    'Clear the transcript from this workspace? Saved runs retain their source snapshots.',
                  )
                ) {
                  importCounter.current++
                  onChange({ transcript: '' })
                }
              }}
            >
              Clear
            </button>
          </div>
        </fieldset>
        {(view === 'source' || highlight) && (
          <div className="reading-pane">
            <label>
              Search source{' '}
              <input
                type="search"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder="Speaker or text"
              />
            </label>
            <ol className="source-turns">
              {visible.map((segment) => {
                const active = segment.id === highlight?.segment ? highlight : undefined
                return (
                  <li
                    key={segment.id}
                    ref={active ? selectedTurn : undefined}
                    className={active ? 'source-active' : ''}
                  >
                    <div className="turn-label">
                      <span>{String(segment.line).padStart(2, '0')}</span>
                      {segment.speaker || 'Notes'}
                    </div>
                    <p>
                      {active ? (
                        <>
                          {segment.text.slice(0, active.start - segment.start)}
                          <mark>
                            {segment.text.slice(
                              active.start - segment.start,
                              active.end - segment.start,
                            )}
                          </mark>
                          {segment.text.slice(active.end - segment.start)}
                        </>
                      ) : (
                        segment.text
                      )}
                    </p>
                  </li>
                )
              })}
            </ol>
            {!visible.length && <p className="product-muted">No source matches.</p>}
          </div>
        )}
        <div className="source-count">
          {input.transcript.trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words{' '}
          <span aria-hidden="true">·</span> {input.transcript.length.toLocaleString()} /{' '}
          {MAX_TRANSCRIPT_CHARS.toLocaleString()} characters
        </div>
        {input.transcript.length > MAX_TRANSCRIPT_CHARS && (
          <p role="alert" className="product-error">
            Shorten the transcript before running.
          </p>
        )}
      </div>
    </section>
  )
}
