# Team contributions

Ledgerline · Bennett University Prompt Engineering Mini-Project

This is the original project contribution record. Its viva notes describe the initial release. See [README.md](README.md) for current product behavior.

This file is the roster, the role split, and the viva pack. Each person owns one slice of the product and one slice of the viva. Everyone still needs the 30-second product line and the start steps.

## Team

| Name            | Enrolment / ID | Role                   | Owns in the repo                                               |
| --------------- | -------------- | ---------------------- | -------------------------------------------------------------- |
| Harshit Singh   | S24CSEU0731    | Prompt architecture    | v0, v1, JSON schema, sample meetings, Architecture page        |
| Aditi Bhutani   | S24CSEU2422    | Grounding chain        | v2 Step 1, v2 Step 2, v3, edge presets, grounding diffs        |
| Aditya Bhatt    | S24CSEU1045    | Evaluation             | Gold labels, rubric, six-case table, sign-off, Markdown export |
| Krishna Solanki | S24CSEU0044    | Workspace and pipeline | Generate, live API, privacy, how to start                      |

Emails are not published on the prototype. Examiners should use the course channel.

## How to start the project

You need Node.js 24 LTS or newer (it includes npm).

```bash
npm ci
npm run dev
```

Open `http://localhost:5173/`. Confirm you are 13 or older. Load **Software sprint sync**. Click **Generate**. Samples do not need an API key.

Production preview:

```bash
npm run build
npm run preview
```

Open `http://localhost:4173/`. Same age gate, then the same sample.

Do not paste a live API key unless the examiner asks for Live API. Built-in samples and edge presets stay on **Sample Dataset Output (Pre-computed)**.

## Viva run of show (about 8 minutes)

Krishna starts the app and drives the workspace. The others talk over the screen. Do not read this file aloud.

1. Krishna: age gate, then “samples never call a model.”
2. Harshit: problem, v0 vs v1, why we have a schema.
3. Krishna: load Software sprint sync, Generate on v1, then v2.
4. Aditi: Grounding audit and Flagged Ambiguities on that sample.
5. Aditya: Evaluation table, one gold match, hallucination rate.
6. Aditi: Dual owners, then Tentative phrasing.
7. Aditya: edit an owner, Signed off, download Markdown.
8. Krishna: privacy line, then stop.

If time is short, skip Dual owners and keep Tentative phrasing.

## Prompt work

| Person        | Versions owned                         | Notes                                                                           |
| ------------- | -------------------------------------- | ------------------------------------------------------------------------------- |
| Harshit Singh | v0 draft, v1 baseline, sample meetings | Unconstrained secretary; then schema plus calendar hints with completeness bias |
| Aditi Bhutani | v2 Step 1, v2 Step 2, v3               | No inference; quote check; dual owners and conditional commitments              |

What to say in viva: who wrote each system prompt, who chose the JSON schema, who decided that inferred owners are a scoring failure.

## Test and evaluation work

| Person        | Work                                                                | Artefact                             |
| ------------- | ------------------------------------------------------------------- | ------------------------------------ |
| Aditya Bhatt  | Gold labels for Software sprint sync                                | `src/data/evaluation.ts`             |
| Aditya Bhatt  | Gold labels for Student club event planning                         | `src/data/evaluation.ts`             |
| Aditya Bhatt  | Gold labels for Vendor and budget review                            | `src/data/evaluation.ts`             |
| Aditi Bhutani | Edge-case presets (relative dates, dual owners, tentative phrasing) | `src/data/edgeCases.ts`              |
| Aditya Bhatt  | Rubric, six-case table, sign-off and export                         | Evaluation page, `src/lib/export.ts` |

What to say in viva: how task wording matches a gold action once, with separate exact owner and deadline checks, and why hallucination rate is lower-is-better.

## Interface and pipeline work

| Person          | Work                                        | Artefact                                   |
| --------------- | ------------------------------------------- | ------------------------------------------ |
| Krishna Solanki | Workspace, sample loader, Generate          | `src/components/Workspace.tsx`             |
| Krishna Solanki | Live API + demo routing                     | `src/lib/pipeline.ts`, `src/lib/api.ts`    |
| Aditya Bhatt    | Inline edit, sign-off, Markdown/JSON export | `src/lib/export.ts`                        |
| Aditi Bhutani   | Pipeline trace and grounding diffs          | `src/lib/trace.ts`, `src/lib/grounding.ts` |
| Krishna Solanki | Limitations copy                            | Evaluation page                            |

What to say in viva: samples without a pasted key never call a model; a pasted key is required for custom transcripts.

## Report and repository

| Person          | Work                                                   | Status              |
| --------------- | ------------------------------------------------------ | ------------------- |
| Harshit Singh   | Mini-project report (problem, method, results, limits) | Draft with the team |
| Aditi Bhutani   | Architecture prompt copy                               | In repo             |
| Krishna Solanki | `README.md` setup                                      | In repo             |
| Aditya Bhatt    | This contributions table                               | Complete            |

## Role-wise viva cards

Memorize your card. If the examiner asks outside your role, hand off: “Aditi owns grounding. I can start, then she should take it.”

### Everyone (30 seconds)

Ledgerline turns a messy meeting transcript into confirmed decisions and action items with owners, deadlines or TBD, and a verbatim quote. v1 is one prompt. v2 extracts, then audits against the transcript. v3 is inspectable; Generate only runs v1 and v2. Three samples are pre-computed. Human sign-off is required before anyone is assigned work.

