import { researchCases } from '../data/researchCases.ts'
import { evaluationRows, goldSets, rubric } from '../data/evaluation.ts'
import { samples } from '../data/samples.ts'

function pct(value: number): string {
  return `${Math.round(value * 100)}%`
}

const sampleTitle = (id: string) => samples.find((sample) => sample.id === id)?.title ?? id

export function Evaluation() {
  const rows = evaluationRows()

  return (
    <section className="section" id="evaluation" aria-labelledby="eval-title">
      <div className="wrap">
        <p className="kicker">Evaluation and testing</p>
        <h2 id="eval-title">Evaluate what the model recovered and what it invented.</h2>
        <p className="section-copy">
          Each built-in transcript is scored twice: v1 Baseline and v2 Chained + grounding. Figures
          compare stored Sample Dataset Output (Pre-computed) with a human gold list. They are not
          live-model scores. The benchmark command can run the same cases live with an API key.
        </p>
      </div>

      <div className="wrap" style={{ marginTop: 40 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 20, letterSpacing: '-0.02em' }}>Rubric</h3>
        <ul className="fail-list">
          {rubric.map((item) => (
            <li key={item.name}>
              <strong>{item.name}</strong>
              <span className="muted">{item.detail}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="wrap-wide" style={{ marginTop: 40 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 20, letterSpacing: '-0.02em' }}>
          Six-case benchmark
        </h3>
        <p className="tiny muted" style={{ marginBottom: 12 }}>
          Sample Dataset Output (Pre-computed). Hallucination rate is lower-is-better. Failure and
          fix columns summarize the annotated fixture errors.
        </p>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Case</th>
                <th scope="col">Prompt</th>
                <th scope="col">Decision precision</th>
                <th scope="col">Action-item recall</th>
                <th scope="col">Owner accuracy</th>
                <th scope="col">Deadline grounding</th>
                <th scope="col">Schema</th>
                <th scope="col">Hallucination rate</th>
                <th scope="col">Failure / fix</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.caseId}>
                  <td>
                    {sampleTitle(row.sampleId)}
                    <br />
                    <span className="tiny muted">{row.caseId}</span>
                  </td>
                  <td>{row.version === 'v1' ? 'v1 Baseline' : 'v2 Chained'}</td>
                  <td>{pct(row.decisionPrecision)}</td>
                  <td>{pct(row.actionRecall)}</td>
                  <td>{pct(row.ownerAccuracy)}</td>
                  <td>{pct(row.deadlineGrounding)}</td>
                  <td>{row.schemaValid ? 'Valid' : 'Invalid'}</td>
                  <td>{pct(row.hallucinationRate)}</td>
                  <td>
                    <span className="tiny">{row.failure}</span>
                    <br />
                    <span className="tiny muted">{row.fix}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="wrap" style={{ marginTop: 48 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 20, letterSpacing: '-0.02em' }}>Gold lists</h3>
        <p className="muted" style={{ marginBottom: 16 }}>
          These are the action items a human annotator kept. Use them when you inspect a live run.
        </p>
        <div className="stack">
          {goldSets.map((gold) => (
            <article className="card-line" key={gold.sampleId}>
              <h4>{sampleTitle(gold.sampleId)}</h4>
              <p className="tiny muted">Keep</p>
              <ul>
                {gold.actionItems.map((item) => (
                  <li key={item.task}>
                    {item.task} · {item.owner} · {item.deadline}
                  </li>
                ))}
              </ul>
              <p className="tiny muted">Reject if extracted as work</p>
              <p>{gold.disallowed.join('; ')}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="wrap" style={{ marginTop: 48 }}>
        <h3>Synthetic research cases</h3>
        <p className="section-copy">
          {researchCases.length} additional cases have evidence-backed gold labels. The development
          and held-out splits can be run separately. No live scores have been collected for this
          dataset.
        </p>
        <details className="product-panel export-bar">
          <summary>Browse cases and gold labels</summary>
          {researchCases.map((item) => (
            <details className="workspace-detail" key={item.id}>
              <summary>
                {item.title} ? {item.domain} ? {item.split}
              </summary>
              {item.gold.length ? (
                <ul>
                  {item.gold.map((gold) => (
                    <li key={gold.id}>
                      {gold.kind} ? {gold.text} ? {gold.quote}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No gold commitments.</p>
              )}
            </details>
          ))}
        </details>
      </div>
      <div className="wrap" style={{ marginTop: 48 }} id="limitations">
        <h3 style={{ margin: '0 0 12px', fontSize: 20, letterSpacing: '-0.02em' }}>
          Limitations and responsible AI
        </h3>
        <ul className="fail-list">
          <li>
            <strong>Hallucination on implicit commitments</strong>
            <span className="muted">
              v2 still cannot reliably turn silence, nods, or “someone should” into owners. Implicit
              agreement that never becomes a named assignment will be dropped or flagged. That is
              intended, and it can hide real work if the transcript never names the person.
            </span>
          </li>
          <li>
            <strong>Speaker diarization quality</strong>
            <span className="muted">
              Quotes and owners assume the transcript labels speakers. Overlapping talk, unnamed
              “Speaker 2”, or a single block of notes without turns will make grounding fail even
              when the pipeline schema is valid.
            </span>
          </li>
          <li>
            <strong>Do not paste confidential or personal transcripts</strong>
            <span className="muted">
              Live runs send the notes to the chosen provider after consent. Use approved
              transcripts and remove data you are not authorized to disclose.
            </span>
          </li>
          <li>
            <strong>Human signoff is mandatory</strong>
            <span className="muted">
              Do not send the action-item table to people until a human has checked every owner,
              deadline, and quote. Ledgerline is a draft minutes aid, not an assignment of work.
            </span>
          </li>
          <li>
            <strong>Other limits</strong>
            <span className="muted">
              The prompts target English and need meeting metadata for relative dates. Fixture
              scores describe the stored outputs. V3 model field verdicts require human review.
            </span>
          </li>
        </ul>
      </div>
    </section>
  )
}
