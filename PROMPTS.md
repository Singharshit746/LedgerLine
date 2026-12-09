# Ledgerline — Prompt Library & Iteration Log

**Project:** Ledgerline (Prompt Engineering Mini-Project — Problem ID: C12)  
**Team:** Harshit Singh (S24CSEU0731), Aditi Bhutani (S24CSEU2422), Aditya Bhatt (S24CSEU1045), Krishna Solanki (S24CSEU0044)

---

## 1. Output Schema (`OUTPUT_SCHEMA`)

v1, v2 Step 1 and v2 Step 2 use the following JSON contract. V3 projects audited claims into the same envelope for compatibility.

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
```

## Prompt iteration and runtime

- **v0** runs the original unconstrained text prompt in Experiment Lab. Structured metrics do not apply to its raw response.
- **v1** is the single-pass baseline. Its prompt permits inference for comparison.
- **v2** makes two calls. The second call audits the first extraction against the original transcript. The live pipeline checks exact quote spans after whitespace normalization and applies conservative owner/date checks, including when the model audit fails.
- **v3** segments transcript turns, extracts candidates with source identifiers, audits five claim fields, reconciles conflicts, and validates the final ledger. The lab also retains the original historical v3 template.

The templates are kept in [the prompt library](src/data/prompts.ts). Transcript text and interpolated context are untrusted data. The trace records validity before schema repair and after repair for each received stage. The final object also receives a schema verdict.

## V3 wire contract

Extraction returns a claims array. Each candidate has an ID, type, commitment state, owners, the literal date expression, condition, dependencies and a list of segment/quote references. A separate audit returns exactly one correction per candidate plus verdicts and source references for the claim, owner, deadline, commitment and condition. See the executable prompt constants and schema examples in [pipeline.ts](src/lib/pipeline.ts).

Local verification matches quotations against source spans, checks owner attribution, and resolves dates. If extraction cannot be parsed, the run fails. If the audit fails, the ledger exposes uncertain or unsupported candidates and marks the run partial. Experiment Lab displays observable prompts, responses and stages. Experimental instructions augment the original prompts for the current comparison and leave the preserved defaults in place.
