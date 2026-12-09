import { csvCell } from '../src/lib/csv.ts'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { evaluationRows, scoreResult } from '../src/data/evaluation.ts'
import { researchCases, RESEARCH_DATASET_VERSION } from '../src/data/researchCases.ts'
import { samples } from '../src/data/samples.ts'
import {
  GENERATION_TEMPERATURE,
  REQUEST_MS,
  V3_AUDIT_REQUEST_MS,
  resolveApiSettings,
} from '../src/lib/api.ts'
import { runPipeline } from '../src/lib/pipeline.ts'
import { scoreResearchCase } from '../src/lib/researchScore.ts'

const { values } = parseArgs({
  options: {
    live: { type: 'boolean' },
    out: { type: 'string' },
    provider: { type: 'string', default: 'openai' },
    model: { type: 'string', default: '' },
    dataset: { type: 'string', default: 'original' },
    versions: { type: 'string', default: 'v1,v2' },
    ablations: { type: 'boolean' },
    repeats: { type: 'string', default: '1' },
    concurrency: { type: 'string', default: '1' },
    retries: { type: 'string', default: '0' },
    'timeout-ms': { type: 'string' },
    'max-requests': { type: 'string' },
  },
})

const hash = (str) => createHash('sha256').update(str).digest('hex')
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
function integer(name, minimum, maximum) {
  const number = Number(values[name])
  if (!Number.isSafeInteger(number) || number < minimum || number > maximum)
    throw new Error('--' + name + ' must be an integer from ' + minimum + ' to ' + maximum + '.')
  return number
}

function redact(value, key) {
  const json = JSON.stringify(value, null, 2)
  return key ? json.replaceAll(JSON.stringify(key).slice(1, -1), '[REDACTED]') : json
}

function runsForVersion() {
  const versions = [...new Set(values.versions.split(',').map((part) => part.trim()))]
  if (!versions.every((version) => ['v0', 'v1', 'v2', 'v3'].includes(version)))
    throw new Error('Use comma-separated versions v0, v1, v2 and v3.')
  const normal = versions.map((version) => ({
    version,
    variant: version,
    calls: ['v2', 'v3'].includes(version) ? 2 : 1,
  }))
  if (!values.ablations) return normal
  return [
    ...normal.filter(({ version }) => version !== 'v2' && version !== 'v3'),
    ...['prompt-only', 'validation', 'model-audit', 'deterministic'].map((ablation) => ({
      version: 'v2',
      variant: ablation,
      ablation,
      calls: ablation === 'model-audit' ? 2 : 1,
    })),
    { version: 'v3', variant: 'v3', calls: 2 },
  ]
}

function aggregate(records) {
  const groups = new Map()
  for (const row of records) {
    const current = groups.get(row.variant) ?? { rows: 0, complete: 0, metrics: new Map() }
    current.rows++
    if (row.status === 'complete') {
      current.complete++
      for (const [metric, value] of Object.entries(row.evaluation ?? {})) {
        if (typeof value === 'number' && Number.isFinite(value))
          current.metrics.set(metric, [...(current.metrics.get(metric) ?? []), value])
      }
    }
    groups.set(row.variant, current)
  }
  return Object.fromEntries(
    [...groups].map(([variant, group]) => [
      variant,
      {
        rows: group.rows,
        complete: group.complete,
        metrics: Object.fromEntries(
          [...group.metrics].map(([metric, values]) => {
            const avg = values.reduce((a, b) => a + b, 0) / values.length
            const sd = Math.sqrt(
              values.reduce((sum, value) => sum + (value - avg) ** 2, 0) / values.length,
            )
            return [metric, { n: values.length, mean: avg, sd }]
          }),
        ),
      },
    ]),
  )
}

