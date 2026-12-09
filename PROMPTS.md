# Ledgerline — Prompt Library & Iteration Log

**Project:** Ledgerline (Prompt Engineering Mini-Project — Problem ID: C12)  
**Team:** Harshit Singh (S24CSEU0731), Aditi Bhutani (S24CSEU2422), Aditya Bhatt (S24CSEU1045), Krishna Solanki (S24CSEU0044)

---

## 1. Output Schema (`OUTPUT_SCHEMA`)

All structured templates (`v1`, `v2 Step 1`, `v2 Step 2`, and `v3`) target the following JSON contract:

```json
{
  "decisions": [
    {
      "statement": "string",
      "status": "confirmed | tentative",
      "quote": "verbatim span copied from the transcript"
    }
  ],
  "action_items": [
    {
      "task": "string",
      "owner": "named person or Unassigned",
      "deadline": "YYYY-MM-DD or TBD",
      "deadline_resolution": "explicit | relative | unstated | inferred (v1 only)",
      "quote": "verbatim span copied from the transcript",
      "assignment_status": "confirmed | unassigned | inferred"
    }
  ],
  "ambiguous_items": [
    {
      "description": "string",
      "quote": "verbatim span copied from the transcript",
      "reason": "why this is not a clean task or decision"
    }
  ],
  "grounding_audit": {
    "applied": true,
    "findings": [
      {
        "target": "decision or action item being checked",
        "issue": "what failed the transcript check",
        "action": "kept | corrected | removed | flagged"
      }
    ],
    "notes": ["short auditor comments"]
  }
}
## Prompt iteration and runtime

- **v0** is the historical unconstrained draft.
- **v1** is the single-pass baseline. Its prompt permits inference for comparison.
- **v2** makes two calls. The second call audits the first extraction against the original transcript. The live pipeline checks exact quote spans after whitespace normalization and applies conservative owner/date checks, including when the model audit fails.
- **v3** is an experimental refinement template for multi-owner tasks and conditional commitments. The application and benchmark execute v1 and v2.

The templates are kept in [the prompt library](src/data/prompts.ts). Transcript text and interpolated context are untrusted data. The trace records validity before schema repair and after repair for each received stage. The final object also receives a schema verdict.
```
