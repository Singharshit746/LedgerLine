import { TEAM } from '../data/team.ts'

const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: 'What is Ledgerline?',
    a: 'Ledgerline is coursework for the Bennett University Prompt Engineering Mini-Project. It extracts confirmed decisions and action items from a meeting transcript, then shows how prompt version v1 compares with chained version v2.',
  },
  {
    q: 'Does the site send my notes to a model when I open it?',
    a: 'No. The three built-in samples and the edge-case presets return Sample Dataset Output (Pre-computed) in the browser. A transcript leaves the device only if you paste an API key and run a custom transcript.',
  },
  {
    q: 'Are the sample minutes written by a live model?',
    a: 'No. The sample meetings, gold action lists, and stored v1/v2 outputs are course fixtures labelled by the project team. Live model text is optional, labelled when it runs, and is not the copy on this website.',
  },
  {
    q: 'What is the difference between v1 and v2?',
    a: 'v1 is a single-pass extraction prompt. v2 runs structured extraction, then a grounding audit that keeps only items with a verbatim quote. The workspace Generate control runs v1 or v2. v3 is inspectable on the Architecture section.',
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
        <h2 id="faq-title">How the prototype is meant to be read.</h2>
        <p className="section-copy">
          Short answers for evaluators. The longer limits sit in Evaluation.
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
