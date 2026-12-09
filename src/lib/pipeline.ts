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
import { completeChat, resolveApiSettings } from './api.ts'
import { MAX_PARTICIPANTS_CHARS, MAX_TRANSCRIPT_CHARS } from './limits.ts'
import { describeMeetingDate } from './dates.ts'
import { diffPipeline } from './grounding.ts'
import { coercePipelineResult, extractJsonObject, isSchemaValid } from './json.ts'
import { demoTrace, emptyTrace, patchTrace } from './trace.ts'

interface RunInput {
  transcript: string
  participants: string
  meetingDate: string
  version: import('../types.ts').PromptVersion
  settings: ApiSettings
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

function parseModelJson(raw: string) {
  return coercePipelineResult(extractJsonObject(raw))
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
    const demo = sample ? getDemoOutput(sample.id, input.version) : getEdgeDemo(id, input.version)
    if (!demo) {
      throw new Error('No pre-computed sample output is stored for this transcript.')
    }
    const result = cloneResult(demo)
    const schemaValid = isSchemaValid(result)
    const prior =
      input.version === 'v2'
        ? sample
          ? getDemoOutput(sample.id, 'v1')
          : getEdgeDemo(id, 'v1')
        : undefined
    const changes = input.version === 'v2' && prior ? diffPipeline(prior, result) : []
    const trace = demoTrace(input.version, schemaValid)
    input.onTrace?.(trace)
    input.onStatus?.('')
    return {
      result,
      meta: {
        version: input.version,
        source: 'demo',
        meetingDate: input.meetingDate,
        sampleId: sample?.id,
        presetId: preset?.id,
        schemaValid,
        trace,
        changes,
      },
    }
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
  input.onTrace?.(patchTrace(trace, 'extract', { status: 'running', model: settings.model }))

  if (input.version === 'v1') {
    input.onStatus?.('Running v1 single-pass extraction…')
    const stepStart = performance.now()
    try {
      const raw = await completeChat(settings, [
        { role: 'system', content: V1_SYSTEM },
        { role: 'user', content: fillPrompt(V1_USER_TEMPLATE, ctx) },
      ])
      const result = parseModelJson(raw)
      const schemaValid = isSchemaValid(result)
      trace = patchTrace(trace, 'extract', {
        status: 'done',
        latencyMs: elapsed(stepStart),
        schemaValid,
        model: settings.model,
      })
      trace = {
        ...trace,
        totalMs: elapsed(started),
        source: 'live',
        model: settings.model,
        schemaValid,
      }
      input.onTrace?.(trace)
      return {
        result,
        meta: {
          version: 'v1',
          source: 'live',
          model: settings.model,
          meetingDate: input.meetingDate,
          sampleId,
          presetId,
          schemaValid,
          trace,
          changes: [],
        },
      }
    } catch (error) {
      trace = patchTrace(trace, 'extract', { status: 'error', latencyMs: elapsed(stepStart) })
      input.onTrace?.(trace)
      throw error
    }
  }

  input.onStatus?.('Step 1 of 2: structured extraction…')
  const extractStart = performance.now()
  let step1: PipelineResult
  try {
    const step1Raw = await completeChat(settings, [
      { role: 'system', content: V2_STEP1_SYSTEM },
      { role: 'user', content: fillPrompt(V2_STEP1_USER_TEMPLATE, ctx) },
    ])
    step1 = parseModelJson(step1Raw)
  } catch (error) {
    trace = patchTrace(trace, 'extract', { status: 'error', latencyMs: elapsed(extractStart) })
    input.onTrace?.(trace)
    throw error
  }
  const extractValid = isSchemaValid(step1)
  trace = patchTrace(trace, 'extract', {
    status: 'done',
    latencyMs: elapsed(extractStart),
    schemaValid: extractValid,
    model: settings.model,
  })
  trace = patchTrace(trace, 'ground', { status: 'running', model: settings.model })
  input.onTrace?.(trace)

  input.onStatus?.('Step 2 of 2: transcript grounding audit…')
  const groundStart = performance.now()
  try {
    const step2Raw = await completeChat(settings, [
      { role: 'system', content: V2_STEP2_SYSTEM },
      {
        role: 'user',
        content: fillPrompt(V2_STEP2_USER_TEMPLATE, {
          ...ctx,
          extractionJson: JSON.stringify(step1, null, 2),
        }),
      },
    ])
    const step2 = parseModelJson(step2Raw)
    if (!step2.grounding_audit.applied) {
      step2.grounding_audit.applied = true
    }
    const schemaValid = isSchemaValid(step2)
    trace = patchTrace(trace, 'ground', {
      status: 'done',
      latencyMs: elapsed(groundStart),
      schemaValid,
      model: settings.model,
    })
    trace = {
      ...trace,
      totalMs: elapsed(started),
      source: 'live',
      model: settings.model,
      schemaValid,
    }
    input.onTrace?.(trace)
    return {
      result: step2,
      meta: {
        version: 'v2',
        source: 'live',
        model: settings.model,
        meetingDate: input.meetingDate,
        sampleId,
        presetId,
        schemaValid,
        trace,
        changes: diffPipeline(step1, step2),
      },
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Verification step failed.'
    step1.grounding_audit.applied = false
    step1.grounding_audit.notes = [
      `Step 2 did not complete (${message}). Showing Step 1 extraction only. Review owners and dates before use.`,
      ...step1.grounding_audit.notes,
    ]
    trace = patchTrace(trace, 'ground', { status: 'error', latencyMs: elapsed(groundStart) })
    const schemaValid = isSchemaValid(step1)
    trace = {
      ...trace,
      totalMs: elapsed(started),
      source: 'live',
      model: settings.model,
      schemaValid,
    }
    input.onTrace?.(trace)
    return {
      result: step1,
      meta: {
        version: 'v2',
        source: 'live',
        model: settings.model,
        meetingDate: input.meetingDate,
        sampleId,
        presetId,
        schemaValid,
        trace,
        changes: [],
      },
    }
  }
}
