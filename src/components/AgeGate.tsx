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
          workspace is closed on this device. Architecture and evaluation stay readable. There is no
          account signup in this prototype.
        </p>
      ) : (
        <p className="section-copy">
          There is no signup form. This confirmation is the age gate that would sit on signup. The
          workspace can take a transcript, names, and an optional API key, so it stays closed until
          you confirm you are at least {MIN_AGE}.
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
