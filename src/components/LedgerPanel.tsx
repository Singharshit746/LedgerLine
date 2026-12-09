import { statusLabel } from '../lib/presentation.ts'
import { useMemo, useState } from 'react'
import type { ClaimKind, LedgerClaim } from '../lib/claims.ts'
import {
  displayedClaim,
  eligibleForBulkReview,
  type MeetingInput,
  type SavedRun,
} from '../lib/meetings.ts'

const claimLabels: Record<ClaimKind, string> = {
  action: 'Actions',
  decision: 'Decisions',
  question: 'Questions',
  risk: 'Risks',
  ambiguity: 'Ambiguities',
  rejected: 'Rejected',
}

function today() {
  const d = new Date()
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}

export function Overview({
  input,
  claims,
  run,
}: {
  input: MeetingInput
  claims: LedgerClaim[]
  run?: SavedRun
}) {
  const actions = claims.filter(({ kind }) => kind === 'action')
  const reviewed = claims.filter(
    (claim) => run?.reviews[claim.id] && run.reviews[claim.id].status !== 'unreviewed',
  ).length
  const metrics = [
    [
      'Confirmed decisions',
      claims.filter(({ kind, commitment }) => kind === 'decision' && commitment === 'confirmed')
        .length,
    ],
    ['Action items', actions.length],
    [
      'Unassigned',
      actions.filter((claim) => !displayedClaim(claim, run?.reviews[claim.id]).owners.length)
        .length,
    ],
    [
      'Unresolved deadlines',
      actions.filter((claim) => !displayedClaim(claim, run?.reviews[claim.id]).deadline).length,
    ],
    [
      'Conditional commitments',
      claims.filter(({ commitment }) => commitment === 'conditional').length,
    ],
    ['Questions', claims.filter(({ kind }) => kind === 'question').length],
    ['Risks and blockers', claims.filter(({ kind }) => kind === 'risk').length],
    ['Reviewed', reviewed + ' / ' + claims.length],
  ]
  return (
    <div className="ledger-overview">
      <h3>{input.title}</h3>
      <p className="product-muted">
        {[input.meetingDate, input.timezone, input.participants].filter(Boolean).join(' · ') ||
          'No meeting details supplied'}
      </p>
      <dl className="overview-grid">
        {metrics.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {run && (
        <div className="product-stack">
          <label>
            Review progress <progress value={reviewed} max={Math.max(claims.length, 1)} />
          </label>
          <p className="product-muted">
            Verification:{' '}
            {['supported', 'partial', 'uncertain', 'contradicted', 'unsupported']
              .map(
                (label) =>
                  label + ' ' + claims.filter(({ verification }) => verification === label).length,
              )
              .join(' · ')}
          </p>
        </div>
      )}
    </div>
  )
}

type View = 'overview' | 'all' | ClaimKind

interface Props {
  claims: LedgerClaim[]
  run?: SavedRun
  input: MeetingInput
  selected?: string
  onSelect: (claim: LedgerClaim) => void
  onBulkApprove: () => void
}

export function LedgerPanel({ claims, run, input, selected, onSelect, onBulkApprove }: Props) {
  const [view, setView] = useState<View>('all')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [layout, setLayout] = useState('table')
  const [group, setGroup] = useState('none')
  const [sort, setSort] = useState('source')
  const rows = useMemo(
    () =>
      claims
        .map((claim) => ({ claim, value: displayedClaim(claim, run?.reviews[claim.id]) }))
        .filter(
          ({ claim, value }) =>
            (view === 'all' || claim.kind === view) &&
            (filter === 'all' || value.status === filter || claim.verification === filter) &&
            [value.text, ...value.owners, value.deadline, claim.condition]
              .join(' ')
              .toLowerCase()
              .includes(search.trim().toLowerCase()),
        )
        .sort((a, b) =>
          sort === 'deadline'
            ? (a.value.deadline || '9999').localeCompare(b.value.deadline || '9999')
            : sort === 'owner'
              ? a.value.owners.join().localeCompare(b.value.owners.join())
              : 0,
        ),
    [claims, run, view, filter, search, sort],
  )
  const groups = new Map<string, typeof rows>()
  for (const row of rows) {
    const { value } = row
    const groupKey =
      group === 'owner'
        ? value.owners.join(', ') || 'Unassigned'
        : group === 'deadline'
          ? value.deadline || 'Unresolved'
          : group === 'review'
            ? statusLabel(value.status)
            : ''
    groups.set(groupKey, [...(groups.get(groupKey) ?? []), row])
  }
  const eligible = claims.filter((claim) =>
    eligibleForBulkReview(claim, run?.reviews[claim.id]),
  ).length
  const views: View[] = [
    'overview',
    'all',
    'action',
    'decision',
    'question',
    'risk',
    'ambiguity',
    'rejected',
  ]
  return (
    <section className="product-panel ledger-panel" aria-labelledby="ledger-heading">
      <header className="panel-heading">
        <h2 id="ledger-heading">Meeting ledger</h2>
        {run && (
          <span className="data-label">
            {run.record.meta.source === 'demo'
              ? 'Stored demo'
              : run.record.meta.partial
                ? 'Partial run'
                : 'Live run'}{' '}
            / {run.record.meta.version}
          </span>
        )}
      </header>
      <nav className="ledger-tabs" aria-label="Ledger categories">
        {views.map((tab) => (
          <button type="button" key={tab} aria-pressed={view === tab} onClick={() => setView(tab)}>
            {tab === 'overview' ? 'Overview' : tab === 'all' ? 'All items' : claimLabels[tab]}
          </button>
        ))}
      </nav>
      {view === 'overview' ? (
        <Overview input={run?.input ?? input} claims={claims} run={run} />
      ) : (
        <div className="panel-body product-stack">
          <div className="ledger-filters">
            <label className="visually-hidden" htmlFor="ledger-search">
              Search ledger
            </label>
            <input
              id="ledger-search"
              type="search"
              placeholder="Search claims, owners, conditions…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select
              aria-label="Filter status"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              {[
                'unreviewed',
                'approved',
                'rejected',
                'supported',
                'uncertain',
                'contradicted',
                'unsupported',
                'partial',
              ].map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
          </div>
          <div className="ledger-options">
            <select
              aria-label="Sort claims"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="source">Source order</option>
              <option value="deadline">Deadline order</option>
              <option value="owner">Owner order</option>
            </select>
            <select
              aria-label="Group claims"
              value={group}
              onChange={(event) => setGroup(event.target.value)}
            >
              <option value="none">No grouping</option>
              <option value="owner">Group by owner</option>
              <option value="deadline">Group by deadline</option>
              <option value="review">Group by review</option>
            </select>
            <select
              aria-label="Ledger layout"
              value={layout}
              onChange={(event) => setLayout(event.target.value)}
            >
              <option value="table">Table</option>
              <option value="list">Compact list</option>
            </select>
            {eligible > 0 && (
              <button type="button" className="product-button secondary" onClick={onBulkApprove}>
                Approve supported ({eligible})
              </button>
            )}
          </div>
          {!rows.length && (
            <div className="product-empty">
              <strong>{run ? 'No matching claims' : 'The ledger is empty'}</strong>
              <p>
                {run
                  ? 'Choose another category or adjust your filters.'
                  : 'Load a sample or analyze your meeting notes to start.'}
              </p>
            </div>
          )}
          {[...groups].map(([label, items]) => (
            <div className="ledger-group" key={label}>
              {label && <h3>{label}</h3>}
              {layout === 'table' ? (
                <div className="ledger-table-wrap">
                  <table className="ledger-table">
                    <thead>
                      <tr>
                        <th scope="col">Claim</th>
                        <th scope="col">Owner</th>
                        <th scope="col">Deadline</th>
                        <th scope="col">Review</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map(({ claim, value }) => (
                        <tr key={claim.id} data-selected={selected === claim.id}>
                          <td>
                            <button
                              type="button"
                              className="claim-button"
                              onClick={() => onSelect(claim)}
                            >
                              {value.text}
                            </button>
                            <div className="row-meta">
                              {statusLabel(claim.kind)} · {statusLabel(claim.verification)}
                              {claim.commitment === 'conditional' ? ' · Conditional' : ''}
                              {claim.dependencies.length ? ' · Dependency' : ''}
                            </div>
                          </td>
                          <td>
                            {claim.kind === 'action'
                              ? value.owners.join(', ') || 'Unassigned'
                              : '—'}
                          </td>
                          <td>
                            {claim.kind === 'action' ? (
                              <span
                                className={
                                  value.deadline &&
                                  value.deadline < today() &&
                                  value.execution !== 'complete'
                                    ? 'due-past'
                                    : ''
                                }
                              >
                                {value.deadline || 'TBD'}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            <span className="review-label" data-review={value.status}>
                              {statusLabel(value.status)}
                            </span>
                            {value.corrected && <small className="row-meta">Human edit</small>}
                            {value.execution === 'complete' && (
                              <small className="row-meta">Complete</small>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ul className="ledger-list">
                  {items.map(({ claim, value }) => (
                    <li key={claim.id} data-selected={selected === claim.id}>
                      <button
                        type="button"
                        className="claim-button"
                        onClick={() => onSelect(claim)}
                      >
                        {value.text}
                      </button>
                      <small className="row-meta">
                        {statusLabel(claim.kind)} · {statusLabel(claim.verification)} ·{' '}
                        {statusLabel(value.status)}
                        {claim.kind === 'action'
                          ? ' · ' +
                            (value.owners.join(', ') || 'Unassigned') +
                            ' · ' +
                            (value.deadline || 'TBD')
                          : ''}
                      </small>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
