import { useState } from 'react'
import { AgeGate } from './components/AgeGate.tsx'
import { Authors } from './components/Authors.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { Evaluation } from './components/Evaluation.tsx'
import { Faq } from './components/Faq.tsx'
import { PromptArchitecture } from './components/PromptArchitecture.tsx'
import { SiteFooter } from './components/SiteFooter.tsx'
import { SiteHeader } from './components/SiteHeader.tsx'
import { Workspace } from './components/Workspace.tsx'
import { readAgeStatus, type AgeStatus } from './lib/compliance.ts'

export default function App() {
  const [age, setAge] = useState<AgeStatus>(readAgeStatus)

  return (
    <ErrorBoundary>
      <a className="skip-link" href="#workspace">
        Skip to workspace
      </a>
      <SiteHeader />
      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="wrap">
            <p className="kicker">Prompt engineering mini-project</p>
            <h1 id="hero-title">Verified action items from a meeting transcript.</h1>
            <p className="lede">
              Ledgerline is a Bennett University prototype. Paste raw notes, a meeting date, and an
              optional participant list. It returns confirmed decisions, owners, deadlines, and the
              quotes that support them. Compare a single-pass prompt with a chained extraction and
              grounding check.
            </p>
          </div>
        </section>
        <div className="wrap">
          <AgeGate status={age} onChange={setAge} />
        </div>
        <Workspace ageOk={age === 'ok'} />
        <PromptArchitecture />
        <Evaluation />
        <Faq />
        <Authors />
      </main>
      <SiteFooter />
    </ErrorBoundary>
  )
}
