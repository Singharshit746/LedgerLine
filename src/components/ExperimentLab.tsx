import { useEffect, useRef, useState } from 'react'
import {
  V0_SYSTEM,
  V0_USER_TEMPLATE,
  V1_SYSTEM,
  V1_USER_TEMPLATE,
  V2_STEP1_SYSTEM,
  V2_STEP1_USER_TEMPLATE,
  V2_STEP2_SYSTEM,
  V2_STEP2_USER_TEMPLATE,
  V3_SYSTEM,
  V3_USER_TEMPLATE,
  OUTPUT_SCHEMA,
} from '../data/prompts.ts'
import type { ChatCompletion, ChatTurn } from '../lib/api.ts'
import { downloadText } from '../lib/export.ts'
import type { MeetingInput } from '../lib/meetings.ts'
import { runPipeline, V3_EXTRACT_SYSTEM, V3_AUDIT_SYSTEM } from '../lib/pipeline.ts'
import type { ApiSettings, PipelineTrace, PromptVersion, RunRecord, TraceStep } from '../types.ts'
import { TracePanel, RunAudit } from './Workspace.tsx'

const strategies: PromptVersion[] = ['v0', 'v1', 'v2', 'v3']
const templates: Record<PromptVersion, { title: string; body: string }[]> = {
  v0: [
    { title: 'Original system', body: V0_SYSTEM },
    { title: 'User template', body: V0_USER_TEMPLATE },
  ],
  v1: [
    { title: 'System', body: V1_SYSTEM },
    { title: 'User template', body: V1_USER_TEMPLATE },
  ],
  v2: [
    { title: 'Extraction system', body: V2_STEP1_SYSTEM },
    { title: 'Extraction template', body: V2_STEP1_USER_TEMPLATE },
    { title: 'Audit system', body: V2_STEP2_SYSTEM },
    { title: 'Audit template', body: V2_STEP2_USER_TEMPLATE },
  ],
  v3: [
    { title: 'Executable extraction', body: V3_EXTRACT_SYSTEM },
    { title: 'Executable audit', body: V3_AUDIT_SYSTEM },
    { title: 'Historical refinement system', body: V3_SYSTEM },
    { title: 'Historical refinement user template', body: V3_USER_TEMPLATE },
  ],
}

interface LabResult {
  record?: RunRecord
  trace?: PipelineTrace
  outputs: Partial<Record<TraceStep['id'], ChatCompletion>>
  messages: Partial<Record<TraceStep['id'], ChatTurn[]>>
  error?: string
}