### Harshit Singh · Prompt architecture · S24CSEU0731

**Open with.** We treated this as a prompt problem, not a chatbot. v0 asks the model to be helpful and invent missing fields. That invents work from brainstorms. v1 adds the JSON schema and a meeting-date calendar, but still prefers a complete list, so borrowed Fridays and job-title owners survive. The three sample meetings were written as fixtures so those failures show up on the same notes every time.

**Show.** Architecture section. Point at v0, then v1. Name the three fields that must exist on an action item: task, owner, deadline. Quote is required so later grounding has something to check.

**If they ask why a schema.** Free text cannot be scored. Schema lets us count decision precision, action recall, owner accuracy, deadline grounding, schema validity, and hallucination rate.

**If they ask why v1 still fails.** Completeness bias. The prompt still says to infer. Jordan’s Friday PR is real. The grant-report Wednesday is a neighboring date. v1 copies it onto the wrong task.

**Do not.** Do not claim v1 is the production prompt. The workspace default comparison is v1 vs v2.

### Aditi Bhutani · Grounding chain · S24CSEU2422

**Open with.** v2 is two prompts. Step 1 extracts with no inference. Step 2 is a grounding auditor: the quote must appear in the transcript, unsupported dates become TBD, unsupported owners become Unassigned, unadopted ideas go to Flagged Ambiguities. v3 only refines dual owners and if/unless commitments. Generate does not run v3.

**Show.** After Krishna generates v2 on Software sprint sync, open Grounding audit. Point at a before/after: invoice rewrite removed, Marketing not an owner, Sam’s QA stays TBD until the PR exists.

**Then.** Load Dual owners. v1 merges two people. v2 or v3 keeps one accepted owner and flags the backup. Load Tentative phrasing. “Maybe we should launch” is not a confirmed decision.

**If they ask what a quote check is.** The quote string must be a verbatim span, allowing only trivial whitespace. If the model wrote a paraphrase, Step 2 removes or corrects the item.

**If they ask about relative dates.** Load Relative dates with a meeting date, then the same notes with the date cleared. Next Friday can resolve only when the meeting date exists. Otherwise TBD.

### Aditya Bhatt · Evaluation · S24CSEU1045

**Open with.** We scored six cases: three samples times v1 and v2, against gold lists we labelled by hand. Lower hallucination rate is better. v2 is the version that recovers gold actions with a valid schema and drops v1’s invented owners and dates. A reviewer can still edit an owner, toggle Signed off, and take that into the Markdown export. That is the human check the scores assume.

**Show.** Evaluation section. Read one row out loud, for example Software sprint sync v1 vs v2. Then open the gold list for that sample. A match uses task wording alone. Owner and deadline accuracy are scored separately. Then edit one owner, Signed off, download `ledgerline.md`, and point at the sign-off column.

**Numbers to know.** Decision precision, action-item recall, owner accuracy, deadline grounding, schema validity, hallucination rate. Hallucination rate counts unsupported distinct confirmed decisions and action claims once, including fabricated quotes and unsupported named owners or calendar deadlines.

**If they ask who labelled gold.** The team. Not a model. Stored Sample Dataset Output is a fixture, not a live call.

**If they ask for limits.** Implicit commitments without a named owner are dropped or flagged. Quality depends on speaker labels. English only. Relative dates need the meeting-date field.

### Krishna Solanki · Workspace and pipeline · S24CSEU0044

**Open with.** I start the demo and drive Generate. `npm ci`, `npm run dev`, browser to localhost 5173. Age gate first. No account. Samples stay local. Generate on a sample without a key returns pre-computed v1 or v2. A transcript leaves the machine only if someone pastes an API key.

**Show.** Terminal, then the age gate, then Software sprint sync, Generate v1, then v2. Live API stays closed. Point at the billing note next to Generate if the examiner asks about cost: a pasted key is pay-as-you-go at the provider; there is no Ledgerline subscribe button.

**If they ask why samples are pre-computed.** So evaluation is stable. A live model would change the six-case table between runs.

**If they ask how to start.** Node 20, this folder, `npm ci`, `npm run dev`. Preview is `npm run build` then `npm run preview` on port 4173. Keys never go in `VITE_` variables.

**If they ask about security.** Keys stay in memory for the tab. They are not written to session storage. Session replay stays off. Inputs are marked to be masked.

**Drive, do not narrate prompts.** Hand the why to Harshit or Aditi. Hand scoring and sign-off to Aditya.

## Viva readiness

- [ ] Krishna can start `npm run dev`, open the age gate, load Software sprint sync, and run v1 then v2.
- [ ] Harshit can explain v0 vs v1 vs schema without reading the screen.
- [ ] Aditi can load Dual owners and Tentative phrasing and point at Flagged Ambiguities.
- [ ] Aditi can open Grounding audit and read a before/after deadline or owner change.
- [ ] Aditya can walk the six-case table, edit an owner, sign off, and export Markdown.
- [ ] Krishna can state the privacy rule: do not paste confidential transcripts; live mode sends text to a provider.

## Sign-off

| Person          | Date | Confirms the row above is accurate |
| --------------- | ---- | ---------------------------------- |
| Harshit Singh   |      |                                    |
| Aditi Bhutani   |      |                                    |
| Aditya Bhatt    |      |                                    |
| Krishna Solanki |      |                                    |
