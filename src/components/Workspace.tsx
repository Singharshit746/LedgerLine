import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { edgePresets, matchPreset } from '../data/edgeCases.ts'
import { matchSample, samples } from '../data/samples.ts'
import { defaultModel } from '../lib/api.ts'
import {
  MAX_BASE_URL_CHARS,
  MAX_MODEL_CHARS,
  MAX_PARTICIPANTS_CHARS,
  MAX_TRANSCRIPT_CHARS,
} from '../lib/limits.ts'
import { copyText, downloadText, resultToJson, resultToMarkdown } from '../lib/export.ts'
import { makeDemoRecord, runPipeline } from '../lib/pipeline.ts'
import type {
  ActionEdit,
  ApiSettings,
  GroundingChange,
  OutputTab,
  PipelineTrace,
  PromptVersion,
  ProviderId,
  RunRecord,
  TraceStep,
} from '../types.ts'
import { IconCopy, IconDownload, IconRun } from './Icons.tsx'

const SENSITIVE_INPUT_PROPS = {
  autoComplete: 'off',
  autoCorrect: 'off',
  autoCapitalize: 'off',
  spellCheck: false,
} as const

const SETTINGS_KEY = 'ledgerline-api-settings'

function defaultSettings(): ApiSettings {
  return {
    provider: 'openai',
    apiKey: '',
    model: defaultModel('openai'),
    baseUrl: '',
  }
}

function loadSettings(): ApiSettings {
  try {
    if (typeof sessionStorage === 'undefined') return defaultSettings()
    const raw = sessionStorage.getItem(SETTINGS_KEY)
    if (!raw) return defaultSettings()
    const parsed = JSON.parse(raw) as Partial<ApiSettings>
    const provider =
      parsed.provider === 'gemini' || parsed.provider === 'custom' ? parsed.provider : 'openai'
    return {
      provider,
      model:
        typeof parsed.model === 'string'
          ? parsed.model.slice(0, MAX_MODEL_CHARS)
          : defaultModel(provider),
      baseUrl:
        typeof parsed.baseUrl === 'string' ? parsed.baseUrl.slice(0, MAX_BASE_URL_CHARS) : '',
      apiKey: '',
    }
  } catch {
    return defaultSettings()
  }
}

function editsFrom(record: RunRecord | null): ActionEdit[] {
  if (!record) return []
  return record.result.action_items.map((item) => ({
    task: item.task,
    owner: item.owner,
    deadline: item.deadline,
    approved: false,
  }))
}

function initialRecord(): RunRecord | null {
  const sample = samples[0]
  if (!sample) return null
  return makeDemoRecord(sample.id, 'v2', sample.meetingDate, 'sample')
}