export default function ExperimentLab({
  input,
  settings,
  ageOk,
}: {
  input: MeetingInput
  settings: ApiSettings
  ageOk: boolean
}) {
  const [mode, setMode] = useState<'demo' | 'experiment'>('demo')
  const [selected, setSelected] = useState<PromptVersion[]>(['v1', 'v2'])
  const [inspected, setInspected] = useState<PromptVersion>('v3')
  const [consent, setConsent] = useState(false)
  const [draft, setDraft] = useState('')
  const [draftName, setDraftName] = useState('')
  const [result, setResult] = useState<Partial<Record<PromptVersion, LabResult>>>({})
  const [busy, setBusy] = useState(false)
  const [ran, setRan] = useState<{
    title: string
    mode: typeof mode
    date: string
    provider?: string
  }>()
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const calls = selected.reduce(
    (count, version) => count + (version === 'v2' || version === 'v3' ? 2 : 1),
    0,
  )

  async function compare() {
    if (!ageOk || controller.current || !selected.length) return
    const active = new AbortController()
    controller.current = active
    setBusy(true)
    setResult({})
    setRan({
      title: input.title,
      date: input.meetingDate,
      mode,
      ...(mode === 'experiment' && { provider: settings.provider }),
    })
    if (mode === 'experiment') setConsent(false)
    try {
      for (const version of selected) {
        if (active.signal.aborted) break
        const entry: LabResult = { outputs: {}, messages: {} }
        const update = () => {
          if (controller.current === active)
            setResult((current) => ({
              ...current,
              [version]: {
                ...entry,
                outputs: { ...entry.outputs },
                messages: { ...entry.messages },
              },
            }))
        }
        try {
          entry.record = await runPipeline({
            ...input,
            settings,
            mode,
            version,
            consent,
            signal: active.signal,
            customInstruction: draft,
            onTrace: (trace) => {
              entry.trace = trace
              update()
            },
            onModelResponse: (id, response) => {
              entry.outputs[id] = response
              update()
            },
            onStageInput: (id, messages) => {
              entry.messages[id] = messages
              update()
            },
          })
        } catch (error) {
          entry.error = active.signal.aborted
            ? 'Cancelled. Inspect the completed stages below.'
            : error instanceof Error
              ? error.message
              : 'Run failed.'
        }
        update()
      }
    } finally {
      if (controller.current === active) {
        controller.current = null
        setBusy(false)
      }
    }
  }

  return (
    <section className="product-section experiment-page">
      <header className="page-heading">
        <div>
          <h1>Experiment Lab</h1>
          <p>Compare strategies on one source with the same model settings.</p>
        </div>
      </header>
      <div className="product-panel lab-controls product-stack">
        <div className="product-actions">
          <label className="inline-control">
            Source mode{' '}
            <select
              disabled={busy}
              value={mode}
              onChange={(event) => {
                const next = event.target.value as typeof mode
                setMode(next)
                setConsent(false)
                if (next === 'demo')
                  setSelected((current) =>
                    current.filter((version) => version === 'v1' || version === 'v2'),
                  )
              }}
            >
              <option value="demo">Stored fixtures (v1/v2)</option>
              <option value="experiment">Live comparison</option>
            </select>
          </label>
          <span className="product-muted">
            Source: {input.title}
            {input.meetingDate ? ' · ' + input.meetingDate : ''}
          </span>
        </div>
        <fieldset className="product-actions lab-versions" disabled={busy || !ageOk}>
          <legend>Strategies</legend>
          {strategies.map((version) => (
            <label key={version} className="product-checkbox">
              <input
                type="checkbox"
                disabled={mode === 'demo' && (version === 'v0' || version === 'v3')}
                checked={selected.includes(version)}
                onChange={(event) =>
                  setSelected((current) =>
                    event.target.checked
                      ? strategies.filter((item) => item === version || current.includes(item))
                      : current.filter((item) => item !== version),
                  )
                }
              />{' '}
              {version}
            </label>
          ))}
        </fieldset>
        {mode === 'experiment' && (
          <label className="product-checkbox">
            <input
              type="checkbox"
              checked={consent}
              disabled={busy || !ageOk}
              onChange={(event) => setConsent(event.target.checked)}
            />{' '}
            Send this meeting to {settings.provider} ({settings.model || 'provider default'}), up to{' '}
            {calls} requests
          </label>
        )}
        <div className="product-actions">
          {busy ? (
            <button
              type="button"
              className="product-button secondary"
              onClick={() => controller.current?.abort()}
            >
              Cancel comparison
            </button>
          ) : (
            <button
              type="button"
              className="product-button"
              disabled={!ageOk || !selected.length || (mode === 'experiment' && !consent)}
              onClick={() => void compare()}
            >
              Compare strategies
            </button>
          )}
        </div>
        {mode === 'experiment' && (
          <details className="workspace-detail">
            <summary>Advanced prompt variant</summary>
            <div className="product-stack">
              <label>
                Variant name{' '}
                <input
                  value={draftName}
                  maxLength={80}
                  disabled={busy}
                  onChange={(event) => setDraftName(event.target.value)}
                />
              </label>
              <label>
                Additional instruction{' '}
                <textarea
                  rows={4}
                  maxLength={4000}
                  value={draft}
                  disabled={busy}
                  onChange={(event) => setDraft(event.target.value)}
                />
              </label>
              <p className="product-muted">
                Applied after the original prompt. Provider consent, validation, and local evidence
                checks still apply.
              </p>
              <div className="product-actions">
                <button
                  type="button"
                  className="product-button secondary"
                  disabled={busy || !draft}
                  onClick={() => {
                    setDraft('')
                    setDraftName('')
                  }}
                >
                  Reset to default
                </button>
                <button
                  type="button"
                  className="product-button secondary"
                  disabled={!draft}
                  onClick={() =>
                    downloadText(
                      'ledgerline-prompt-variant.json',
                      JSON.stringify(
                        { name: draftName, versions: selected, additionalInstruction: draft },
                        null,
                        2,
                      ),
                      'application/json',
                    )
                  }
                >
                  Export variant
                </button>
              </div>
            </div>
          </details>
        )}
      </div>
      {ran && (
        <p className="lab-result-label">
          Results for {ran.title}
          {ran.date ? ' · ' + ran.date : ''} ·{' '}
          {ran.mode === 'demo' ? 'Stored fixtures' : 'Live · ' + ran.provider}
        </p>
      )}
      <Comparison entries={result} />
      <details className="product-panel lab-controls prompt-library">
        <summary>Prompt library and schemas</summary>
        <label className="inline-control">
          Version{' '}
          <select
            value={inspected}
            onChange={(event) => setInspected(event.target.value as PromptVersion)}
          >
            {strategies.map((version) => (
              <option key={version} value={version}>
                {version}
              </option>
            ))}
          </select>
        </label>
        <p className="product-muted">
          v0 is unconstrained text. v1 adds a schema, v2 adds a model audit, and executable v3 adds
          source segments and separately audited claim fields.
        </p>
        {templates[inspected].map(({ title, body }) => (
          <details className="workspace-detail" key={title}>
            <summary>{title}</summary>
            <pre>{body}</pre>
          </details>
        ))}
        {inspected === 'v1' || inspected === 'v2' ? (
          <details className="workspace-detail">
            <summary>v1/v2 output schema</summary>
            <pre>{OUTPUT_SCHEMA}</pre>
          </details>
        ) : null}
      </details>
    </section>
  )
}

