# Ledgerline — Prompt Library & Iteration Log

**Project:** Ledgerline (Prompt Engineering Mini-Project — Problem ID: C12)  
**Team:** Harshit Singh (S24CSEU0731), Aditi Bhutani (S24CSEU2422), Aditya Bhatt (S24CSEU1045), Krishna Solanki (S24CSEU0044)

---

## 1. Output Schema (`OUTPUT_SCHEMA`)

All structured prompt versions (`v1`, `v2 Step 1`, `v2 Step 2`, and `v3`) target the following JSON contract:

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
      "deadline_resolution": "explicit | relative | unstated",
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