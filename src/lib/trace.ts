import type { PipelineTrace, PromptVersion, ResultSource, TraceStep } from '../types.ts'

export function emptyTrace(
  version: PromptVersion,
  source: ResultSource,
  model?: string,
): PipelineTrace {
  const extract: TraceStep = {
    id: 'extract',
    label: 'Structured extraction',
    status: 'pending',
    model: source === 'demo' ? undefined : model,
  }
  const ground: TraceStep = {
    id: 'ground',
    label: 'Transcript grounding',
    status: version === 'v1' ? 'skipped' : 'pending',
    model: source === 'demo' ? undefined : model,
  }
  return {
    steps: [extract, ground],
    totalMs: 0,
    model: source === 'demo' ? undefined : model,
    source,
    schemaValid: false,
  }
}

export function demoTrace(version: PromptVersion, schemaValid: boolean): PipelineTrace {
  return {
    steps: [
      {
        id: 'extract',
        label: 'Structured extraction',
        status: 'done',
        latencyMs: 0,
        schemaValid,
      },
      {
        id: 'ground',
        label: 'Transcript grounding',
        status: version === 'v1' ? 'skipped' : 'done',
        latencyMs: version === 'v1' ? undefined : 0,
        schemaValid: version === 'v1' ? undefined : schemaValid,
      },
    ],
    totalMs: 0,
    source: 'demo',
    schemaValid,
  }
}

export function patchTrace(
  trace: PipelineTrace,
  id: TraceStep['id'],
  patch: Partial<TraceStep>,
): PipelineTrace {
  const steps = trace.steps.map((step) => (step.id === id ? { ...step, ...patch } : step))
  const totalMs = steps.reduce((sum, step) => sum + (step.latencyMs ?? 0), 0)
  const extract = steps.find((step) => step.id === 'extract')
  const ground = steps.find((step) => step.id === 'ground')
  const schemaValid =
    extract?.status === 'done' &&
    extract.schemaValid === true &&
    (ground?.status === 'skipped' || ground?.status === 'done') &&
    (ground?.status === 'skipped' || ground.schemaValid !== false)
  return { ...trace, steps, totalMs, schemaValid }
}
