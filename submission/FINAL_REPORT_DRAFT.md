# Ledgerline

**Bennett University · Prompt Engineering Mini-Project · C12**

| Team member     | Enrollment  |
| --------------- | ----------- |
| Harshit Singh   | S24CSEU0731 |
| Aditi Bhutani   | S24CSEU2422 |
| Aditya Bhatt    | S24CSEU1045 |
| Krishna Solanki | S24CSEU0044 |

## Abstract

Ledgerline extracts decisions and actionable commitments from English meeting transcripts. It compares a single-pass prompt with a two-stage extraction and audit, verifies quote text deterministically, and presents results for human sign-off. Six precomputed cases demonstrate changes in owner accuracy and deadline grounding. A separate runner supports live model experiments when credentials are available.

## Problem and objectives

Meeting notes contain proposals, decisions, tentative offers and deadlines that may apply to unrelated tasks. The project asks whether prompt structure and evidence checks can preserve useful commitments while reducing unsupported claims.

## Method and design

v0 was an exploratory prompt. v1 adds a structured output contract and intentionally permits inference for comparison. v2 extracts conservatively, audits against the source transcript and applies local evidence checks. v3 is an inspectable refinement proposal. The application records validity before schema repair, reviewed output validity and the trace of each executed stage.

## Results and discussion

The three annotated meetings contain 14 gold actions. Both sets of precomputed v1 and v2 responses recovered all 14 under the corrected task-only recall metric. All three v2 fixtures scored full owner/deadline accuracy and zero unsupported claims under the rubric. The small fixture set illustrates the failure modes and supports regression testing. Live quality, variability and model cost remain open measurements. See the [technical report](TECHNICAL_REPORT.md), [testing report](TESTING_REPORT.md) and [evaluation log](../EVALUATION_LOG.md).

## Limitations and responsible use

A verbatim quote may still be interpreted incorrectly. Ambiguous labeling, conditional speech and complex date references need human review. The prototype targets English transcripts. Live mode sends data to the selected provider and should use approved inputs.

## Contributions and submission evidence

Use the original [contribution record](../CONTRIBUTIONS.md). Confirm the final format against the course assignment. Add actual faculty feedback and the team's response, live experiment references if required, final publication URLs and the submission confirmation when available. Use the [checklist](SUBMISSION_CHECKLIST.md) to track outstanding evidence.
