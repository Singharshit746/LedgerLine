# From meeting notes to action items with evidence

We built Ledgerline for Bennett University's Prompt Engineering Mini-Project C12. A small example captures the problem. If someone says the demo is Friday and another person agrees to write regression tests after a pull request lands, Friday belongs to the demo. Copying it into the regression task creates a commitment nobody made.

Our baseline asks the model for structured JSON in one pass. The second strategy extracts the same structure and asks for a transcript audit. The app then checks whether the evidence quotes actually occur in the notes. Its v2 path also checks supported owner and date patterns. When evidence is weak, an action can retain Unassigned or TBD so a reviewer can resolve it.

We score task recovery independently from owner and deadline accuracy. On three stored meeting examples, both versions recovered all of the annotated tasks. The v2 examples had fewer unsupported claims under our rubric. These are precomputed demonstrations. The repository includes a separate live benchmark runner so we can test the comparison with recorded model outputs.

The most important part of the workflow happens after generation. A reviewer can inspect a quote, edit the action and sign off before exporting it.

Built by Harshit Singh, Aditi Bhutani, Aditya Bhatt and Krishna Solanki.

Before publishing, replace this editorial note with team-approved repository and demo links and check the course instructions.
