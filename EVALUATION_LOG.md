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
npm run benchmark -- --live --provider openai --model MODEL_ID --repeats 3 --max-requests 27
```

The default `benchmark-runs/` directory is Git-ignored. Retain the manifest, per-case response records, and summary. They capture model identifiers, configuration, timestamps, raw stage text, trace, and scores. Document partial and failed runs, distinguish raw from repaired schema validity, and keep live scores separate from fixture results.

## Ledgerline 2.0 research dataset

The original three meetings remain the fixture regression set. The synthetic research dataset adds 22 hand-labeled cases with stable gold identifiers, exact supporting quotes, and a development or held-out designation. The eight development cases and fourteen held-out cases are separate from the original fixtures. Coverage includes incident response, vendor negotiation, client meetings, and other domains. The held-out label describes separation in the runner. These cases are publicly visible and should be treated as a reproducible benchmark rather than a blind experiment.

The synthetic scorer matches claims one-to-one within their kind. It accepts an exact normalized label or at least two meaningful shared terms covering half the larger term set plus overlapping evidence. The matching table records which rule was used. Review remaining paraphrase and polarity errors manually.

- Decision and action precision divide matched items by extracted items of that kind. Recall divides matched items by gold items. F1 is their harmonic mean.
- Owner and deadline accuracy divide exact field matches by extracted actions. Owner order is ignored. An unset expected deadline must stay unset. The deadline score uses the first date for ranges.
- Quote validity is the share of extracted claims with a matching source span. Evidence support accuracy measures overlap with the gold quote, as a check on evidence attribution.
- Unsupported claim rate counts unmatched extractions and unsupported verdicts, including unexpected contradictions. An omitted gold item reduces recall. Duplicate rate counts merged duplicate candidates divided by raw candidates when captured.
- Conditional and contradiction scores use the corresponding gold subset as the denominator. An empty denominator returns zero. Unavailable raw-schema, latency, and token measurements are null.
- Aggregate means and population standard deviations use completed runs only. Partial and failed runs remain in the per-case output and are counted separately.

For a held-out comparison, select a provider and model you are authorized to use and set a hard request ceiling before running:

```bash
npm run benchmark -- --live --dataset held-out --versions v1,v3 --model MODEL_ID --max-requests 42
```

Use `--ablations` with a sufficient request ceiling to compare the v1 baseline, v2 prompt-only (only raw valid structured responses count), v2 validation/repair, v2 model audit without local field checks, v2 deterministic checks without model audit, and full v3. Use `--concurrency`, `--timeout-ms`, and `--retries` to bound execution. The worst-case request calculation includes each configured retry. Control-C cancels active requests and the runner preserves finished case artifacts. Live output includes JSON, CSV, dataset and prompt hashes, a Git revision, per-case responses, and aggregate summaries. v0 text outputs remain observable and are excluded from structured scoring.
