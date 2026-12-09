# Ledgerline

Bennett University Prompt Engineering Mini-Project. Ledgerline turns a meeting transcript into verified decisions and action items, then shows how prompt iteration (v0 → v1 → v2 → v3) changes reliability.

## Overview

Paste raw meeting notes, an optional participant list, and a meeting date. Ledgerline extracts confirmed decisions, structured action items (task, owner, deadline or TBD, verbatim quote), and flagged ambiguities. The workspace compares **v1 Baseline** (single-pass extraction) with **v2 Chained + grounding** (structured extraction, then a transcript hallucination audit). Three built-in samples run offline as **Sample Dataset Output (Pre-computed)**. Custom transcripts can call Gemini or an OpenAI-compatible model with a user-supplied key.

## Prompt Architecture (v0 to v3)

| Version           | Role                      | What it does                                                                                                                       | Observed failure                                                    |
| ----------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **v0 Draft**      | Unconstrained single pass | Guess owners and dates so the list feels complete. No strict schema.                                                               | Invents work from brainstorms.                                      |
| **v1 Baseline**   | Single-pass extraction    | JSON schema, calendar hints, still told to infer missing fields.                                                                   | Hallucinated deadlines, vague owners, tentative ideas as decisions. |
| **v2 Step 1**     | Structured extraction     | Strict schema, date-resolution rules, no inference.                                                                                | Needs a second pass to catch leftover quotes and borrowed dates.    |
| **v2 Step 2**     | Grounding audit           | Cross-checks every item against a verbatim quote. Unsupported dates → TBD; unsupported owners → Unassigned or Flagged Ambiguities. | The stored v2 samples illustrate corrections to v1.                 |
| **v3 Refinement** | Experimental template     | Multi-owner splits; backup offers are not co-owners; if/unless commitments cannot keep a firm deadline.                            | Inspectable for viva; workspace runs v1 and v2.                     |

Exact system and user templates are on the Architecture page and in `src/data/prompts.ts`. Team names go in **[CONTRIBUTIONS.md](./CONTRIBUTIONS.md)**.

The workspace also loads four edge-case presets (relative dates with and without a meeting date, dual owners, tentative phrasing), shows a Step 1 / Step 2 trace, lets a reviewer edit and sign off action items, and prints grounding before/after diffs.

## How to start

You need Node.js 24 LTS or newer (it includes npm).

```bash
npm ci
npm run dev
```

1. Open `http://localhost:5173/`.
2. Confirm you are 13 or older.
3. In Workspace, load **Software sprint sync**.
4. Click **Generate**. Built-in samples need no API key.

Optional production preview:

```bash
npm run build
npm run preview
```

Open `http://localhost:4173/`. Do not paste a live key unless you intend to send a custom transcript to a provider.

## Evaluation summary

Run the fixture benchmark and regression suite from the repository root:

```bash
npm test
npm run benchmark
npm run lint
npm run build
```

The six-case evaluation scores three stored meetings across two strategies. Both fixture strategies recover all gold tasks. The owner, deadline and hallucination metrics capture errors that task recall alone misses. In the live pipeline the trace shows raw and repaired schema validity, and deterministic quote checks run before display. See the [evaluation log](EVALUATION_LOG.md) and the [experiment methodology](submission/EXPERIMENT_METHODOLOGY.md) for the exact rubric, results and live runner instructions.

See the [submission checklist](submission/SUBMISSION_CHECKLIST.md) for the report package and remaining team actions.

## Limitations

- Implicit commitments without a named owner are dropped or flagged.
- Quality depends on speaker labels in the transcript.
- Do not paste confidential or personal data. Live mode sends text to a model provider.
- Human signoff is required before anyone is assigned a task.
- English-only prompts. Relative dates need the meeting-date field.

## Team contribution

| Name            | Enrolment / ID | Contribution                                              |
| --------------- | -------------- | --------------------------------------------------------- |
| Harshit Singh   | S24CSEU0731    | Prompt architecture: v0, v1, JSON schema, sample meetings |
| Aditi Bhutani   | S24CSEU2422    | Grounding chain: v2 Step 1, v2 Step 2, v3, edge presets   |
| Aditya Bhatt    | S24CSEU1045    | Evaluation: gold labels, rubric, sign-off, six-case table |
| Krishna Solanki | S24CSEU0044    | Workspace, live API, privacy, how to start                |

Viva cards are in **[CONTRIBUTIONS.md](./CONTRIBUTIONS.md)**.
