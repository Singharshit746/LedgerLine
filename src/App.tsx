import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { AgeGate } from './components/AgeGate.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { Overview } from './components/LedgerPanel.tsx'
import { MeetingLibrary } from './components/MeetingLibrary.tsx'
import { Workspace } from './components/Workspace.tsx'
import { samples } from './data/samples.ts'
import { defaultModel } from './lib/api.ts'
import type { LedgerClaim } from './lib/claims.ts'
import { readAgeStatus } from './lib/compliance.ts'
import {
  applyReview,
  eligibleForBulkReview,
  getClaims,
  LIBRARY_KEY,
  makeSavedRun,
  meetingInput,
  newMeeting,
  readLibrary,
  storeLibrary,
  undoReview,
  type Meeting,
  type MeetingInput,
  type ReviewEdit,
} from './lib/meetings.ts'
import { makeDemoRecord, runPipeline } from './lib/pipeline.ts'
import type { ApiSettings, PipelineTrace, PromptVersion } from './types.ts'

const ExperimentLab = lazy(() => import('./components/ExperimentLab.tsx'))
const Evaluation = lazy(() =>
  import('./components/Evaluation.tsx').then(({ Evaluation }) => ({ default: Evaluation })),
)
const ProductHelp = lazy(() => import('./components/ProductHelp.tsx'))

const destinations = [
  ['overview', 'Overview'],
  ['meetings', 'Meetings'],
  ['workspace', 'Workspace'],
  ['lab', 'Experiment Lab'],
  ['evaluation', 'Evaluation'],
  ['settings', 'Settings'],
] as const
type Page = (typeof destinations)[number][0]
const initialSettings: ApiSettings = {
  provider: 'gemini',
  model: defaultModel('gemini'),
  baseUrl: '',
  apiKey: '',
}

function currentPage(): Page {
  const hash = window.location.hash.slice(1)
  return destinations.find(([id]) => id === hash)?.[0] ?? 'workspace'
}

function sampleWorkspace(): Meeting {
  const sample = samples[0]
  const meeting = newMeeting({
    title: sample.title,
    transcript: sample.transcript,
    meetingDate: sample.meetingDate,
    participants: sample.participants,
    timezone: '',
  })
  const record = makeDemoRecord(sample.id, 'v2', sample.meetingDate, 'sample')
  if (record) meeting.runs = [makeSavedRun(meeting, record)]
  return meeting
}

function loadSavedMeetings(): { meetings: Meeting[]; error: string } {
  try {
    return { meetings: readLibrary(window.localStorage), error: '' }
  } catch {
    return {
      meetings: [],
      error:
        'Local meeting storage could not be read. Clear it in Settings to start a new library.',
    }
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <Product />
    </ErrorBoundary>
  )
}

