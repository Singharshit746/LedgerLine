import { mkdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { evaluationRows, scoreResult } from '../src/data/evaluation.ts'
import { samples } from '../src/data/samples.ts'
import { GENERATION_TEMPERATURE, REQUEST_MS, resolveApiSettings } from '../src/lib/api.ts'
import { runPipeline } from '../src/lib/pipeline.ts'

const { values } = parseArgs({
  options: {
    live: { type: 'boolean' },
    out: { type: 'string' },
    provider: { type: 'string', default: 'openai' },
    model: { type: 'string', default: '' },
    repeats: { type: 'string', default: '1' },
  },
})

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

function redact(value, key) {
  const json = JSON.stringify(value, null, 2)
  return key ? json.replaceAll(JSON.stringify(key).slice(1, -1), '[REDACTED]') : json
}

async function run() {
  const startedAt = new Date().toISOString()
  const source = values.live ? 'live' : 'fixture'
  const revision = git('rev-parse', 'HEAD')
  const dirty = git('status', '--porcelain').length > 0
  if (!values.live) {
    const report = { source, startedAt, revision, dirty, cases: evaluationRows() }
    if (values.out) await writeFile(values.out, redact(report), { flag: 'wx' })
    console.table(report.cases.map(({ failure: _failure, fix: _fix, ...scores }) => scores))
    return
  }

  const provider = values.provider
  if (!['openai', 'gemini', 'custom'].includes(provider))
    throw new Error('Unknown benchmark provider.')
  const repeats = Number(values.repeats)
  if (!Number.isSafeInteger(repeats) || repeats < 1)
    throw new Error('--repeats must be a positive integer.')
  const apiKey =
    process.env.LEDGERLINE_API_KEY?.trim() ||
    (provider === 'gemini'
      ? process.env.GEMINI_API_KEY
      : provider === 'openai'
        ? process.env.OPENAI_API_KEY
        : ''
    )?.trim()
  if (!apiKey)
    throw new Error(
      'Set LEDGERLINE_API_KEY (or the matching provider environment variable) for a live run.',
    )
  const baseUrl = provider === 'custom' ? (process.env.LEDGERLINE_BASE_URL ?? '') : ''
  if (provider === 'custom') {
    const url = new URL(baseUrl)
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      baseUrl.includes(apiKey)
    ) {
      throw new Error(
        'Use an HTTPS custom base URL without credentials, query strings or fragments.',
      )
    }
  }

  const settings = resolveApiSettings({ provider, apiKey, model: values.model, baseUrl })
  const out = values.out ?? join('benchmark-runs', startedAt.replaceAll(':', '-'))
  await mkdir(out, { recursive: true })
  const save = (file, value) =>
    writeFile(join(out, file), redact(value, apiKey) + '\n', { flag: 'wx' })
  await save('manifest.json', {
    source,
    startedAt,
    revision,
    dirty,
    provider,
    requestedModel: settings.model,
    repeats,
    node: process.version,
    parameters: {
      temperature: GENERATION_TEMPERATURE,
      responseFormat: provider === 'gemini' ? 'application/json' : 'json_object',
      timeoutMs: REQUEST_MS,
      baseUrl: settings.baseUrl || undefined,
    },
    samples,
  })

  const summary = []
  for (let repetition = 1; repetition <= repeats; repetition++) {
    for (const sample of samples) {
      for (const version of ['v1', 'v2']) {
        const caseId = [sample.id, version, repetition].join('-')
        const startedAt = new Date().toISOString()
        const responses = []
        let trace
        let outcome
        try {
          const record = await runPipeline({
            ...sample,
            version,
            settings,
            onTrace: (update) => {
              trace = update
            },
            onModelResponse: (step, response) => {
              responses.push({ step, receivedAt: new Date().toISOString(), ...response })
            },
          })
          const {
            failure: _failure,
            fix: _fix,
            ...evaluation
          } = scoreResult(sample.id, version, record.result)
          outcome = {
            status: trace.steps.some((step) => step.status === 'error') ? 'partial' : 'complete',
            evaluation,
            result: record.result,
          }
        } catch {
          outcome = { status: 'failed' }
        }
        const finishedAt = new Date().toISOString()
        await save(caseId + '.json', {
          source,
          caseId,
          repetition,
          startedAt,
          finishedAt,
          responses,
          trace,
          ...outcome,
        })
        summary.push({ caseId, status: outcome.status, evaluation: outcome.evaluation })
      }
    }
  }
  await save('summary.json', {
    source,
    startedAt,
    finishedAt: new Date().toISOString(),
    cases: summary,
  })
  console.table(summary.map(({ caseId, status }) => ({ caseId, status })))
  if (summary.some(({ status }) => status !== 'complete')) process.exitCode = 1
}

run().catch((error) => {
  console.error(error instanceof TypeError ? 'Invalid benchmark configuration.' : error.message)
  process.exitCode = 1
})
