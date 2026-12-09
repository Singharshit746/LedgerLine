# Testing report

## Automated coverage

Tests use Node's built-in runner without additional package dependencies. Run `npm test` with Node 24 LTS or newer.

| Area             | Assertions                                                                                                                                    |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Dates            | Dated and undated relative phrases, invalid date metadata, next-Friday convention, explicit dates, borrowed dates and conditional commitments |
| Ownership        | Missing or ambiguous ownership, two separate accepted owners, merged names and backup offers                                                  |
| Quotes           | Whitespace-only normalization, case sensitivity and removal of unsupported evidence                                                           |
| JSON             | Malformed or unrelated payloads, required fields, invalid dates, unknown enum values and fenced repair                                        |
| Prompt injection | Literal placeholder substitution and directive-style evidence rejection                                                                       |
| Scoring          | Exact Unassigned and TBD, task recall independence and one-to-one matching                                                                    |
| Pipeline         | Three samples, four edge presets and mocked v1, successful v2, failed audit fallback, and provider endpoint isolation                         |

## Verification

Verified with Node 24.22.1 on Windows. The locked install added 46 packages from the npm cache. Lint and production build passed. All 18 tests passed, including a CLI integration test that records a six-case run with mocked provider responses. The fixture benchmark recalculated all six cases. See the [evaluation log](../EVALUATION_LOG.md) for the resulting scores.

## Manual acceptance

Load a sample and generate v1 and v2. Confirm the precomputed source label, view the audit, edit an owner, sign off and inspect both exports. Load Relative dates and Missing date and compare the deadline fields. Verify the contested ownership and tentative launch presets. The automated suite exercises the underlying pipeline and fixtures. Browser interaction and recorded acceptance are team review steps.

Live provider behavior requires the experiment credentials and is outside the automated test assertions.
