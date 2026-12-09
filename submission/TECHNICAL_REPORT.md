# Technical report

## Project and problem

Ledgerline is a Bennett University Prompt Engineering Mini-Project for C12, Meeting Notes to Action Items. It converts English meeting transcripts into decisions, action items and ambiguities. Each action has a task, owner or Unassigned, deadline or TBD, and a supporting quote. The review screen supports corrections, sign-off and Markdown or JSON export. See the [contribution record](../CONTRIBUTIONS.md) for the team's roles.

## Implementation

v1 favors completeness in one model request. v2 performs structured extraction followed by a second request that audits the extraction using the original transcript. v0 is the exploratory draft and v3 is an experimental refinement template. Both are available in the prompt architecture section.

The application validates nested records and calendar dates before applying conservative schema repairs. Malformed extraction fails visibly. A failed v2 audit returns the repaired first-stage result with a trace error and local evidence checks. Deterministic checks require contiguous quote text after whitespace normalization. v2 also downgrades unsupported named owners and firm dates. These checks recognize a limited set of English speaker and date patterns. They can miss valid cross-turn evidence and cannot establish arbitrary semantic entailment.

## Results

The six stored outputs cover sprint planning, a club event and vendor review, each with v1 and v2. On these fixtures, both versions recovered all annotated tasks. v1 owner accuracy ranged from 37.5% to 62.5%, deadline grounding from 30% to 37.5%, and hallucination rate from 54.5% to 60%. Each stored v2 output achieved 100% on the four matching metrics with 0% hallucination rate under this rubric. Sprint v1 failed schema validation. See the [evaluation log](../EVALUATION_LOG.md) for per-case results and limitations.

## Reproducibility and privacy

The fixture runner can execute without credentials. Live mode records each provider response and trace under a separate run directory, with model identity and request settings. Live experimental evidence is pending. The browser sends transcripts to the selected provider only in live mode. Team members should use the built-in synthetic transcripts for experimental runs and inspect and sign off before sharing action items.