async function run() {
  const startedAt = new Date().toISOString()
  const revision = git('rev-parse', 'HEAD')
  const dirty = git('status', '--porcelain').length > 0
  const versionRuns = runsForVersion()
  if (!values.live) {
    if (
      values.dataset !== 'original' ||
      values.ablations ||
      versionRuns.some(({ version }) => version !== 'v1' && version !== 'v2')
    ) {
      throw new Error(
        'Stored fixture runs use the original dataset and v1/v2. Synthetic cases and ablations require --live.',
      )
    }
    const report = {
      source: 'fixture',
      startedAt,
      revision,
      dirty,
      cases: evaluationRows().filter(({ version }) =>
        versionRuns.some((run) => run.version === version),
      ),
    }
    if (values.out) await writeFile(values.out, redact(report), { flag: 'wx' })
    console.table(report.cases.map(({ failure: _failure, fix: _fix, ...scores }) => scores))
    return
  }

  const provider = values.provider
  if (!['openai', 'gemini', 'custom'].includes(provider))
    throw new Error('Unknown benchmark provider.')
  const repeats = integer('repeats', 1, 50)
  const concurrency = integer('concurrency', 1, 8)
  const retries = integer('retries', 0, 2)
  const timeoutMs =
    values['timeout-ms'] === undefined ? undefined : integer('timeout-ms', 1000, 120000)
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
      'Set LEDGERLINE_API_KEY or the matching provider environment variable for a live run.',
    )
  const requestLimit = integer('max-requests', 1, 10000)
  const dataset = values.dataset
  const cases =
    dataset === 'original'
      ? samples
      : dataset === 'all'
        ? [...samples, ...researchCases]
        : dataset === 'development' || dataset === 'held-out'
          ? researchCases.filter(({ split }) => split === dataset)
          : []
  if (!cases.length) throw new Error('Use original, development, held-out, or all for --dataset.')
  const upperBound =
    cases.length *
    repeats *
    versionRuns.reduce((sum, experiment) => sum + experiment.calls * (1 + retries), 0)
  if (upperBound > requestLimit)
    throw new Error(
      'With retry limits this configuration can make ' +
        upperBound +
        ' requests. Reduce the run size or explicitly raise --max-requests.',
    )
  const baseUrl = provider === 'custom' ? (process.env.LEDGERLINE_BASE_URL ?? '') : ''
  if (provider === 'custom') {
    const url = URL.parse(baseUrl)
    if (
      !url ||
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
  const promptFiles = ['../src/data/prompts.ts', '../src/lib/pipeline.ts']
  const promptHashes = Object.fromEntries(
    await Promise.all(
      promptFiles.map(async (file) => [file, hash(await readFile(new URL(file, import.meta.url)))]),
    ),
  )
  await save('manifest.json', {
    source: 'live',
    startedAt,
    revision,
    dirty,
    provider,
    requestedModel: settings.model,
    repeats,
    dataset,
    datasetVersion: RESEARCH_DATASET_VERSION,
    datasetHash: hash(JSON.stringify(cases)),
    promptHashes,
    requestLimit,
    upperBound,
    versions: versionRuns,
    node: process.version,
    parameters: {
      temperature: GENERATION_TEMPERATURE,
      timeoutMs: timeoutMs ?? REQUEST_MS,
      v3AuditTimeoutMs: timeoutMs ?? V3_AUDIT_REQUEST_MS,
      retries,
      concurrency,
      baseUrl: settings.baseUrl || undefined,
    },
    samples: cases,
  })

  const jobs = Array.from({ length: repeats }, (_, i) => i + 1).flatMap((repetition) =>
    cases.flatMap((sample) =>
      versionRuns.map((experiment) => ({ repetition, sample, experiment })),
    ),
  )
  const abort = new AbortController()
  process.once('SIGINT', () => abort.abort())
  const records = []
  let next = 0
  async function work() {
    while (!abort.signal.aborted && next < jobs.length) {
      const { sample, repetition, experiment } = jobs[next++]
      const { version, variant, ablation } = experiment
      const caseId = [sample.id, variant, repetition].join('-')
      const startedAt = new Date().toISOString()
      const responses = []
      const promptHashes = {}
      let trace
      let outcome
      try {
        const record = await runPipeline({
          ...sample,
          version,
          ablation,
          settings,
          mode: 'experiment',
          consent: true,
          signal: abort.signal,
          retries,
          timeoutMs,
          onTrace: (update) => {
            trace = update
          },
          onModelResponse: (step, response) =>
            responses.push({ step, receivedAt: new Date().toISOString(), ...response }),
          onStageInput: (step, messages) => {
            promptHashes[step] = hash(
              JSON.stringify(messages.filter(({ role }) => role === 'system')),
            )
          },
        })
        let evaluation
        let matches
        if (version !== 'v0') {
          if ('gold' in sample)
            ({ metrics: evaluation, matches } = scoreResearchCase(sample, record))
          else {
            const {
              failure: _failure,
              fix: _fix,
              ...metrics
            } = scoreResult(sample.id, version, record.result)
            evaluation = {
              ...metrics,
              schemaValid: record.meta.schemaValid,
              latencyMs: trace.totalMs,
            }
          }
        }
        outcome = {
          status: record.meta.partial ? 'partial' : 'complete',
          evaluation,
          matches,
          result: record.result,
          claims: record.claims,
        }
      } catch (error) {
        outcome = {
          status: abort.signal.aborted ? 'cancelled' : 'failed',
          error: error instanceof Error ? error.message : 'Unknown error',
        }
      }
      const finishedAt = new Date().toISOString()
      await save(caseId + '.json', {
        source: 'live',
        caseId,
        version,
        variant,
        repetition,
        startedAt,
        finishedAt,
        responses,
        promptHashes,
        trace,
        ...outcome,
      })
      records.push({ caseId, variant, status: outcome.status, evaluation: outcome.evaluation })
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, work))
  records.sort((a, b) => a.caseId.localeCompare(b.caseId))
  await save('summary.json', {
    source: 'live',
    startedAt,
    finishedAt: new Date().toISOString(),
    planned: jobs.length,
    cancelled: abort.signal.aborted,
    cases: records,
    aggregates: aggregate(records),
  })
  const columns = [
    ...new Set(
      records.flatMap(({ evaluation }) =>
        Object.keys(evaluation ?? {}).filter((key) =>
          records.some(
            ({ evaluation: entry }) =>
              typeof entry?.[key] === 'number' || typeof entry?.[key] === 'boolean',
          ),
        ),
      ),
    ),
  ]
  const csv =
    [
      ['Case', 'Variant', 'Status', ...columns],
      ...records.map(({ caseId, variant, status, evaluation }) => [
        caseId,
        variant,
        status,
        ...columns.map((column) => evaluation?.[column]),
      ]),
    ]
      .map((row) => row.map(csvCell).join(','))
      .join('\r\n') + '\r\n'
  await writeFile(join(out, 'summary.csv'), csv, { flag: 'wx' })
  console.table(records.map(({ caseId, status }) => ({ caseId, status })))
  if (abort.signal.aborted || records.some(({ status }) => status !== 'complete'))
    process.exitCode = 1
}

run().catch((error) => {
  console.error(error instanceof TypeError ? 'Invalid benchmark configuration.' : error.message)
  process.exitCode = 1
})
