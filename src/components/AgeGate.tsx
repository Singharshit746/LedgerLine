import { MIN_AGE, type AgeStatus, writeAgeStatus } from '../lib/compliance.ts'

export function AgeGate({
  status,
  onChange,
}: {
  status: AgeStatus
  onChange: (status: AgeStatus) => void
}) {
  if (status === 'ok') return null

  return (
    <section className="age-gate" aria-labelledby="age-title">
      <p className="kicker">Age confirmation · COPPA</p>
      <h2 id="age-title">Confirm you are {MIN_AGE} or older before using the workspace.</h2>
      {status === 'blocked' ? (
        <p className="section-copy">
          Ledgerline does not collect personal information from children under {MIN_AGE}. The
          workspace stays closed for this session. You can still read the evaluation and help pages.
        </p>
      ) : (
        <p className="section-copy">
          You can use the workspace after confirming your age. Use synthetic notes for demos and
          send meeting content to a model provider only with permission.
        </p>
      )}
      {status === 'unknown' ? (
        <div className="btn-row">
          <button
            className="btn"
            type="button"
            onClick={() => {
              writeAgeStatus('ok')
              onChange('ok')
            }}
          >
            I am {MIN_AGE} or older
          </button>
          <button
            className="btn btn-quiet"
            type="button"
            onClick={() => {
              writeAgeStatus('blocked')
              onChange('blocked')
            }}
          >
            I am under {MIN_AGE}
          </button>
        </div>
      ) : null}
    </section>
  )
}
