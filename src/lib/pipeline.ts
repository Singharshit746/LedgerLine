import { getDemoOutput } from '../data/demoOutputs.ts'
import { getEdgeDemo, matchPreset } from '../data/edgeCases.ts'
import {
  V1_SYSTEM,
  V1_USER_TEMPLATE,
  V2_STEP1_SYSTEM,
  V2_STEP1_USER_TEMPLATE,
  V2_STEP2_SYSTEM,
  V2_STEP2_USER_TEMPLATE,
  fillPrompt,
} from '../data/prompts.ts'
import { matchSample } from '../data/samples.ts'
import type { ApiSettings, PipelineResult, PipelineTrace, RunRecord } from '../types.ts'
import { completeChat, resolveApiSettings, type ChatCompletion, type ChatTurn } from './api.ts'
import { MAX_PARTICIPANTS_CHARS, MAX_TRANSCRIPT_CHARS } from './limits.ts'
import { describeMeetingDate } from './dates.ts'
import { diffPipeline } from './grounding.ts'
import { isSchemaValid, parseModelJson } from './json.ts'
import { verifyEvidence } from './evidence.ts'
import { demoTrace, emptyTrace, patchTrace } from './trace.ts'

interface RunInput {
  transcript: string
  participants: string
  meetingDate: string
  version: import('../types.ts').PromptVersion
  settings: ApiSettings
  onModelResponse?: (step: 'extract' | 'ground', response: ChatCompletion) => void
  onStatus?: (message: string) => void
  onTrace?: (trace: PipelineTrace) => void
}

function promptContext(input: {
  transcript: string
  participants: string
  meetingDate: string
  extractionJson?: string
}) {
  const { weekday, calendar } = describeMeetingDate(input.meetingDate)
  return {
    meetingDate: input.meetingDate.trim() || 'not provided',
    weekday,
    calendar,
    participants: input.participants.trim() || 'Not provided.',
    transcript: input.transcript.trim(),
    extractionJson: input.extractionJson,
  }
}

function cloneResult(result: PipelineResult): PipelineResult {
  return structuredClone(result)
}

function elapsed(start: number): number {
  return Math.max(0, Math.round(performance.now() - start))
}

export function makeDemoRecord(
  sourceId: string,
  version: import('../types.ts').PromptVersion,
  meetingDate: string,
  kind: 'sample' | 'preset',
): RunRecord | null {
  const demo = kind === 'sample' ? getDemoOutput(sourceId, version) : getEdgeDemo(sourceId, version)
  if (!demo) return null
  const result = cloneResult(demo)
  const schemaValid = isSchemaValid(result)
  const prior =
    version === 'v2'
      ? kind === 'sample'
        ? getDemoOutput(sourceId, 'v1')
        : getEdgeDemo(sourceId, 'v1')
      : undefined
  return {
    result,
    meta: {
      version,
      source: 'demo',
      meetingDate,
      sampleId: kind === 'sample' ? sourceId : undefined,
      presetId: kind === 'preset' ? sourceId : undefined,
      schemaValid,
      trace: demoTrace(version, schemaValid),
      changes: version === 'v2' && prior ? diffPipeline(prior, result) : [],
    },
  }
}

export async function runPipeline(input: RunInput): Promise<RunRecord> {
  const transcript = input.transcript.trim().slice(0, MAX_TRANSCRIPT_CHARS)
  const participants = input.participants.trim().slice(0, MAX_PARTICIPANTS_CHARS)
  if (!transcript) {
    throw new Error('Paste a meeting transcript, or load one of the three built-in samples.')
  }
  if (transcript.length < 40) {
    throw new Error(
      'The transcript is too short to extract from. Paste the full notes, or load a sample.',
    )
  }

  const sample = matchSample(transcript)
  const preset = matchPreset(transcript, input.meetingDate)
  const userTypedKey = input.settings.apiKey.trim().length > 0

  if ((sample || preset) && !userTypedKey) {
    const id = sample?.id ?? preset?.id ?? ''
    const record = makeDemoRecord(
      id,
      input.version,
      input.meetingDate,
      sample ? 'sample' : 'preset',
    )
    if (!record) throw new Error('No pre-computed output is stored for this transcript.')
    input.onTrace?.(record.meta.trace)
    input.onStatus?.('')
    return record
  }

  return runLive({ ...input, transcript, participants }, sample?.id, preset?.id)
}

async function runLive(
  input: RunInput,
  sampleId: string | undefined,
  presetId: string | undefined,
): Promise<RunRecord> {
  const settings = resolveApiSettings(input.settings)
  const ctx = promptContext({
    transcript: input.transcript,
    participants: input.participants,
    meetingDate: input.meetingDate,
  })
  let trace = emptyTrace(input.version, 'live', settings.model)
  const started = performance.now()
  async function runStep(id: 'extract' | 'ground', messages: ChatTurn[]) {
    const stepStart = performance.now()
    trace = patchTrace(trace, id, { status: 'running', model: settings.model })
    input.onTrace?.(trace)
    let received = false
    try {
      const response = await completeChat(settings, messages)
      received = true
      input.onModelResponse?.(id, response)
      const parsed = parseModelJson(response.text)
      trace = patchTrace(trace, id, {
        status: 'done',
        latencyMs: elapsed(stepStart),
        rawSchemaValid: parsed.rawSchemaValid,
        schemaValid: isSchemaValid(parsed.result),
      })
      return parsed.result
    } catch (error) {
      trace = patchTrace(trace, id, {
        status: 'error',
        latencyMs: elapsed(stepStart),
        rawSchemaValid: received ? false : undefined,
      })
      input.onTrace?.(trace)
      throw error
    }
  }

  input.onStatus?.(
    input.version === 'v1'
      ? 'Running v1 single-pass extraction?'
      : 'Step 1 of 2: structured extraction?',
  )
  const baseline = input.version === 'v1'
  const step1 = await runStep('extract', [
    { role: 'system', content: baseline ? V1_SYSTEM : V2_STEP1_SYSTEM },
    {
      role: 'user',
      content: fillPrompt(baseline ? V1_USER_TEMPLATE : V2_STEP1_USER_TEMPLATE, ctx),
    },
  ])
  let extraction = step1
  if (!baseline) {
    input.onStatus?.('Step 2 of 2: transcript grounding audit?')
    try {
      extraction = await runStep('ground', [
        { role: 'system', content: V2_STEP2_SYSTEM },
        {
          role: 'user',
          content: fillPrompt(V2_STEP2_USER_TEMPLATE, {
            ...ctx,
            extractionJson: JSON.stringify(step1, null, 2),
          }),
        },
      ])
      extraction.grounding_audit.applied = true
    } catch {
      extraction.grounding_audit.applied = false
      extraction.grounding_audit.notes.unshift(
        'Step 2 did not complete. Showing Step 1 after local evidence checks. Review owners and dates before use.',
      )
    }
  } else {
    extraction.grounding_audit.applied = false
  }

  const result = verifyEvidence(extraction, input.transcript, input.meetingDate, !baseline)
  const schemaValid = isSchemaValid(result)
  trace = { ...trace, totalMs: elapsed(started), schemaValid }
  input.onTrace?.(trace)
  return {
    result,
    meta: {
      version: input.version,
      source: 'live',
      model: settings.model,
      meetingDate: input.meetingDate,
      sampleId,
      presetId,
      schemaValid,
      trace,
      changes: diffPipeline(step1, result),
    },
  }
}
