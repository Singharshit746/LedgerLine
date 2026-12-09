import { TEAM } from '../data/team.ts'

export function Authors() {
  return (
    <section className="section" id="authors" aria-labelledby="authors-title">
      <div className="wrap">
        <p className="kicker">Authors</p>
        <h2 id="authors-title">Written by the Ledgerline team at Bennett University.</h2>
        <p className="section-copy">
          Ledgerline is assessed coursework, not a commercial minutes product. The people below
          designed the prompts, labelled the gold action items by hand, and wrote the three sample
          meetings as course fixtures.
        </p>
        <div className="table-wrap author-roster">
          <table className="data">
            <thead>
              <tr>
                <th>Name</th>
                <th>Enrolment</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              {TEAM.map((member) => (
                <tr key={member.enrolment}>
                  <td data-label="Name">{member.name}</td>
                  <td data-label="Enrolment">{member.enrolment}</td>
                  <td data-label="Role">
                    {member.role}. {member.focus}.
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <article className="author-bio">
          <h3>Author bio</h3>
          <p>
            We are undergraduate students on the Bennett University Prompt Engineering Mini-Project.
            This workspace is our submission: extract verified decisions and action items from a
            transcript, then show how a single-pass prompt fails and how a grounding chain repairs
            those failures on the same meetings.
          </p>
          <p>
            The paragraphs on this site, the gold lists, and the stored Sample Dataset Output were
            written and checked by us. They are not a live-model blog. If you run Live API, that
            optional output is labelled separately and still needs a human sign-off.
          </p>
          <p className="tiny muted">
            Public contact: the course instructor. Enrolment IDs and viva roles are in this table
            and in CONTRIBUTIONS.md.
          </p>
        </article>
      </div>
    </section>
  )
}