export function Workspace({ ageOk }: { ageOk: boolean }) {
  const sprint = samples[0]
  const [transcript, setTranscript] = useState(sprint?.transcript ?? '')
  const [participants, setParticipants] = useState(sprint?.participants ?? '')
  const [meetingDate, setMeetingDate] = useState(sprint?.meetingDate ?? '2026-03-10')
  const [version, setVersion] = useState<PromptVersion>('v2')
  const [settings, setSettings] = useState<ApiSettings>(loadSettings)
  const [record, setRecord] = useState<RunRecord | null>(initialRecord)
  const [edits, setEdits] = useState<ActionEdit[]>(() => editsFrom(initialRecord()))
  const [trace, setTrace] = useState<PipelineTrace | null>(
    () => initialRecord()?.meta.trace ?? null,
  )
  const [tab, setTab] = useState<OutputTab>('actions')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState('')
  const formId = useId()

  const activeSample = matchSample(transcript)
  const activePreset = matchPreset(transcript, meetingDate)
  const hasKey = settings.apiKey.trim().length > 0
  const sampleDemo = Boolean(activeSample || activePreset) && !hasKey

  const { provider, model, baseUrl } = settings
  useEffect(() => {
    if (typeof sessionStorage === 'undefined') return
    try {
      sessionStorage.setItem(SETTINGS_KEY, JSON.stringify({ provider, model, baseUrl }))
    } catch {
      // Storage can be unavailable in private or restricted sessions.
    }
  }, [provider, model, baseUrl])

  async function execute(next: {
    transcript: string
    participants: string
    meetingDate: string
    version: PromptVersion
  }) {
    setError('')
    setCopied('')
    const live =
      !(matchSample(next.transcript) || matchPreset(next.transcript, next.meetingDate)) || hasKey
    if (live) {
      setBusy(true)
      setStatus('Calling the model…')
    }
    try {
      const run = await runPipeline({
        transcript: next.transcript,
        participants: next.participants,
        meetingDate: next.meetingDate,
        version: next.version,
        settings,
        onStatus: live ? setStatus : undefined,
        onTrace: setTrace,
      })
      setRecord(run)
      setEdits(editsFrom(run))
      setTrace(run.meta.trace)
      setTab('actions')
      setStatus('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction failed.')
      setStatus('')
    } finally {
      setBusy(false)
    }
  }

  async function handleRun(event?: FormEvent) {
    event?.preventDefault()
    if (!ageOk) {
      setError('Confirm you are 13 or older before running the workspace.')
      return
    }
    await execute({
      transcript: transcript.slice(0, MAX_TRANSCRIPT_CHARS),
      participants: participants.slice(0, MAX_PARTICIPANTS_CHARS),
      meetingDate,
      version,
    })
  }

  function loadSample(id: string) {
    const sample = samples.find((item) => item.id === id)
    if (!sample) return
    setTranscript(sample.transcript)
    setParticipants(sample.participants)
    setMeetingDate(sample.meetingDate)
    setError('')
  }

  function loadPreset(id: string) {
    const preset = edgePresets.find((item) => item.id === id)
    if (!preset) return
    setTranscript(preset.transcript)
    setParticipants(preset.participants)
    setMeetingDate(preset.meetingDate)
    setError('')
    if (hasKey) return
    void execute({
      transcript: preset.transcript,
      participants: preset.participants,
      meetingDate: preset.meetingDate,
      version,
    })
  }

  function updateProvider(provider: ProviderId) {
    setSettings((current) => ({
      ...current,
      provider,
      apiKey: current.provider === provider ? current.apiKey : '',
      model:
        current.model && current.model !== defaultModel(current.provider)
          ? current.model
          : defaultModel(provider),
    }))
  }

  function patchEdit(index: number, patch: Partial<ActionEdit>) {
    setEdits((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  const markdown = useMemo(() => (record ? resultToMarkdown(record, edits) : ''), [record, edits])
  const json = useMemo(() => (record ? resultToJson(record, edits) : ''), [record, edits])
  const signed = edits.filter((item) => item.approved).length
  const liveTrace = trace ?? record?.meta.trace ?? null

  async function copy(kind: 'md' | 'json') {
    const value = kind === 'md' ? markdown : json
    try {
      await copyText(value)
      setCopied(kind)
    } catch {
      setError('Clipboard access was blocked. Use Download instead.')
    }
  }

  return (
    <section className="workspace" id="workspace" aria-labelledby="workspace-title">
      <div className="wrap-wide">
        <p className="kicker" id="workspace-title">
          Workspace
        </p>
        <div className="workspace-frame">
          <div className="workspace-toolbar">
            <div>
              <span className="field-label" id={`${formId}-samples`}>
                Built-in transcripts
              </span>
              <div className="sample-row" role="group" aria-labelledby={`${formId}-samples`}>
                {samples.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    className="chip"
                    aria-pressed={activeSample?.id === sample.id}
                    disabled={!ageOk}
                    onClick={() => loadSample(sample.id)}
                  >
                    {sample.title}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="field-label" id={`${formId}-version`}>
                Prompt strategy
              </span>
              <div
                className="sample-row"
                role="radiogroup"
                aria-labelledby={`${formId}-version`}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
                    event.preventDefault()
                    setVersion((current) => (current === 'v1' ? 'v2' : 'v1'))
                  }
                }}
              >
                <button
                  type="button"
                  className="chip"
                  role="radio"
                  aria-checked={version === 'v1'}
                  onClick={() => setVersion('v1')}
                >
                  v1 Baseline
                </button>
                <button
                  type="button"
                  className="chip"
                  role="radio"
                  aria-checked={version === 'v2'}
                  onClick={() => setVersion('v2')}
                >
                  v2 Chained + grounding
                </button>
              </div>
            </div>
          </div>

          <div className="workspace-toolbar preset-bar">
            <div>
              <span className="field-label" id={`${formId}-presets`}>
                Edge-case presets
              </span>
              <div className="sample-row" role="group" aria-labelledby={`${formId}-presets`}>
                {edgePresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="chip"
                    aria-pressed={activePreset?.id === preset.id}
                    title={preset.hint}
                    disabled={!ageOk}
                    onClick={() => loadPreset(preset.id)}
                  >
                    {preset.title}
                  </button>
                ))}
              </div>
              {activePreset ? <p className="tiny muted preset-hint">{activePreset.hint}</p> : null}
            </div>
          </div>

          <div className="workspace-grid">
            <form className="workspace-input" onSubmit={(event) => void handleRun(event)}>
              <div>
                <label className="field-label" htmlFor={`${formId}-transcript`}>
                  Meeting transcript
                </label>
                <textarea
                  id={`${formId}-transcript`}
                  className="textarea"
                  value={transcript}
                  onChange={(event) => setTranscript(event.target.value)}
                  required
                  maxLength={MAX_TRANSCRIPT_CHARS}
                  disabled={!ageOk}
                  {...SENSITIVE_INPUT_PROPS}
                />
              </div>
              <div className="meta-grid">
                <div>
                  <label className="field-label" htmlFor={`${formId}-date`}>
                    Meeting date
                  </label>
                  <input
                    id={`${formId}-date`}
                    className="input"
                    type="date"
                    value={meetingDate}
                    onChange={(event) => setMeetingDate(event.target.value)}
                    disabled={!ageOk}
                    {...SENSITIVE_INPUT_PROPS}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor={`${formId}-people`}>
                    Participants
                  </label>
                  <input
                    id={`${formId}-people`}
                    className="input"
                    value={participants}
                    onChange={(event) => setParticipants(event.target.value)}
                    placeholder="Names and roles, comma separated"
                    maxLength={MAX_PARTICIPANTS_CHARS}
                    disabled={!ageOk}
                    {...SENSITIVE_INPUT_PROPS}
                  />
                </div>
              </div>
              <details>
                <summary className="tiny muted" style={{ cursor: 'pointer' }}>
                  Live API (optional)
                </summary>
                <div className="stack" style={{ marginTop: 12 }}>
                  <p className="tiny muted">
                    A pasted key stays in memory for this tab only. It is not written to session
                    storage and is sent only to the provider you choose. Built-in samples without a
                    pasted key return Sample Dataset Output (Pre-computed). Custom transcripts need
                    a pasted key.
                  </p>
                  <div className="api-grid">
                    <div>
                      <label className="field-label" htmlFor={`${formId}-provider`}>
                        Provider
                      </label>
                      <select
                        id={`${formId}-provider`}
                        className="select"
                        value={settings.provider}
                        onChange={(event) => updateProvider(event.target.value as ProviderId)}
                        disabled={!ageOk}
                        autoComplete="off"
                      >
                        <option value="openai">OpenAI</option>
                        <option value="gemini">Gemini</option>
                        <option value="custom">OpenAI-compatible</option>
                      </select>
                    </div>
                    <div>
                      <label className="field-label" htmlFor={`${formId}-key`}>
                        API key
                      </label>
                      <input
                        id={`${formId}-key`}
                        className="input"
                        type="password"
                        value={settings.apiKey}
                        onChange={(event) =>
                          setSettings((current) => ({
                            ...current,
                            apiKey: event.target.value.slice(0, 200),
                          }))
                        }
                        placeholder="sk-… or AIza…"
                        disabled={!ageOk}
                        {...SENSITIVE_INPUT_PROPS}
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor={`${formId}-model`}>
                        Model
                      </label>
                      <input
                        id={`${formId}-model`}
                        className="input"
                        value={settings.model}
                        onChange={(event) =>
                          setSettings((current) => ({
                            ...current,
                            model: event.target.value.slice(0, MAX_MODEL_CHARS),
                          }))
                        }
                        maxLength={MAX_MODEL_CHARS}
                        disabled={!ageOk}
                        {...SENSITIVE_INPUT_PROPS}
                      />
                    </div>
                  </div>
                  {settings.provider === 'custom' ? (
                    <div>
                      <label className="field-label" htmlFor={`${formId}-base`}>
                        Base URL
                      </label>
                      <input
                        id={`${formId}-base`}
                        className="input"
                        value={settings.baseUrl}
                        onChange={(event) =>
                          setSettings((current) => ({
                            ...current,
                            baseUrl: event.target.value.slice(0, MAX_BASE_URL_CHARS),
                          }))
                        }
                        maxLength={MAX_BASE_URL_CHARS}
                        placeholder="https://api.example.com/v1"
                        disabled={!ageOk}
                        {...SENSITIVE_INPUT_PROPS}
                      />
                    </div>
                  ) : null}
                </div>
              </details>
              <div className="btn-row">
                <button className="btn icon-btn" type="submit" disabled={busy || !ageOk}>
                  <IconRun />
                  {busy ? 'Running' : 'Generate'}
                </button>
                <button
                  className="btn btn-quiet"
                  type="button"
                  onClick={() => {
                    setTranscript('')
                    setParticipants('')
                    setMeetingDate('')
                    setRecord(null)
                    setEdits([])
                    setTrace(null)
                    setError('')
                  }}
                >
                  Clear
                </button>
                <p className="tiny muted billing-note">
                  There is no paid subscribe button. Ledgerline has no fee, no trial that converts,
                  and no auto-renewal. There is nothing to cancel. If a host later adds a paid plan,
                  the price, term, renewal date, and how to cancel must sit next to that button.
                </p>
              </div>
            </form>

            <div className="workspace-output">
              {error ? (
                <div className="banner banner-error" role="alert">
                  {error}
                </div>
              ) : record?.meta.source === 'demo' ? (
                <div className="banner banner-warn" role="status">
                  Sample Dataset Output (Pre-computed).{' '}
                  {record.meta.version === 'v1' ? 'v1 Baseline' : 'v2 Chained + grounding'} on the{' '}
                  {activeSample?.title ?? activePreset?.title ?? 'selected'} transcript. Paste an
                  API key only if you want a live run on this sample.
                </div>
              ) : record?.meta.source === 'live' ? (
                <div className="banner" role="status">
                  Live {record.meta.version} run{record.meta.model ? ` · ${record.meta.model}` : ''}
                  . Human signoff is required before you send owners or dates.
                </div>
              ) : (
                <div className="banner" role="status">
                  Load a sample for Sample Dataset Output (Pre-computed), or paste a key to process
                  custom transcripts.
                </div>
              )}

              {liveTrace ? (
                <TraceStrip trace={liveTrace} demo={record?.meta.source === 'demo' || sampleDemo} />
              ) : null}

              {record && edits.length > 0 ? (
                <p className="tiny muted">
                  {signed} of {edits.length} action items signed off. Edits travel with Markdown and
                  JSON export.
                </p>
              ) : null}

              <div className="tabs" role="tablist" aria-label="Extraction views">
                {(
                  [
                    ['actions', 'Action items'],
                    ['decisions', 'Decisions'],
                    ['audit', 'Grounding audit'],
                    ['json', 'Raw JSON'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    className="tab"
                    type="button"
                    role="tab"
                    id={`${formId}-tab-${id}`}
                    aria-selected={tab === id}
                    aria-controls={`${formId}-panel`}
                    onClick={() => setTab(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div
                className="output-body"
                role="tabpanel"
                id={`${formId}-panel`}
                aria-labelledby={`${formId}-tab-${tab}`}
              >
                {busy ? (
                  <div className="skeleton" aria-live="polite" aria-busy="true">
                    <p className="tiny muted">{status || 'Working…'}</p>
                    <div className="skeleton-line" style={{ width: '88%' }} />
                    <div className="skeleton-line" style={{ width: '72%' }} />
                    <div className="skeleton-line" style={{ width: '80%' }} />
                    <div className="skeleton-line" style={{ width: '64%' }} />
                  </div>
                ) : record ? (
                  <OutputViews
                    record={record}
                    tab={tab}
                    edits={edits}
                    json={json}
                    onEdit={patchEdit}
                  />
                ) : (
                  <p className="empty">No extraction yet. Generate to fill this panel.</p>
                )}
              </div>

              <div className="btn-row">
                <button
                  className="btn btn-quiet icon-btn"
                  type="button"
                  disabled={!record}
                  onClick={() => void copy('md')}
                >
                  <IconCopy />
                  {copied === 'md' ? 'Copied Markdown' : 'Copy Markdown'}
                </button>
                <button
                  className="btn btn-quiet icon-btn"
                  type="button"
                  disabled={!record}
                  onClick={() => void copy('json')}
                >
                  <IconCopy />
                  {copied === 'json' ? 'Copied JSON' : 'Copy JSON'}
                </button>
                <button
                  className="btn btn-quiet icon-btn"
                  type="button"
                  disabled={!record}
                  onClick={() => downloadText('ledgerline.md', markdown, 'text/markdown')}
                >
                  <IconDownload />
                  Download .md
                </button>
                <button
                  className="btn btn-quiet icon-btn"
                  type="button"
                  disabled={!record}
                  onClick={() => downloadText('ledgerline.json', json, 'application/json')}
                >
                  <IconDownload />
                  Download .json
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function TraceStrip({ trace, demo }: { trace: PipelineTrace; demo: boolean }) {
  return (
    <ol className="trace" aria-label="Pipeline trace">
      {trace.steps.map((step, index) => (
        <li key={step.id} className="trace-step" data-status={step.status}>
          <span className="trace-index">{index + 1}</span>
          <span>
            <strong>{step.label}</strong>
            <span className="tiny muted">{stepStatus(step, demo, trace)}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

function stepStatus(step: TraceStep, demo: boolean, trace: PipelineTrace): string {
  if (step.status === 'skipped') return 'Not in v1'
  if (step.status === 'pending') return 'Waiting'
  if (step.status === 'running') return 'Running'
  if (step.status === 'error') return 'Failed'
  const bits: string[] = []
  if (demo) bits.push('Pre-computed')
  else if (step.model || trace.model) bits.push(step.model || trace.model || 'Live')
  if (typeof step.latencyMs === 'number') bits.push(`${step.latencyMs} ms`)
  if (step.rawSchemaValid === true) bits.push('Raw schema valid')
  if (step.rawSchemaValid === false) bits.push('Raw schema invalid')
  if (step.schemaValid !== undefined) {
    bits.push(step.schemaValid ? 'Output schema valid' : 'Output schema invalid')
  }
  return bits.join(' · ')
}

function OutputViews({
  record,
  tab,
  edits,
  json,
  onEdit,
}: {
  record: RunRecord
  tab: OutputTab
  edits: ActionEdit[]
  json: string
  onEdit: (index: number, patch: Partial<ActionEdit>) => void
}) {
  const { result } = record
  if (tab === 'json') {
    return <pre className="prompt-pane mono">{json}</pre>
  }
  if (tab === 'decisions') {
    if (result.decisions.length === 0) return <p className="empty">No decisions extracted.</p>
    return (
      <div className="stack">
        {result.decisions.map((item, index) => (
          <article className="card-line" key={`${item.statement}-${index}`}>
            <h3>{item.statement}</h3>
            <p>
              <span className={item.status === 'tentative' ? 'pill pill-warn' : 'pill'}>
                {item.status}
              </span>
            </p>
            {item.quote ? <p className="quote">“{item.quote}”</p> : null}
          </article>
        ))}
      </div>
    )
  }
  if (tab === 'audit') {
    const findings = result.grounding_audit.findings
    const changes = record.meta.changes
    if (!result.grounding_audit.applied && findings.length === 0 && changes.length === 0) {
      return (
        <p className="empty">
          v1 does not run a grounding pass. Switch to v2 to see owners, dates, and decisions checked
          against the transcript.
        </p>
      )
    }
    return (
      <div className="stack">
        {result.grounding_audit.notes.map((note) => (
          <p className="tiny muted" key={note}>
            {note}
          </p>
        ))}
        {changes.length > 0 ? (
          <div className="stack">
            <h4 className="tiny" style={{ margin: 0 }}>
              Grounding revisions
            </h4>
            {changes.map((change, index) => (
              <DiffCard change={change} key={`${change.target}-${index}`} />
            ))}
          </div>
        ) : null}
        {findings.map((finding, index) => (
          <article className="card-line" key={`${finding.target}-${index}`}>
            <p>
              <span
                className={finding.action === 'removed' ? 'pill pill-danger' : 'pill pill-warn'}
              >
                {finding.action}
              </span>
            </p>
            <h3>{finding.target}</h3>
            <p className="muted tiny">{finding.issue}</p>
          </article>
        ))}
        <h4 className="tiny" style={{ margin: '8px 0 0' }}>
          Flagged ambiguities
        </h4>
        {result.ambiguous_items.length === 0 ? (
          <p className="empty">No ambiguous items.</p>
        ) : (
          result.ambiguous_items.map((item, index) => (
            <article className="card-line" key={`${item.description}-${index}`}>
              <h3>{item.description}</h3>
              <p className="muted tiny">{item.reason}</p>
              {item.quote ? <p className="quote">“{item.quote}”</p> : null}
            </article>
          ))
        )}
      </div>
    )
  }

  if (result.action_items.length === 0) return <p className="empty">No action items extracted.</p>
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            <th scope="col">Task</th>
            <th scope="col">Owner</th>
            <th scope="col">Deadline</th>
            <th scope="col">Quote</th>
            <th scope="col">Sign-off</th>
          </tr>
        </thead>
        <tbody>
          {result.action_items.map((item, index) => {
            const edit = edits[index]
            const task = edit?.task ?? item.task
            const owner = edit?.owner ?? item.owner
            const deadline = edit?.deadline ?? item.deadline
            const approved = Boolean(edit?.approved)
            const edited = task !== item.task || owner !== item.owner || deadline !== item.deadline
            return (
              <tr key={`${item.task}-${index}`}>
                <td data-label="Task">
                  <input
                    className="input input-cell"
                    value={task}
                    aria-label={`Task ${index + 1}`}
                    onChange={(event) => onEdit(index, { task: event.target.value })}
                  />
                  {edited ? <span className="pill">Edited</span> : null}
                </td>
                <td data-label="Owner">
                  <input
                    className="input input-cell"
                    value={owner}
                    aria-label={`Owner ${index + 1}`}
                    onChange={(event) => onEdit(index, { owner: event.target.value })}
                  />
                  {item.assignment_status !== 'confirmed' ? (
                    <span className="pill pill-warn">{item.assignment_status}</span>
                  ) : null}
                </td>
                <td data-label="Deadline">
                  <input
                    className="input input-cell"
                    value={deadline}
                    aria-label={`Deadline ${index + 1}`}
                    onChange={(event) => onEdit(index, { deadline: event.target.value })}
                  />
                  <span
                    className={
                      item.deadline_resolution === 'inferred' ? 'pill pill-danger' : 'pill'
                    }
                  >
                    {item.deadline_resolution}
                  </span>
                </td>
                <td className="quote" data-label="Quote">
                  {item.quote}
                </td>
                <td data-label="Sign-off">
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={approved}
                    onClick={() => onEdit(index, { approved: !approved })}
                  >
                    {approved ? 'Signed off' : 'Needs review'}
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function DiffCard({ change }: { change: GroundingChange }) {
  return (
    <article className="card-line">
      <p>
        <span className="pill pill-warn">{change.field}</span>
      </p>
      <h3>{change.target}</h3>
      <p className="diff-line tiny">
        <span className="diff-before">{change.before}</span>
        <span className="muted"> to </span>
        <span className="diff-after">{change.after}</span>
      </p>
      <p className="muted tiny">{change.reason}</p>
    </article>
  )
}