function Comparison({ entries }: { entries: Partial<Record<PromptVersion, LabResult>> }) {
  const versions = strategies.filter((version) => entries[version])
  if (!versions.length) return null
  const records = versions.flatMap((version) => {
    const record = entries[version]?.record
    return record && version !== 'v0' ? [[version, record] as const] : []
  })
  const base = records[0]
  return (
    <div className="lab-grid">
      {versions.map((version) => {
        const entry = entries[version]
        if (!entry) return null
        const meta = entry.record?.meta
        const record = entry.record
        const result = record?.result
        const timings =
          meta?.source === 'live'
            ? (meta.trace.totalMs / 1000).toFixed(2) + ' s'
            : 'Stored timing unavailable'
        const tokenCounts = entry.trace?.steps.flatMap(({ usage }) => usage?.total ?? []) ?? []
        return (
          <article className="product-panel lab-card" key={version}>
            <header className="panel-heading">
              <h2>{version}</h2>
              <span className="data-label">
                {meta?.source === 'demo'
                  ? 'Stored output'
                  : meta?.partial
                    ? 'Partial'
                    : 'Live experiment'}
              </span>
            </header>
            <div className="panel-body product-stack">
              {entry.error && (
                <p className="product-error" role="alert">
                  {entry.error}
                </p>
              )}
              {meta && (
                <p className="product-muted">
                  {[
                    meta.model,
                    timings,
                    tokenCounts.length
                      ? tokenCounts.reduce((a, b) => a + b, 0) + ' reported tokens'
                      : '',
                    version === 'v0'
                      ? 'Text baseline'
                      : meta.schemaValid
                        ? 'Final schema valid'
                        : 'Final schema invalid',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
              {record && result && version !== 'v0' && (
                <div>
                  <p>
                    {result.decisions.length} decisions · {result.action_items.length} actions ·{' '}
                    {result.ambiguous_items.length} ambiguities
                  </p>
                  {base && base[0] !== version && (
                    <ActionDiff baseline={base[1]} alternative={record} />
                  )}
                  <details className="workspace-detail">
                    <summary>Structured output</summary>
                    <pre>{JSON.stringify(record.claims ?? result, null, 2)}</pre>
                  </details>
                </div>
              )}
              {entry.trace && <TracePanel trace={entry.trace} />}
              {entry.record && <RunAudit record={entry.record} />}
              {Object.entries(entry.outputs).map(([id, output]) => (
                <details className="workspace-detail" key={id} open={version === 'v0'}>
                  <summary>
                    {id} · Raw provider output {output.reportedModel ?? ''}
                  </summary>
                  <pre>{output.text}</pre>
                </details>
              ))}
              {Object.entries(entry.messages).map(([id, messages]) => (
                <details className="workspace-detail" key={id}>
                  <summary>{id} · Rendered prompt</summary>
                  {messages.map((message, index) => (
                    <pre key={index}>{message.role.toUpperCase() + '\n\n' + message.content}</pre>
                  ))}
                </details>
              ))}
            </div>
          </article>
        )
      })}
    </div>
  )
}

function ActionDiff({ baseline, alternative }: { baseline: RunRecord; alternative: RunRecord }) {
  const key = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
  const current = new Map(alternative.result.action_items.map((item) => [key(item.task), item]))
  const previous = new Map(baseline.result.action_items.map((item) => [key(item.task), item]))
  const changes = [...previous].flatMap(([id, item]) => {
    const next = current.get(id)
    if (!next) return [item.task + ' · absent by exact task label']
    if (next.owner !== item.owner || next.deadline !== item.deadline)
      return [
        item.task +
          ' · ' +
          item.owner +
          ' / ' +
          item.deadline +
          ' → ' +
          next.owner +
          ' / ' +
          next.deadline,
      ]
    return []
  })
  changes.push(
    ...[...current]
      .filter(([id]) => !previous.has(id))
      .map(([, item]) => 'Added label · ' + item.task),
  )
  return (
    <details className="workspace-detail">
      <summary>
        Action differences from {baseline.meta.version} ({changes.length})
      </summary>
      <p className="product-muted">
        Matches normalized task labels. Paraphrases can appear as added or absent.
      </p>
      <ul>
        {changes.map((change, index) => (
          <li key={index}>{change}</li>
        ))}
      </ul>
    </details>
  )
}
