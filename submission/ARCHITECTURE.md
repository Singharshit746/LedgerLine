# Architecture

Ledgerline is a React and TypeScript single-page application built with Vite. Workspace state includes meeting metadata, prompt version, API settings, trace, results and reviewer edits. The benchmark CLI imports the same TypeScript pipeline and evaluator.

| Layer               | Implementation                                    | Responsibility                                                 |
| ------------------- | ------------------------------------------------- | -------------------------------------------------------------- |
| Workspace           | `src/components/Workspace.tsx`                    | Input, fixture loading, progress, result review and export     |
| Routing             | `src/lib/pipeline.ts`                             | Offline fixture lookup or v1/v2 provider orchestration         |
| Prompt construction | `src/data/prompts.ts`, `src/lib/dates.ts`         | Fill the template once and supply calendar hints               |
| Provider adapter    | `src/lib/api.ts`                                  | HTTPS fetch, timeout and provider-specific JSON mode           |
| Schema              | `src/lib/json.ts`                                 | Parse, record raw validity and repair recoverable shape errors |
| Local evidence      | `src/lib/evidence.ts`                             | Verify quotes and check v2 owner and deadline support          |
| Review              | `src/lib/grounding.ts`, `src/lib/export.ts`       | Before/after diff and reviewer-facing Markdown/JSON exports    |
| Evaluation          | `src/data/evaluation.ts`, `scripts/benchmark.mjs` | One-to-one gold scoring and reproducible runs                  |

## Data flow

```mermaid
flowchart LR
    A[Transcript and meeting context] --> B{Known fixture and no key?}
    B -->|Yes| C[Load stored demonstration]
    B -->|No| D[Extract and validate JSON]
    D -->|v2| E[Audit against transcript]
    D -->|v1| F[Verify quote evidence]
    E --> F
    C --> G[Review, sign off, and export]
    F --> G
```

1. A known transcript or preset without a key returns the stored result. The interface labels it as precomputed.
2. Live v1 calls extraction once. Live v2 sends structured extraction and the transcript to a second audit request.
3. Each model response is checked before repair. Each displayed result goes through local evidence checks. A failed v2 audit leaves a trace error and invokes v2 field checks on the first-stage fallback.
4. The workspace displays the trace, action items, decisions and ambiguities. Sign-off and export are explicit reviewer actions.

The v3 template proposes splitting accepted joint work and treating backup or conditional commitments separately. The executed pipeline has two selectable strategies.
