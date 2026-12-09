# Experiment methodology

## Research question

Across the same three annotated meetings, how do single-pass extraction and extraction plus audit differ in task recovery, field accuracy, formatting and unsupported claims?

## Fixture baseline

Run `npm run benchmark` from the repository root. To retain the calculated scores, use `npm run benchmark -- --out fixture-summary.json`. The result is labeled `fixture`. The inputs and gold labels are committed, and the scored outputs are the stored demonstrations. The [evaluation log](../EVALUATION_LOG.md) defines the formulas and shows the recalculated results.

## Live experiment protocol

1. Use Node 24 LTS or newer and a clean, committed revision. Run `npm ci` and `npm test`.
2. Set `LEDGERLINE_API_KEY` in the current environment using your team's secret handling process. The runner also accepts `OPENAI_API_KEY` for OpenAI and `GEMINI_API_KEY` for Gemini. Set `LEDGERLINE_BASE_URL` for a custom HTTPS provider.
3. Select one authorized model available to your account. Run the same model for both versions over all three samples. For example, substitute your real model ID in `npm run benchmark -- --live --provider openai --model MODEL_ID --repeats 3`. One repetition makes nine model requests when all stages succeed.
4. Keep the run manifest and per-case artifacts with the report. They record source, timestamps, revision, dirty flag, input fixtures, requested and provider-reported models when available, fixed temperature 0.2, format, timeout, stage text, trace, results and scores. Raw model text is saved with any literal credential occurrences redacted. Default live artifacts are Git-ignored.
5. Report case results, completed run counts and failures. Present raw schema validity per stage separately from final output schema. Report partial v2 fallbacks and failed requests explicitly. Compare the paired cases and report the sample size and spread across repeats. Avoid pooling fixture scores into live averages.

Provider sampling and backend model revisions can vary across runs. The rubric uses curated lexical anchors and the hand-annotated sample scope. A human should review unfamiliar paraphrases and evidence claims. No live provider experiment was performed for this submission draft.
