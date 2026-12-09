import { useState } from 'react'
import type { LedgerClaim } from '../lib/claims.ts'
import { displayedClaim, type ReviewEdit, type ReviewEvent } from '../lib/meetings.ts'
import type { EvidenceSpan } from '../lib/transcript.ts'
import { statusLabel } from '../lib/presentation.ts'

interface Props {
  claim?: LedgerClaim
  edit?: ReviewEdit
  history: ReviewEvent[]
  onHighlight: (evidence: EvidenceSpan) => void
  onReview: (patch: Partial<ReviewEdit>) => void
  onUndo: () => void
}

export function EvidenceInspector({ claim, edit, history, onHighlight, onReview, onUndo }: Props) {
  return (
    <aside className="product-panel inspector-panel" aria-labelledby="inspector-heading">
      <header className="panel-heading">
        <h2 id="inspector-heading">Evidence inspector</h2>
      </header>
      {claim ? (
        <ClaimDetails
          key={claim.id + JSON.stringify(edit)}
          claim={claim}
          edit={edit}
          history={history}
          onHighlight={onHighlight}
          onReview={onReview}
          onUndo={onUndo}
        />
      ) : (
        <div className="panel-body product-empty">
          <strong>Select a claim</strong>
          <p>Open a ledger row to inspect its source and review its fields.</p>
        </div>
      )}
    </aside>
  )
}

function ClaimDetails({
  claim,
  edit,
  history,
  onHighlight,
  onReview,
  onUndo,
}: Omit<Props, 'claim'> & { claim: LedgerClaim }) {
  const value = displayedClaim(claim, edit)
  const [text, setText] = useState(value.text)
  const [owners, setOwners] = useState(value.owners.join(', '))
  const [deadline, setDeadline] = useState(value.deadline)
  const rows = history.filter(({ claimId }) => claimId === claim.id)
  const dirty =
    text !== value.text || owners !== value.owners.join(', ') || deadline !== value.deadline
  function quote(span: EvidenceSpan, index: number) {
    return (
      <figure className="evidence-quote" key={span.segment + ':' + span.start + ':' + index}>
        <blockquote>{span.quote}</blockquote>
        <figcaption>
          <button type="button" className="text-button" onClick={() => onHighlight(span)}>
            Line {span.line} · {span.speaker || 'Unlabeled speaker'}
          </button>
        </figcaption>
      </figure>
    )
  }
  return (
    <div className="panel-body product-stack">
      <div>
        <p className="data-label">
          {statusLabel(claim.kind)} · {statusLabel(claim.commitment)}
        </p>
        <h3>{value.text}</h3>
        <p className="product-muted">
          AI verification: {statusLabel(claim.verification)} ·{' '}
          {value.corrected ? 'Human corrected · ' : ''}
          {statusLabel(value.status)}
        </p>
      </div>
      {claim.evidence.length ? (
        claim.evidence.map(quote)
      ) : (
        <p className="product-warning">Source quotation could not be established.</p>
      )}
      {claim.condition && (
        <p>
          <strong>Condition.</strong> {claim.condition}
        </p>
      )}
      {!!claim.dependencies.length && (
        <p>
          <strong>Dependencies.</strong> {claim.dependencies.join('; ')}
        </p>
      )}
      {claim.deadline.expression && (
        <div>
          <strong>Spoken deadline</strong>
          <p>{claim.deadline.expression}</p>
          <p className="product-muted">
            {claim.deadline.date || statusLabel(claim.deadline.state)}
            {claim.deadline.endDate ? ' to ' + claim.deadline.endDate : ''}
            {claim.deadline.time ? ' at ' + claim.deadline.time : ''}
            {claim.deadline.timezone ? ' ' + claim.deadline.timezone : ''}
          </p>
        </div>
      )}
      {!!claim.fields.length && (
        <details className="workspace-detail">
          <summary>Field checks</summary>
          <p className="product-muted">Model verdicts with locally matched source spans.</p>
          {claim.fields.map((field) => (
            <div key={field.name} className="field-check">
              <strong>
                {statusLabel(field.name)} · {statusLabel(field.verdict)}
              </strong>
              <p>{field.reason}</p>
              {field.evidence.map(quote)}
            </div>
          ))}
        </details>
      )}
      {!!claim.contradictions.length && (
        <div>
          <strong>Contradictory evidence</strong>
          {claim.contradictions.map(quote)}
        </div>
      )}
      {!!claim.warnings.length && (
        <ul className="evidence-warnings">
          {claim.warnings.map((warning, index) => (
            <li key={index}>{warning}</li>
          ))}
        </ul>
      )}
      {(claim.original || value.corrected) && (
        <details className="workspace-detail">
          <summary>Original AI values</summary>
          <p>{claim.original?.text ?? claim.text}</p>
          <p>
            {(claim.original?.owners ?? claim.owners).join(', ') || 'Unassigned'} ·{' '}
            {claim.original?.deadline || claim.deadline.date || 'TBD'}
          </p>
          {claim.original?.evidence.map(quote)}
        </details>
      )}
      <form
        className="product-stack review-form"
        onSubmit={(event) => {
          event.preventDefault()
          onReview({
            text,
            ...(claim.kind === 'action' && { owners: owners.split(','), deadline }),
          })
        }}
      >
        <label>
          Claim text{' '}
          <textarea rows={2} value={text} onChange={(event) => setText(event.target.value)} />
        </label>
        {claim.kind === 'action' && (
          <>
            <label>
              Owners{' '}
              <input
                value={owners}
                onChange={(event) => setOwners(event.target.value)}
                placeholder="Unassigned"
              />
            </label>
            <label>
              Deadline{' '}
              <input
                type="date"
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
              />
            </label>
            <label>
              Task execution{' '}
              <select
                value={value.execution}
                onChange={(event) =>
                  onReview({ execution: event.target.value === 'complete' ? 'complete' : 'open' })
                }
              >
                <option value="open">Open</option>
                <option value="complete">Complete</option>
              </select>
            </label>
          </>
        )}
        <button type="submit" className="product-button secondary" disabled={!dirty}>
          Save correction
        </button>
      </form>
      <div className="product-actions">
        <button
          type="button"
          className="product-button"
          onClick={() => {
            if (
              (claim.verification === 'supported' && !value.corrected) ||
              window.confirm(
                'Approve this item as a human reviewer? AI verification remains ' +
                  claim.verification +
                  '.',
              )
            )
              onReview({ status: 'approved' })
          }}
          disabled={dirty || value.status === 'approved'}
        >
          Approve
        </button>
        <button
          type="button"
          className="product-button secondary"
          disabled={dirty || value.status === 'rejected'}
          onClick={() => onReview({ status: 'rejected' })}
        >
          Reject
        </button>
        {!!history.length && (
          <button type="button" className="text-button" onClick={onUndo}>
            Undo last review
          </button>
        )}
      </div>
      {!!rows.length && (
        <details className="workspace-detail">
          <summary>Review history ({rows.length})</summary>
          <ul>
            {rows.map((event, index) => (
              <li key={index}>
                {new Date(event.at).toLocaleString()} ·{' '}
                {event.undoOf !== undefined ? 'Undo ? ' : ''}
                {statusLabel(event.after?.status ?? 'unreviewed')}
                {event.after?.text || event.after?.owners || event.after?.deadline !== undefined
                  ? ' · Correction'
                  : ''}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
