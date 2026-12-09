# Ledgerline

**Bennett University · B.Tech, Semester 5 · Prompt Engineering Mini-Project · C12**

| Team member     | Enrollment  |
| --------------- | ----------- |
| Harshit Singh   | S24CSEU0731 |
| Aditi Bhutani   | S24CSEU2422 |
| Aditya Bhatt    | S24CSEU1045 |
| Krishna Solanki | S24CSEU0044 |

## Front matter

**Declaration and certificate.** Insert the prescribed forms if required by the LMS and obtain genuine signatures.

**Acknowledgements.** Add verified faculty, stakeholder and tooling acknowledgements after team review.

**Abstract.** Ledgerline extracts decisions and actionable commitments from English meeting transcripts. It compares a single-pass prompt with a two-stage extraction and audit, verifies quote text, and presents results for human sign-off. Six precomputed cases demonstrate differences in owner accuracy, deadline grounding and unsupported claims. A separate runner supports live model experiments when credentials are available.

**Contents.** Chapters 1–9, References, and Appendices. Add page numbers when producing the final paginated report.

## Chapter 1 — Introduction

Teams and student clubs need to hand off meeting actions with enough evidence for assignees to verify them. Ledgerline uses C12 from the prescribed problem pool. It takes English notes, optional participants, and a meeting date, and produces reviewable decisions, tasks, owners, deadlines and ambiguities. The objective is to preserve committed work while avoiding unsupported details.

## Chapter 2 — Problem and domain analysis

The stakeholders are meeting organizers, task owners, and reviewers. The annotated sprint, club and vendor fixtures illustrate mixed proposals, declined work, ambiguous owners and deadlines on adjacent topics. Each confirmed action needs a task and supporting quote. Dates and owners can remain TBD and Unassigned. Speaker labels and a meeting date help interpret shorthand.

## Chapter 3 — Existing solutions and literature

Manual note review gives a reviewer direct access to the original context, with effort that grows with the length of the notes. A single-pass structured summary reduces reading effort, while a separate audit creates an opportunity to check evidence fields before review. The project compares these two prompt workflows using the same three annotated sample inputs. Add verified literature and named comparable tools with citations after the team's source review.

## Chapter 4 — Prompt and solution design

The prompt contract contains decisions, action items, ambiguous items and an audit. v1 receives the transcript and optional context in one model request. v2 restates extraction constraints and sends its first extraction and original transcript to a second audit. The application verifies quote spans after whitespace normalization and applies conservative v2 owner and date checks. See the [prompt library](../PROMPTS.md) and [workflow diagram](ARCHITECTURE.md).

## Chapter 5 — Prompt development and implementation

v0 was an exploratory draft. v1 introduced structured output while retaining a preference for completeness. v2 added no-inference extraction and a transcript auditor. v3 is an experimental template for joint ownership and conditional commitments. The React and TypeScript implementation supports precomputed fixtures and live provider requests. The [experiment methodology](EXPERIMENT_METHODOLOGY.md) specifies model configuration, artifact provenance and a paired live protocol.

## Chapter 6 — Evaluation and testing

The test set comprises three annotated meetings, with v1 and v2 demonstration outputs for each. The rubric measures decision precision, task recall, owner accuracy, deadline grounding, schema validity and hallucination rate. Matching is one-to-one. The [evaluation log](../EVALUATION_LOG.md) records case scores and failures. The [testing report](TESTING_REPORT.md) documents automated and manual coverage. Include genuine live records if the team runs the paired protocol.

## Chapter 7 — Results and discussion

Both precomputed strategies recovered all 14 gold actions. The three v1 fixtures contain unsupported claims and incorrect fields, and their hallucination rates range from 54.5% to 60%. The three stored v2 outputs score 100% on the four matching metrics and 0% hallucination rate under the rubric. The fixture set is small and the lexical rules are sample-specific. Live model quality, reproducibility and cost remain open measurements.

## Chapter 8 — Responsible AI and impact

An exact quote match establishes that the words occur in the transcript. A reviewer still decides whether they support the proposed action. English speaker and date heuristics can underrepresent other meeting styles and languages. Use approved or synthetic transcripts, obtain permission before sharing recording content or notes, and verify tasks before assigning work. Live mode sends selected inputs to the chosen provider, and the API key is kept in memory.

## Chapter 9 — Conclusion and future scope

A structured baseline and a separate audit make missed and invented fields visible in a reviewable workflow. Future work can evaluate more meetings, compare model versions with raw response records, and test the v3 template. Keep automated evidence checks and manual sign-off when expanding supported formats.

## References

- Bennett University, _Prompt Engineering Mini Project Guidelines 2026_, §§7, 11–16 and Appendix A, Problem C12. Course-provided handout.
- Ledgerline repository, [prompt library](../src/data/prompts.ts), [sample inputs](../src/data/samples.ts), [stored outputs](../src/data/demoOutputs.ts), and [rubric and gold annotations](../src/data/evaluation.ts).
- Record the actual model identifiers, tools, external sources and AI-assisted development disclosures applicable to the final submission.

## Appendices

- **A. Prompts and runs.** Include the prompt versions, representative fixtures and any genuine live case artifacts.
- **B. Evaluation evidence.** Include the six-case table, failure analysis and test outcomes.
- **C. Demonstration and contributions.** Use the [contribution record](../CONTRIBUTIONS.md). Attach authentic screenshots, faculty feedback, contribution evidence, publication links and submission confirmation when available. Use the [checklist](SUBMISSION_CHECKLIST.md) to track remaining work.
