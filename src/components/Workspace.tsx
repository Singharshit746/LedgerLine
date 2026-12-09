import { useState } from 'react'
import type { ExecutionMode, PipelineTrace, PromptVersion, RunRecord } from '../types.ts'
import type { LedgerClaim } from '../lib/claims.ts'
import { copyText, downloadText } from '../lib/export.ts'
import { exportLedger, safeExportName, type ExportScope } from '../lib/ledgerExport.ts'
import {
  sourceMatches,
  type Meeting,
  type MeetingInput,
  type ReviewEdit,
  type SavedRun,
} from '../lib/meetings.ts'
import type { EvidenceSpan } from '../lib/transcript.ts'
import { EvidenceInspector } from './EvidenceInspector.tsx'
import { IconRun } from './Icons.tsx'
import { LedgerPanel } from './LedgerPanel.tsx'
import { statusLabel } from '../lib/presentation.ts'
import { SourcePanel } from './SourcePanel.tsx'

interface Props {
  meeting: Meeting
  run?: SavedRun
  claims: LedgerClaim[]
  ageOk: boolean
  mode: Exclude<ExecutionMode, 'experiment'>
  version: PromptVersion
  consent: boolean
  busy: boolean
  trace: PipelineTrace | null
  onMode: (mode: 'demo' | 'live') => void
  onVersion: (version: PromptVersion) => void
  onConsent: (consent: boolean) => void
  onChange: (input: Partial<MeetingInput>) => void
  onSample: (input: MeetingInput) => void
  onSelectRun: (id: string) => void
  onRun: () => void
  onCancel: () => void
  onSave: () => void
  onError: (message: string) => void
  onReview: (claim: LedgerClaim, edit: Partial<ReviewEdit>) => void
  onUndo: () => void
  onBulkApprove: () => void
}

