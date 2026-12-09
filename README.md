# Ledgerline

Ledgerline turns meeting notes into a reviewable ledger of actions, decisions, questions, blockers, and ambiguities. Select a claim to inspect its source quotation and the support for each field. Keep unclear commitments visible and record human edits separately from the model output.

## Run locally

Use Node.js 24 LTS or newer.

```bash
npm ci
npm run dev
```

Open the Vite address printed in the terminal. Confirm the age gate, then choose **Workspace → Analyze meeting** for the built-in demo. Demo mode uses the original v1/v2 fixtures and requires the original transcript, participant list, and date. Import plain text or Markdown for custom notes.

For live analysis, choose a supported provider and model in **Settings**, enter its API key, switch the workspace to **Live model**, and consent to that run. The key remains in memory. Ledgerline never selects a different provider on its own. An input over 50,000 characters is rejected in full so its context cannot be silently lost.

## Workspace

- View the source, ledger, and evidence inspector together on desktop. Switch panels on smaller screens.
- Edit and approve items, reject unsupported claims, or mark tasks complete independently of verification. Bulk approval is limited to supported confirmed claims without unsaved corrections.
- Save locally to keep transcripts, stage results, and review history. Reopen or duplicate a meeting, archive it, and inspect its earlier runs. Use **Settings → Local storage** to remove the browser library.
- Filter the current ledger export by item type, owner, or approval. Use Markdown, JSON, CSV, print, or ICS. Calendar exports create all-day reminders for approved confirmed actions with valid dates. Select saved meetings in the library to export their latest ledgers together as JSON.
- Compare strategies in **Experiment Lab**. Stored comparisons replay v1/v2 fixtures. A live comparison can run v0 through v3, display raw provider text and rendered prompts, and apply a separate experimental instruction without replacing the original versions.

## Pipeline

- **v0** is the original unconstrained text baseline, available from the lab.
- **v1** uses one structured extraction call, then verifies that returned quote text appears in the transcript.
- **v2** adds a model audit and conservative local owner and deadline checks.
- **v3** segments the source with stable offsets, extracts structured claims, audits fields independently, reconciles repeated or conflicting claims, and validates the final projection. An incomplete audit preserves candidate claims with explicit uncertainty. Source spans and exact quotation are checked locally. Semantic verdicts come from the model and require review.

The workspace is client-side. A live request sends the input and current prompt to the selected provider. Saved data stays in the browser profile and can be read by anyone with access to that profile. Experimental raw responses remain in the lab for the current view unless explicitly exported. Consider your organization's data-handling rules before sending real notes.

## Verify and benchmark

### Security and deployment

Publish only the generated `dist/` directory over HTTPS. The build embeds a Content Security Policy and generates `dist/_headers` for compatible hosts. On other hosts, apply the same HTTP headers in the hosting configuration and verify the deployed responses. The policy permits HTTPS requests to the provider selected by the user, including custom providers. The Vite development server is for local use.

API keys stay in browser memory for the current page. Provider requests omit ambient cookies and referrers. A tab can make up to 24 provider requests per minute, including retries. Browser profiles are the storage boundary for saved meetings. Use separate browser profiles on shared devices.

```bash
npm run lint
npm test
npm run build
npm run benchmark
npx playwright install chromium
npm run test:e2e
```

The fixture benchmark recalculates six stored cases. See the [evaluation log](EVALUATION_LOG.md) for the synthetic dataset, metrics, live request allowance, and ablation commands. Live provider performance has not been measured for this release.

## Contributors

Ledgerline originated as Bennett University Problem C12. The [contribution record](CONTRIBUTIONS.md) preserves Harshit Singh's prompt architecture, Aditi Bhutani's grounding chain, Aditya Bhatt's evaluation and sign-off work, and Krishna Solanki's workspace and provider integration.
