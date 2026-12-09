import { useState } from 'react'
import {
  OUTPUT_SCHEMA,
  V0_SYSTEM,
  V0_USER_TEMPLATE,
  V1_SYSTEM,
  V1_USER_TEMPLATE,
  V2_STEP1_SYSTEM,
  V2_STEP1_USER_TEMPLATE,
  V2_STEP2_SYSTEM,
  V2_STEP2_USER_TEMPLATE,
  V3_SYSTEM,
  V3_USER_TEMPLATE,
} from '../data/prompts.ts'
import { copyText } from '../lib/export.ts'
import { IconCopy } from './Icons.tsx'

type PromptKey = 'v0' | 'v1' | 'v2s1' | 'v2s2' | 'v3'

const prompts: { id: PromptKey; label: string; system: string; user: string }[] = [
  { id: 'v0', label: 'v0 Draft', system: V0_SYSTEM, user: V0_USER_TEMPLATE },
  { id: 'v1', label: 'v1 Baseline (single pass)', system: V1_SYSTEM, user: V1_USER_TEMPLATE },
  {
    id: 'v2s1',
    label: 'v2 Step 1 · Structured extraction',
    system: V2_STEP1_SYSTEM,
    user: V2_STEP1_USER_TEMPLATE,
  },
  {
    id: 'v2s2',
    label: 'v2 Step 2 · Grounding audit',
    system: V2_STEP2_SYSTEM,
    user: V2_STEP2_USER_TEMPLATE,
  },
  {
    id: 'v3',
    label: 'v3 Refinement',
    system: V3_SYSTEM,
    user: V3_USER_TEMPLATE,
  },
]

export function PromptArchitecture() {
  const [open, setOpen] = useState<PromptKey>('v1')
  const [copied, setCopied] = useState('')
  const current = prompts.find((item) => item.id === open) ?? prompts[0]

  async function copy(label: string, value: string) {
    try {
      await copyText(value)
      setCopied(label)
    } catch {
      setCopied('')
    }
  }

  return (
    <section className="section" id="architecture" aria-labelledby="arch-title">
      <div className="wrap">
        <p className="kicker">Prompt architecture and iteration</p>
        <h2 id="arch-title">From a guessing secretary to a checked pipeline.</h2>
        <p className="section-copy">
          v0 had no schema and asked the model to invent owners and dates. v1 kept a JSON schema but
          still preferred completeness, so it hallucinated deadlines, filled vague owners, and
          treated tentative ideas as confirmed decisions. v2 chains structured extraction with a
          transcript grounding audit. v3 refines grounded JSON for multi-owner tasks and conditional
          commitments. The workspace runs v1 and v2. v0 and v3 are the iteration record for viva and
          the report.
        </p>
      </div>

      <div className="wrap" style={{ marginTop: 48 }}>
        <div className="split">
          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: 20, letterSpacing: '-0.02em' }}>
              What failed in v0 and v1
            </h3>
            <ul className="fail-list">
              <li>
                <strong>Hallucinated deadlines</strong>
                <span className="muted">
                  The grant report’s “next Wednesday” becomes Ben’s catering date. The Friday demo
                  becomes Priya’s recording deadline. Nearby dates leak onto other tasks.
                </span>
              </li>
              <li>
                <strong>Vague or invented owners</strong>
                <span className="muted">
                  “Someone from publicity,” “Marketing,” and an absent Maya are treated as
                  assignees. v1 prefers a name over Unassigned.
                </span>
              </li>
              <li>
                <strong>Tentative ideas listed as decisions</strong>
                <span className="muted">
                  Percy, a design-system spike, a Grafana Cloud migration, and a dean invite enter
                  the task list even when the chair parked or rejected them.
                </span>
              </li>
            </ul>
          </div>
          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: 20, letterSpacing: '-0.02em' }}>
              What v2 and v3 change
            </h3>
            <ul className="fail-list">
              <li>
                <strong>v2 Step 1 uses a strict schema</strong>
                <span className="muted">
                  Owners require acceptance or a chair assignment. Deadlines require a spoken date
                  for that same task, resolved with the meeting-date calendar. Conditionals go to
                  ambiguous_items.
                </span>
              </li>
              <li>
                <strong>v2 Step 2 is a hallucination audit</strong>
                <span className="muted">
                  Each item must cite a verbatim quote. Unsupported dates become TBD. Unsupported
                  owners become Unassigned or move to Flagged Ambiguities.
                </span>
              </li>
              <li>
                <strong>v3 proposes edge-case refinements</strong>
                <span className="muted">
                  The experimental template proposes splitting joint work per accepted owner. Backup
                  offers (“I can if Linh is busy”) stay flagged. If/unless commitments cannot keep a
                  firm calendar deadline.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="wrap-wide" style={{ marginTop: 56 }}>
        <p className="field-label">Exact instructions sent to the model</p>
        <div
          className="sample-row"
          role="tablist"
          aria-label="Prompt templates"
          style={{ marginBottom: 12 }}
        >
          {prompts.map((item) => (
            <button
              key={item.id}
              type="button"
              className="chip"
              role="tab"
              aria-selected={open === item.id}
              onClick={() => setOpen(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {current ? (
          <div className="split">
            <PromptPane
              title="System"
              value={current.system}
              copied={copied === `${current.id}-system`}
              onCopy={() => void copy(`${current.id}-system`, current.system)}
            />
            <PromptPane
              title="User template"
              value={current.user}
              copied={copied === `${current.id}-user`}
              onCopy={() => void copy(`${current.id}-user`, current.user)}
            />
          </div>
        ) : null}
        <p className="tiny muted" style={{ marginTop: 16 }}>
          Placeholders {'{{meeting_date}}'}, {'{{calendar}}'}, {'{{participants}}'},{' '}
          {'{{transcript}}'} and {'{{extraction_json}}'} are filled at run time. JSON schema used by
          v1, v2, and v3:
        </p>
        <PromptPane
          title="JSON schema"
          value={OUTPUT_SCHEMA}
          copied={copied === 'schema'}
          onCopy={() => void copy('schema', OUTPUT_SCHEMA)}
        />
      </div>
    </section>
  )
}

function PromptPane({
  title,
  value,
  copied,
  onCopy,
}: {
  title: string
  value: string
  copied: boolean
  onCopy: () => void
}) {
  return (
    <div>
      <div
        className="btn-row"
        style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}
      >
        <p className="field-label" style={{ margin: 0 }}>
          {title}
        </p>
        <button className="btn btn-quiet icon-btn" type="button" onClick={onCopy}>
          <IconCopy />
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="prompt-pane mono">{value}</pre>
    </div>
  )
}
