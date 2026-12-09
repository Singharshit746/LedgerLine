import assert from 'node:assert/strict'
import { test } from 'node:test'
import { researchCases } from '../src/data/researchCases.ts'
import { samples } from '../src/data/samples.ts'
import { hasVerbatimQuote } from '../src/lib/evidence.ts'
import { runPipeline } from '../src/lib/pipeline.ts'
import { scoreResearchCase } from '../src/lib/researchScore.ts'
import { evaluationRows } from '../src/data/evaluation.ts'

test('the original regression rows keep their established values', () => {
  assert.deepEqual(
    evaluationRows().map((row) => [
      row.caseId,
      row.actionRecall,
      row.schemaValid,
      row.hallucinationRate,
    ]),
    [
      ['sprint-v1', 1, false, 0.6],
      ['sprint-v2', 1, true, 0],
      ['club-v1', 1, true, 6 / 11],
      ['club-v2', 1, true, 0],
      ['vendor-v1', 1, true, 0.6],
      ['vendor-v2', 1, true, 0],
    ],
  )
})

test('all synthetic gold claims cite their own source and the splits are distinct', () => {
  const ids = [...samples, ...researchCases].map((sample) => sample.id)
  assert.equal(new Set(ids).size, 25)
  assert.equal(researchCases.filter(({ split }) => split === 'held-out').length, 14)
  for (const entry of researchCases)
    for (const row of entry.gold) {
      assert.ok(hasVerbatimQuote(entry.transcript, row.quote), row.id)
    }
})

test('an omitted gold task lowers recall without creating an unsupported claim', () => {
  const sample = researchCases[0]
  const record = {
    result: {
      decisions: [],
      action_items: [],
      ambiguous_items: [],
      grounding_audit: { applied: false, findings: [], notes: [] },
    },
    meta: { source: 'live', schemaValid: true, trace: { steps: [], totalMs: 20 } },
  }
  const { metrics } = scoreResearchCase(sample, record)
  assert.equal(metrics.actionRecall, 0)
  assert.equal(metrics.unsupportedClaimRate, 0)
  assert.equal(metrics.rawSchemaValidity, null)
  assert.equal(metrics.latencyMs, 20)
})

test('validation and deterministic ablations share the prompt but differ in local evidence checks', async (t) => {
  const notes = researchCases[0]
  const item = {
    task: 'Deploy the patch',
    owner: 'Unassigned',
    deadline: 'TBD',
    deadline_resolution: 'unstated',
    assignment_status: 'unassigned',
    quote: 'I will deploy the motherboard.',
  }
  const payload = {
    decisions: [],
    action_items: [item],
    ambiguous_items: [],
    grounding_audit: { applied: false, findings: [], notes: [] },
  }
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ choices: [{ message: { content: JSON.stringify(payload) } }] }),
  )
  const input = {
    ...notes,
    version: 'v2',
    mode: 'experiment',
    consent: true,
    settings: { provider: 'openai', apiKey: 'mock-test-key', model: 'test', baseUrl: '' },
  }
  const validated = await runPipeline({ ...input, ablation: 'validation' })
  const verified = await runPipeline({ ...input, ablation: 'deterministic' })
  assert.equal(fetch.mock.callCount(), 2)
  assert.equal(validated.result.action_items.length, 1)
  assert.equal(verified.result.action_items.length, 0)
  assert.equal(verified.meta.trace.steps[1].status, 'skipped')
})
