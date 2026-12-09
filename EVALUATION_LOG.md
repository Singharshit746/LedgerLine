# Ledgerline evaluation and failure analysis

## Scoring rubric

- **Decision precision** measures one-to-one matches to gold decisions divided by extracted confirmed decisions. Curated token rules include polarity cues for negative decisions.
- **Action-item recall** measures one-to-one, task-text-only matches divided by gold actions. An incorrect owner or deadline leaves task recall intact.
- **Owner accuracy** counts matched actions with a confirmed full name or exact `Unassigned` with unassigned status, divided by all extracted actions. Full names are compared case-insensitively after trimming.
- **Deadline grounding** counts matched actions with the exact gold date and explicit or relative resolution, or exact `TBD` with unstated resolution, divided by all extracted actions.
- **Schema validity** applies the nested runtime schema to the scored object. For live cases, inspect raw stage validity separately from repaired and final validity.
- **Hallucination rate** divides unsupported distinct claims by all distinct confirmed decisions and action claims. An action can fail for added work, an unsupported named owner, unsupported dated deadline, or fabricated quote. A confirmed decision can fail for an unmatched claim or fabricated quote. Each distinct claim counts once even with multiple faults. Missing data represented by `Unassigned` or `TBD` loses field accuracy where gold requires a value. Empty denominators return zero.

The rules use curated anchors for these three transcripts. A new live paraphrase may need manual adjudication. A verbatim match establishes quote presence, and the sample-specific gold scope provides the expected interpretation.

## Six-case fixture benchmark

Reproduce with `npm run benchmark`. These are stored demonstration objects scored as-is. Values below are rounded to one decimal place where needed.

| Case      | Decision precision | Task recall | Owner accuracy | Deadline grounding | Schema  | Hallucination rate |
| --------- | -----------------: | ----------: | -------------: | -----------------: | ------- | -----------------: |
| Sprint v1 |                60% |        100% |            60% |                30% | Invalid |                60% |
| Sprint v2 |               100% |        100% |           100% |               100% | Valid   |                 0% |
| Club v1   |              66.7% |        100% |          62.5% |              37.5% | Valid   |              54.5% |
| Club v2   |               100% |        100% |           100% |               100% | Valid   |                 0% |
| Vendor v1 |                50% |        100% |          37.5% |              37.5% | Valid   |                60% |
| Vendor v2 |               100% |        100% |           100% |               100% | Valid   |                 0% |

- **Sprint.** v1 leaked Friday to dependent tasks including QA. It also paired a calendar date with `unstated` on the design spike, which fails the stricter schema. v2 retains QA with TBD and excludes the rejected invoice rewrite.
- **Club.** v1 assigned a poster to absent publicity, confirmed a tentative invitation and attached a grant deadline to catering. v2 retains the approved request to contact Maya and leaves the catering date TBD.
- **Vendor.** v1 promoted a pilot into a purchase decision and added optional or rejected work. v2 retains tasks for the pilot, form and rubric.

## Edge cases and live experiments

Automated tests exercise relative dates with and without metadata, contested and accepted owners, conditional commitments, fabricated evidence, malformed JSON and literal prompt injection text. Preset contents and live pipeline behavior are covered separately. Live-model results are pending.

For a live experiment, use a clean commit, run the tests, and supply an authorized key locally through the `LEDGERLINE_API_KEY` environment variable. One repetition makes nine model requests across the three samples when all stages succeed. Use the same model for both strategies.

```bash
npm run benchmark -- --live --provider openai --model MODEL_ID --repeats 3
```

The default `benchmark-runs/` directory is Git-ignored. Retain the manifest, per-case response records, and summary. They capture model identifiers, configuration, timestamps, raw stage text, trace, and scores. Document partial and failed runs, distinguish raw from repaired schema validity, and keep live scores separate from fixture results.