function Product() {
  const [age, setAge] = useState(readAgeStatus)
  const [page, setPage] = useState(currentPage)
  const [library, setLibrary] = useState(loadSavedMeetings)
  const [meeting, setMeeting] = useState(sampleWorkspace)
  const [selected, setSelected] = useState('')
  const [mode, setMode] = useState<'demo' | 'live'>('demo')
  const [version, setVersion] = useState<PromptVersion>('v2')
  const [consent, setConsent] = useState(false)
  const [settings, setSettings] = useState(initialSettings)
  const [trace, setTrace] = useState<PipelineTrace | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [dirty, setDirty] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const run = meeting.runs.find(({ id }) => id === selected) ?? meeting.runs[0]
  const claims = useMemo(() => (run ? getClaims(run) : []), [run])
  const ageOk = age === 'ok'

  useEffect(() => {
    const update = () => setPage(currentPage())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  useEffect(() => () => controller.current?.abort(), [])

  function navigate(next: Page) {
    setPage(next)
    if (window.location.hash !== '#' + next) window.location.hash = next
  }

  function cancel() {
    controller.current?.abort()
    controller.current = null
    setBusy(false)
    setNotice('Run cancelled.')
  }

  function confirmReplace(): boolean {
    return !dirty || window.confirm('Discard unsaved changes to the current meeting?')
  }

  function openMeeting(next: Meeting) {
    if (!confirmReplace()) return
    cancel()
    setMeeting(next)
    setSelected('')
    setTrace(null)
    setNotice('')
    setError('')
    setConsent(false)
    setDirty(false)
    navigate('workspace')
  }

  function changeInput(patch: Partial<MeetingInput>) {
    if (!Object.keys(patch).length) return
    setMeeting((current) => ({ ...current, ...patch }))
    setConsent(false)
    setDirty(true)
  }

  function saveLibrary(next: Meeting[]) {
    if (library.error) throw new Error(library.error)
    storeLibrary(window.localStorage, next)
    setLibrary({ meetings: next, error: '' })
  }

  function saveMeeting() {
    try {
      const value = {
        ...meeting,
        title: meeting.title.trim() || 'Untitled meeting',
        modifiedAt: new Date().toISOString(),
      }
      saveLibrary([value, ...library.meetings.filter(({ id }) => id !== value.id)])
      setMeeting(value)
      setDirty(false)
      setError('')
      setNotice('Meeting saved on this device.')
    } catch (error) {
      report(error, 'Could not save this meeting. Check available storage or export your results.')
    }
  }

  function report(error: unknown, fallback: string) {
    setError(error instanceof Error ? error.message : fallback)
  }

  function updateRun(next: NonNullable<typeof run>) {
    setMeeting((current) => ({
      ...current,
      runs: current.runs.map((entry) => (entry.id === next.id ? next : entry)),
    }))
    setDirty(true)
    setError('')
  }

  function setReview(claim: LedgerClaim, patch: Partial<ReviewEdit>) {
    if (!run || !ageOk) return
    try {
      updateRun(applyReview(run, claim, patch))
    } catch (error) {
      report(error, 'Could not save review.')
    }
  }

  async function analyze() {
    if (!ageOk || controller.current) return
    const active = new AbortController()
    controller.current = active
    setTrace(null)
    setBusy(true)
    setError('')
    setNotice(
      mode === 'demo'
        ? 'Loading stored output…'
        : 'Sending the notes to ' + settings.provider + '…',
    )
    if (mode === 'live') setConsent(false)
    try {
      const record = await runPipeline({
        ...meetingInput(meeting),
        mode,
        version,
        consent,
        settings,
        signal: active.signal,
        onTrace: (next) => {
          if (controller.current === active) setTrace(next)
        },
        onStatus: (message) => {
          if (controller.current === active) setNotice(message)
        },
      })
      if (controller.current !== active) return
      const saved = makeSavedRun(meeting, record)
      setMeeting((current) => ({ ...current, runs: [saved, ...current.runs] }))
      setSelected(saved.id)
      setDirty(true)
      setNotice('')
    } catch (error) {
      if (controller.current === active) {
        report(error, 'Analysis failed.')
        setNotice('')
      }
    } finally {
      if (controller.current === active) {
        controller.current = null
        setBusy(false)
      }
    }
  }

  function changeMode(next: 'demo' | 'live') {
    setMode(next)
    setConsent(false)
    if (next === 'demo' && version === 'v3') setVersion('v2')
    if (next === 'live' && mode !== 'live') setVersion('v2')
  }

  function loadSample(input: MeetingInput) {
    changeInput(input)
    changeMode('demo')
    setError('')
    setNotice('Sample loaded. Analyze it in offline demo mode.')
  }

  return (
    <div className="product-shell">
      <a
        className="skip-link"
        href="#product-main"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('product-main')?.focus()
        }}
      >
        Skip to content
      </a>
      <aside className="product-rail">
        <button type="button" className="product-brand" onClick={() => navigate('workspace')}>
          <span className="product-mark">
            <i />
            <i />
            <i />
          </span>
          <span>Ledgerline</span>
        </button>
        <nav aria-label="Primary navigation" className="product-navigation">
          {destinations.map(([id, label], index) => (
            <button
              type="button"
              key={id}
              aria-current={page === id ? 'page' : undefined}
              onClick={() => navigate(id)}
            >
              <span aria-hidden="true" className="nav-symbol">
                {['◫', '◧', '▤', '⌘', '≋', '⚙'][index]}
              </span>
              {label}
            </button>
          ))}
        </nav>
        <div className="rail-footer">
          <span className="privacy-dot" />
          <span>Local workspace</span>
        </div>
      </aside>
      <main id="product-main" className="product-main" tabIndex={-1}>
        <header className="product-header">
          <span>{destinations.find(([id]) => id === page)?.[1]}</span>
          <span>
            <span className="privacy-dot" />{' '}
            {mode === 'demo' ? 'Offline demo mode' : 'Live requests require consent'}
          </span>
        </header>
        {!ageOk && (
          <div className="product-section age-wrap">
            <AgeGate status={age} onChange={setAge} />
          </div>
        )}
        {(error || notice) && (
          <div
            className={error ? 'product-banner error' : 'product-banner'}
            role={error ? 'alert' : 'status'}
          >
            {error || notice}
            <button
              type="button"
              aria-label="Dismiss message"
              className="text-button"
              onClick={() => {
                setError('')
                setNotice('')
              }}
            >
              Dismiss
            </button>
          </div>
        )}
        <Suspense
          fallback={
            <p className="product-section" role="status">
              Loading view…
            </p>
          }
        >
          {page === 'workspace' && (
            <Workspace
              meeting={meeting}
              run={run}
              claims={claims}
              ageOk={ageOk}
              mode={mode}
              version={version}
              busy={busy}
              trace={trace ?? run?.record.meta.trace ?? null}
              consent={consent}
              onChange={changeInput}
              onSample={loadSample}
              onMode={changeMode}
              onConsent={setConsent}
              onVersion={setVersion}
              onSelectRun={(id) => {
                setSelected(id)
                setTrace(null)
              }}
              onRun={() => void analyze()}
              onCancel={cancel}
              onSave={saveMeeting}
              onError={setError}
              onReview={setReview}
              onUndo={() => {
                if (run && ageOk) updateRun(undoReview(run))
              }}
              onBulkApprove={() => {
                if (!run || !ageOk) return
                updateRun(
                  claims
                    .filter((claim) => eligibleForBulkReview(claim, run.reviews[claim.id]))
                    .reduce(
                      (current, claim) => applyReview(current, claim, { status: 'approved' }),
                      run,
                    ),
                )
              }}
            />
          )}
          {page === 'overview' && (
            <section className="product-section">
              <header className="page-heading">
                <div>
                  <h1>Overview</h1>
                  <p>Review the commitments and unresolved details from your active meeting.</p>
                </div>
                <button
                  type="button"
                  className="product-button"
                  onClick={() => navigate('workspace')}
                >
                  Open workspace
                </button>
              </header>
              <div className="product-panel">
                <Overview input={run?.input ?? meeting} run={run} claims={claims} />
              </div>
            </section>
          )}
          {page === 'meetings' &&
            (ageOk ? (
              <MeetingLibrary
                meetings={library.meetings}
                onNew={() => openMeeting(newMeeting())}
                onOpen={openMeeting}
                onDuplicate={(value) => {
                  try {
                    const copy = {
                      ...structuredClone(value),
                      id: crypto.randomUUID(),
                      title: value.title + ' (copy)',
                      archived: false,
                      modifiedAt: new Date().toISOString(),
                    }
                    saveLibrary([copy, ...library.meetings])
                    setNotice('Meeting duplicated.')
                  } catch (error) {
                    report(error, 'Could not duplicate the meeting.')
                  }
                }}
                onArchive={(value) => {
                  try {
                    saveLibrary(
                      library.meetings.map((item) =>
                        item.id === value.id ? { ...item, archived: !item.archived } : item,
                      ),
                    )
                    if (meeting.id === value.id)
                      setMeeting((current) => ({ ...current, archived: !value.archived }))
                  } catch (error) {
                    report(error, 'Could not change archive status.')
                  }
                }}
                onDelete={(value) => {
                  if (window.confirm('Delete this meeting and all saved runs from this device?')) {
                    try {
                      saveLibrary(library.meetings.filter(({ id }) => id !== value.id))
                      if (meeting.id === value.id) {
                        setMeeting(newMeeting())
                        setDirty(false)
                        setSelected('')
                        setTrace(null)
                        cancel()
                        setNotice('Meeting deleted.')
                      }
                    } catch (error) {
                      report(error, 'Could not delete this meeting.')
                    }
                  }
                }}
              />
            ) : null)}
          {page === 'lab' && (
            <ExperimentLab input={meetingInput(meeting)} settings={settings} ageOk={ageOk} />
          )}
          {page === 'evaluation' && <Evaluation />}
          {page === 'settings' && (
            <section className="product-section">
              <header className="page-heading">
                <div>
                  <h1>Settings</h1>
                  <p>Configure the provider for live analysis and comparisons.</p>
                </div>
              </header>
              <div className="settings-grid">
                <fieldset
                  disabled={!ageOk || busy}
                  className="product-panel settings-panel product-stack"
                >
                  <legend>Live provider</legend>
                  <label>
                    Provider{' '}
                    <select
                      aria-label="Provider"
                      value={settings.provider}
                      onChange={(event) => {
                        const provider = event.target.value as ApiSettings['provider']
                        setSettings({
                          provider,
                          model: defaultModel(provider),
                          apiKey: '',
                          baseUrl: '',
                        })
                        setConsent(false)
                      }}
                    >
                      <option value="openai">OpenAI</option>
                      <option value="gemini">Gemini</option>
                      <option value="custom">OpenAI-compatible HTTPS</option>
                    </select>
                  </label>
                  <label>
                    Model identifier{' '}
                    <input
                      value={settings.model}
                      maxLength={80}
                      onChange={(event) => {
                        setSettings({ ...settings, model: event.target.value })
                        setConsent(false)
                      }}
                    />
                  </label>
                  {settings.provider !== 'custom' && (
                    <button
                      type="button"
                      className="product-button secondary"
                      onClick={() => {
                        setSettings({ ...settings, model: defaultModel(settings.provider) })
                        setConsent(false)
                      }}
                    >
                      Reset to default model
                    </button>
                  )}
                  {settings.provider === 'custom' && (
                    <label>
                      Provider base URL{' '}
                      <input
                        type="url"
                        value={settings.baseUrl}
                        maxLength={200}
                        placeholder="https://provider.example/v1"
                        onChange={(event) => {
                          setSettings({ ...settings, baseUrl: event.target.value })
                          setConsent(false)
                        }}
                      />
                    </label>
                  )}
                  <label>
                    API key{' '}
                    <input
                      type="password"
                      autoComplete="off"
                      value={settings.apiKey}
                      onChange={(event) => {
                        setSettings({ ...settings, apiKey: event.target.value })
                        setConsent(false)
                      }}
                    />
                  </label>
                  <p className="product-muted">
                    The key stays in memory for this session. Enter a provider and model your
                    account supports.
                  </p>
                </fieldset>
                <section className="product-panel settings-panel product-stack">
                  <h2>Local storage</h2>
                  <p>
                    Saving writes the transcript, analysis, and reviews to this browser profile.
                    Anyone with access to this profile can read that data.
                  </p>
                  {library.error && (
                    <p role="alert" className="product-error">
                      {library.error}
                    </p>
                  )}
                  <button
                    type="button"
                    className="product-button secondary danger"
                    disabled={!ageOk}
                    onClick={() => {
                      if (window.confirm('Delete all saved meetings and local review history?')) {
                        try {
                          window.localStorage.removeItem(LIBRARY_KEY)
                          setLibrary({ meetings: [], error: '' })
                          cancel()
                          setMeeting(sampleWorkspace())
                          setSelected('')
                          setTrace(null)
                          setDirty(false)
                          setConsent(false)
                          setNotice('Saved meeting data removed.')
                        } catch (error) {
                          report(error, 'Could not clear local meeting data.')
                        }
                      }
                    }}
                  >
                    Delete all saved meetings
                  </button>
                </section>
              </div>
              <ProductHelp />
            </section>
          )}
        </Suspense>
      </main>
    </div>
  )
}
