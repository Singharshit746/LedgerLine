# Implementation plan

1. Preserve the React/Vite workspace, branding, reviewer flow and comparison strategies. Make scoring one-to-one and recalculate the six demonstration rows.
2. Validate raw JSON before repair. Check transcript quotes deterministically and apply conservative v2 owner and deadline checks, including fallback.
3. Use Node's test runner and reuse the pipeline and scorer for separate fixture and live benchmark modes.
4. Document the implementation, results and human submission work. Run installation, lint, build, tests and the fixture benchmark before publishing the branch.

Inspection found reusable gold matches, permissive owner and deadline scoring, double counting in the hallucination rate, validation after defaults, no deterministic live quote check, sequential prompt substitution and browser-only API timers. The course handout arrived after the initial inspection. Its C12 scope, final report structure and video duration requirements are reflected in the updated submission drafts.
