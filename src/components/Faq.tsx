import { TEAM } from '../data/team.ts'

const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: 'What is Ledgerline?',
    a: 'Ledgerline organizes meeting decisions, action items and unresolved questions into a reviewable ledger linked to the original notes.',
  },
  {
    q: 'Does the site send my notes to a model when I open it?',
    a: 'No. Offline demos return stored output in the browser. Live analysis and experiments require provider settings and consent for each run.',
  },
  {
    q: 'Are the sample minutes written by a live model?',
    a: 'The v1/v2 demo outputs are precomputed fixtures. Live and stored results carry separate source labels in the ledger and experiment lab.',
  },
  {
    q: 'How do the strategies compare?',
    a: 'v1 uses one model call. v2 adds a transcript audit. Live v3 checks each claim and field, attaches source spans and reconciles repeated claims. The lab also supports the original v0 text baseline.',
  },
  {
    q: 'Who wrote Ledgerline?',
    a: `${TEAM.map((member) => `${member.name} (${member.enrolment})`).join(', ')}. Bennett University Prompt Engineering Mini-Project.`,
  },
  {
    q: 'Is there a signup for children?',
    a: 'No. Ledgerline has no account signup. The workspace stays closed until you confirm you are 13 or older. The prototype is not directed at children under 13.',
  },
]

export function Faq() {
  return (
    <section className="section" id="faq" aria-labelledby="faq-title">
      <div className="wrap">
        <p className="kicker">Questions</p>
        <h2 id="faq-title">Using Ledgerline</h2>
        <p className="section-copy">
          See Evaluation for the fixture rubric and reliability limits.
        </p>
        <dl className="faq-list">
          {FAQ_ITEMS.map((item) => (
            <div className="faq-item" key={item.q}>
              <dt>{item.q}</dt>
              <dd>{item.a}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