export function Workspace(props: Props) {
  const { meeting, run, claims, ageOk, mode, version, consent, busy, trace } = props
  const [selection, setSelection] = useState<{ run: string; claim: string; span?: EvidenceSpan }>()
  const [mobilePanel, setMobilePanel] = useState('ledger')
  const [exportScope, setExportScope] = useState<ExportScope>({
    approvedOnly: false,
    kind: 'all',
    owner: '',
  })
  const matching = !run || sourceMatches(meeting, run.input)
  const active = selection?.run === run?.id ? selection : undefined
  const selected = claims.find(({ id }) => id === active?.claim)
  const highlight = matching ? active?.span : undefined
  const isArchived = Boolean(run && !matching)

  function select(claim: LedgerClaim) {
    if (!run) return
    setSelection({ run: run.id, claim: claim.id, span: claim.evidence[0] })
    setMobilePanel('inspector')
  }

  function exportRun(format: 'md' | 'json' | 'csv' | 'ics') {
    if (!run) return
    const mimetypes = {
      md: 'text/markdown',
      json: 'application/json',
      csv: 'text/csv',
      ics: 'text/calendar',
    }
    downloadText(
      safeExportName(run.input.title) + '.' + format,
      exportLedger(run, exportScope, format),
      mimetypes[format],
    )
  }

  return (
    <section id="workspace" className="product-workspace" aria-label="Meeting workspace">
      <div className="workspace-topline">
        <div className="product-title">
          <p className="data-label">MEETING WORKSPACE</p>
          <label className="visually-hidden" htmlFor="meeting-title">
            Meeting title
          </label>
          <input
            id="meeting-title"
            className="meeting-title"
            maxLength={160}
            value={meeting.title}
            disabled={!ageOk || busy}
            onChange={(event) => props.onChange({ title: event.target.value })}
          />
        </div>
        <div className="product-actions workspace-primary">
          <button
            type="button"
            className="product-button secondary"
            disabled={!ageOk || busy}
            onClick={props.onSave}
          >
            Save locally
          </button>
          {busy ? (
            <button type="button" className="product-button secondary" onClick={props.onCancel}>
              Cancel run
            </button>
          ) : (
            <button
              type="button"
              className="product-button"
              disabled={!ageOk || (mode === 'live' && !consent)}
              onClick={props.onRun}
            >
              <IconRun /> Analyze meeting
            </button>
          )}
        </div>
      </div>
      <div className="workspace-runbar">
        <div className="segmented" aria-label="Processing mode">
          <button
            type="button"
            disabled={busy}
            aria-pressed={mode === 'demo'}
            onClick={() => props.onMode('demo')}
          >
            Offline demo
          </button>
          <button
            type="button"
            disabled={busy}
            aria-pressed={mode === 'live'}
            onClick={() => props.onMode('live')}
          >
            Live model
          </button>
        </div>
        <label className="inline-control">
          Strategy{' '}
          <select
            aria-label="Strategy"
            value={version}
            disabled={busy}
            onChange={(event) => props.onVersion(event.target.value as PromptVersion)}
          >
            <option value="v1">v1 · Baseline</option>
            <option value="v2">v2 · Chained audit</option>
            {mode === 'live' && <option value="v3">v3 · Evidence-first</option>}
          </select>
        </label>
        {mode === 'live' && (
          <label className="product-checkbox">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => props.onConsent(event.target.checked)}
              disabled={busy || !ageOk}
            />
            Allow this run to send notes and metadata to the configured provider
          </label>
        )}
        {meeting.runs.length > 0 && (
          <label className="inline-control run-select">
            Run{' '}
            <select
              aria-label="Review a previous run"
              disabled={busy}
              value={run?.id ?? ''}
              onChange={(event) => props.onSelectRun(event.target.value)}
            >
              {meeting.runs.map((previous, index) => (
                <option key={previous.id} value={previous.id}>
                  {index === 0 ? 'Latest' : new Date(previous.at).toLocaleString()} ·{' '}
                  {previous.record.meta.version} · {previous.record.meta.source}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {run?.record.meta.partial && (
        <p className="product-warning" role="status">
          {run.record.meta.trace.steps.some((step) => step.id === 'ground' && step.timedOut)
            ? 'The provider timed out during the audit. Your extraction is still available for review.'
            : 'The model audit failed. Review the incomplete results before relying on them.'}
        </p>
      )}
      {isArchived && (
        <p className="product-warning" role="status">
          This run used an earlier source snapshot. Evidence links use that snapshot rather than the
          current editor.
        </p>
      )}
      {trace && <TracePanel trace={trace} />}
      <nav className="mobile-panels segmented" aria-label="Workspace panels">
        {['source', 'ledger', 'inspector'].map((panel) => (
          <button
            type="button"
            key={panel}
            aria-pressed={mobilePanel === panel}
            onClick={() => setMobilePanel(panel)}
          >
            {statusLabel(panel)}
          </button>
        ))}
      </nav>
      <div className="workspace-panels" data-mobile={mobilePanel}>
        <SourcePanel
          key={meeting.id}
          input={meeting}
          disabled={busy}
          ageOk={ageOk}
          highlight={highlight}
          onChange={(input) => {
            if (active?.span) setSelection({ ...active, span: undefined })
            props.onChange(input)
          }}
          onSample={props.onSample}
          onError={props.onError}
        />
        <LedgerPanel
          claims={claims}
          run={run}
          input={meeting}
          selected={selected?.id}
          onSelect={select}
          onBulkApprove={props.onBulkApprove}
        />
        <EvidenceInspector
          claim={selected}
          edit={selected && run?.reviews[selected.id]}
          history={run?.history ?? []}
          onHighlight={(span) => {
            if (run && selected) {
              setSelection({ run: run.id, claim: selected.id, span })
              if (matching) setMobilePanel('source')
            }
          }}
          onReview={(edit) => selected && props.onReview(selected, edit)}
          onUndo={props.onUndo}
        />
      </div>
      {isArchived && active?.span && (
        <details className="product-panel archived-source" open>
          <summary>Selected evidence from the saved run</summary>
          <p>
            Line {active.span.line} · {active.span.speaker || 'Unlabeled speaker'}
          </p>
          <blockquote>{active.span.quote}</blockquote>
        </details>
      )}
      {run && (
        <details className="product-panel export-bar">
          <summary>Export meeting ledger</summary>
          <div className="product-actions">
            <label className="product-checkbox">
              <input
                type="checkbox"
                checked={exportScope.approvedOnly}
                onChange={(event) =>
                  setExportScope({ ...exportScope, approvedOnly: event.target.checked })
                }
              />{' '}
              Approved only
            </label>
            <select
              aria-label="Export item type"
              value={exportScope.kind}
              onChange={(event) =>
                setExportScope({ ...exportScope, kind: event.target.value as ExportScope['kind'] })
              }
            >
              <option value="all">All items</option>
              <option value="action">Actions only</option>
              <option value="decision">Decisions only</option>
            </select>
            <input
              aria-label="Export owner"
              value={exportScope.owner}
              placeholder="Any owner"
              onChange={(event) => setExportScope({ ...exportScope, owner: event.target.value })}
            />
            {(['md', 'json', 'csv', 'ics'] as const).map((type) => (
              <button
                type="button"
                className="product-button secondary"
                disabled={!ageOk}
                key={type}
                onClick={() => exportRun(type)}
              >
                {type === 'md' ? 'Markdown' : type.toUpperCase()}
              </button>
            ))}
            <button
              type="button"
              className="product-button secondary"
              disabled={!ageOk}
              onClick={() => window.print()}
            >
              Print
            </button>
            <button
              type="button"
              className="product-button secondary"
              disabled={!ageOk}
              onClick={() => {
                void copyText(exportLedger(run, exportScope, 'md')).catch(() =>
                  props.onError('Clipboard access was blocked. Download Markdown instead.'),
                )
              }}
            >
              Copy Markdown
            </button>
          </div>
          <small>
            ICS includes approved confirmed actions with a valid date as all-day reminders.
          </small>
        </details>
      )}
      {run && <RunAudit record={run.record} />}
      {run && (
        <article className="print-ledger">
          <h1>{run.input.title}</h1>
          <p>
            {run.input.meetingDate || 'Meeting date unspecified'} · {run.record.meta.version} ·{' '}
            {run.record.meta.source}
          </p>
          <pre>{exportLedger(run, exportScope, 'md')}</pre>
        </article>
      )}
    </section>
  )
}

export function TracePanel({ trace }: { trace: PipelineTrace }) {
  return (
    <ol className="product-trace" aria-label="Pipeline stages">
      {trace.steps.map((step) => (
        <li key={step.id} data-stage={step.status}>
          <strong>{step.label}</strong>
          <span>
            {trace.source === 'demo'
              ? step.status === 'skipped'
                ? 'Skipped'
                : 'Stored output'
              : statusLabel(step.status)}
            {trace.source === 'live' && step.latencyMs !== undefined
              ? ' · ' + step.latencyMs + ' ms'
              : ''}
          </span>
          {step.rawSchemaValid !== undefined && (
            <small>Raw schema {step.rawSchemaValid ? 'valid' : 'invalid'}</small>
          )}
          {step.usage?.total !== undefined && (
            <small>{step.usage.total.toLocaleString()} tokens</small>
          )}
        </li>
      ))}
    </ol>
  )
}

export function RunAudit({ record }: { record: RunRecord }) {
  const { findings, notes } = record.result.grounding_audit
  if (findings.length === 0 && notes.length === 0 && record.meta.changes.length === 0) return null
  return (
    <details className="product-panel export-bar">
      <summary>Grounding audit and corrections</summary>
      {notes.map((note, index) => (
        <p key={index}>{note}</p>
      ))}
      {findings.map((finding, index) => (
        <p key={index}>
          <strong>{finding.target}</strong> · {finding.action} · {finding.issue}
        </p>
      ))}
      {record.meta.changes.map((change, index) => (
        <p key={index}>
          <strong>{change.target}</strong> · {change.before} → {change.after} · {change.reason}
        </p>
      ))}
    </details>
  )
}
