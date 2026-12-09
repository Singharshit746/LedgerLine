import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveDeadlineExpression } from '../src/lib/dates.ts'
import { locateEvidence, segmentTranscript } from '../src/lib/transcript.ts'
import { runPipeline } from '../src/lib/pipeline.ts'
import { samples } from '../src/data/samples.ts'

const notes =
  'NOAH REED: I will send the recap by Friday.\r\n\r\nLEA CHO: Please copy Finance.\r\nNOAH: I can add the charts if Finance asks.'
const segments = segmentTranscript(notes)
const settings = { provider: 'openai', apiKey: 'test-token', baseUrl: '', model: 'mock' }
const request = {
  transcript: notes,
  participants: 'Noah Reed, Lea Cho',
  meetingDate: '2026-10-14',
  timezone: 'Asia/Kolkata',
  version: 'v3',
  mode: 'live',
  consent: true,
  settings,
}
const quote = 'I will send the recap by Friday.'
const ref = { segment: segments[0].id, quote }
const candidate = {
  id: 'c1',
  kind: 'action',
  text: 'Send the recap',
  commitment: 'confirmed',
  owners: ['Noah Reed'],
  deadline: 'by Friday',
  condition: '',
  dependencies: [],
  evidence: [ref],
}
const field = {
  verdict: 'supported',
  refs: [ref],
  reason: 'The speaker explicitly accepted this commitment.',
}
const audited = {
  id: 'c1',
  correction: candidate,
  contradictions: [],
  fields: { claim: field, commitment: field, owner: field, deadline: field, condition: field },
}

function mockModel(t, ...outputs) {
  return t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      model: 'mock-snapshot',
      usage: { prompt_tokens: 40, completion_tokens: 30, total_tokens: 70 },
      choices: [{ message: { content: JSON.stringify(outputs.shift()) } }],
    }),
  )
}

test('segment offsets preserve original whitespace and only resolve unique speaker aliases', () => {
  assert.equal(segments[2].speaker, 'NOAH REED')
  const span = locateEvidence(segments, { ...ref, quote: 'I  will send the recap by Friday.' })
  assert.equal(notes.slice(span.start, span.end), quote)
  assert.equal(span.line, 1)
  const ambiguous = segmentTranscript('NOAH REED: Yes.\nNOAH SMITH: Yes.\nNOAH: Yes.')
  assert.equal(ambiguous[2].speaker, 'NOAH')
  assert.equal(locateEvidence(ambiguous, { quote: 'Yes.', segment: '' }), undefined)
})

test('deadline engine handles calendar boundaries, business days, ranges and timezones', () => {
  const date = '2026-12-31'
  const resolve = (expression) => resolveDeadlineExpression(expression, date)
  assert.equal(resolve('tomorrow').date, '2027-01-01')
  assert.equal(resolve('yesterday').date, '2026-12-30')
  assert.equal(resolve('end of week').date, '2027-01-01')
  assert.equal(resolve('in three business days').date, '2027-01-05')
  assert.equal(resolve('within two weeks').date, '2027-01-14')
  assert.equal(resolve('between tomorrow and next Friday').endDate, '2027-01-08')
  assert.equal(resolve('tomorrow at 3 pm Asia/Kolkata').time, '15:00')
  assert.equal(resolve('tomorrow at 3 pm Asia/Kolkata').timezone, 'Asia/Kolkata')
  assert.equal(resolve('tomorrow at 3 pm IST').state, 'unresolved')
  assert.equal(resolve('between Tuesday and Monday').state, 'unresolved')
  assert.equal(resolve('once budget is approved').state, 'conditional')
  assert.equal(resolveDeadlineExpression('tomorrow', '').state, 'unresolved')
})

test('explicit modes enforce fixture metadata, consent and input budget before network access', async (t) => {
  const fetch = mockModel(t)
  const fixture = { ...samples[0], version: 'v2', mode: 'demo', settings }
  const demo = await runPipeline(fixture)
  assert.equal(demo.meta.source, 'demo')
  await assert.rejects(runPipeline({ ...fixture, meetingDate: '2027-04-02' }), /unchanged/)
  await assert.rejects(runPipeline({ ...request, consent: false }), /Confirm sending/)
  await assert.rejects(runPipeline({ ...request, mode: undefined }), /explicit execution mode/)
  await assert.rejects(runPipeline({ ...request, transcript: notes.repeat(500) }), /exceeds/)
  assert.equal(fetch.mock.callCount(), 0)
})

test('v3 executes five stages and records separately verified field spans and provider usage', async (t) => {
  const fetch = mockModel(t, { claims: [candidate] }, { audits: [audited] })
  const run = await runPipeline(request)
  assert.equal(fetch.mock.callCount(), 2)
  assert.deepEqual(
    run.meta.trace.steps.map((step) => step.status),
    ['done', 'done', 'done', 'done', 'done'],
  )
  assert.equal(run.meta.trace.steps[1].usage.total, 70)
  assert.equal(run.claims[0].verification, 'supported')
  assert.equal(run.claims[0].deadline.date, '2026-10-16')
  assert.equal(run.result.action_items[0].owner, 'Noah Reed')
  assert.equal(run.claims[0].evidence[0].speaker, 'NOAH REED')
})

test('malformed v3 audit returns uncertain claims and reports partial execution', async (t) => {
  mockModel(t, { claims: [candidate] }, { audits: [] })
  const run = await runPipeline(request)
  assert.equal(run.meta.partial, true)
  assert.equal(run.meta.trace.steps[2].status, 'error')
  assert.equal(run.claims[0].verification, 'uncertain')
  assert.equal(run.result.action_items.length, 0)
})

test('v3 grounding has its own timeout and preserves candidates when it expires', async (t) => {
  const auditTimer = new AbortController()
  const timeouts = t.mock.method(AbortSignal, 'timeout', (ms) =>
    ms === 120000 ? auditTimer.signal : new AbortController().signal,
  )
  let call = 0
  t.mock.method(globalThis, 'fetch', async (_url, { signal }) => {
    if (call++ === 0) {
      return Response.json({
        choices: [{ message: { content: JSON.stringify({ claims: [candidate] }) } }],
      })
    }
    auditTimer.abort()
    signal.throwIfAborted()
  })
  const run = await runPipeline(request)
  assert.deepEqual(
    timeouts.mock.calls.map(({ arguments: [ms] }) => ms),
    [45000, 120000],
  )
  assert.equal(run.meta.partial, true)
  assert.equal(run.meta.trace.steps.find(({ id }) => id === 'ground').timedOut, true)
  assert.match(run.result.grounding_audit.notes[0], /timed out/)
  assert.equal(run.claims[0].verification, 'uncertain')
})

test('v3 preserves a later reassignment, original evidence, and conditional deadlines', async (t) => {
  const transcript = notes + '\nLEA: I will send the recap next Friday if Finance approves.'
  const later = segmentTranscript(transcript).at(-1)
  const lateRef = {
    segment: later.id,
    quote: 'I will send the recap next Friday if Finance approves.',
  }
  const check = { verdict: 'supported', refs: [lateRef], reason: 'Later conditional reassignment.' }
  mockModel(
    t,
    { claims: [candidate] },
    {
      audits: [
        {
          ...audited,
          correction: {
            ...candidate,
            owners: ['Lea Cho'],
            deadline: 'next Friday',
            condition: 'if Finance approves',
            commitment: 'conditional',
            evidence: [lateRef],
          },
          fields: {
            claim: check,
            commitment: check,
            owner: check,
            deadline: check,
            condition: check,
          },
        },
      ],
    },
  )
  const run = await runPipeline({ ...request, transcript })
  const claim = run.claims[0]
  assert.deepEqual(claim.owners, ['Lea Cho'])
  assert.deepEqual(claim.original.owners, ['Noah Reed'])
  assert.equal(claim.deadline.date, '')
  assert.equal(claim.deadline.expression, 'next Friday')
  assert.equal(claim.commitment, 'conditional')
  assert.equal(claim.original.evidence[0].quote, quote)
})

test('fabricated v3 evidence is not accepted as model-supported', async (t) => {
  const fabricated = {
    ...candidate,
    evidence: [{ ...ref, quote: 'The recap was approved yesterday.' }],
  }
  mockModel(t, { claims: [fabricated] }, { audits: [{ ...audited, correction: fabricated }] })
  const run = await runPipeline(request)
  assert.equal(run.claims[0].verification, 'unsupported')
  assert.equal(run.result.action_items.length, 0)
})

test('provider cancellation interrupts an in-flight run without a fallback', async (t) => {
  const controller = new AbortController()
  const fetch = t.mock.method(globalThis, 'fetch', async (_url, options) => {
    controller.abort()
    options.signal.throwIfAborted()
  })
  const trace = []
  await assert.rejects(
    runPipeline({ ...request, signal: controller.signal, onTrace: (event) => trace.push(event) }),
    { name: 'AbortError' },
  )
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(trace.at(-1).steps[1].status, 'error')
})

test('v0 sends the preserved text baseline and records raw output without structured claims', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      choices: [{ message: { content: 'Recap and draft todos.' } }],
    }),
  )
  const receipts = []
  const run = await runPipeline({
    ...request,
    mode: 'experiment',
    version: 'v0',
    onModelResponse: (_step, response) => receipts.push(response.text),
  })
  assert.deepEqual(receipts, ['Recap and draft todos.'])
  assert.equal(run.meta.schemaValid, false)
  assert.equal(JSON.parse(fetch.mock.calls[0].arguments[1].body).response_format, undefined)
})

test('explicit retries are bounded and provider error bodies stay out of the returned error', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      { error: { message: 'private provider metadata' } },
      { status: 429, headers: { 'Retry-After': '0' } },
    ),
  )
  await assert.rejects(runPipeline({ ...request, retries: 1 }), {
    message: 'The provider rate limit was reached. Wait and retry.',
  })
  assert.equal(fetch.mock.callCount(), 2)
})
