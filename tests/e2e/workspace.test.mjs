import assert from 'node:assert/strict'
import { join, resolve, sep } from 'node:path'
import { test } from 'node:test'
import { chromium } from 'playwright'

const url = 'https://ledgerline.test'

async function withBrowser(t) {
  const browser = await chromium.launch({
    channel: process.env.LEDGERLINE_BROWSER_CHANNEL || undefined,
  })
  t.after(() => browser.close())
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    acceptDownloads: true,
  })
  const root = resolve('dist')
  await page.route(url + '/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname
    const target = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname))
    if (!target.startsWith(root + sep)) return route.abort()
    return route.fulfill({ path: target })
  })
  return page
}

test('desktop and mobile preserve the offline ledger, evidence, edit, review and saved-run workflow', async (t) => {
  const page = await withBrowser(t)
  const consoleErrors = []
  page.on('pageerror', (error) => consoleErrors.push(error.message))
  const providerRequests = []
  page.on('request', (request) => {
    if (!request.url().startsWith(url)) providerRequests.push(request.url())
  })
  page.on('dialog', (dialog) => dialog.accept())
  await page.goto(url)
  await page.getByRole('button', { name: 'I am 13 or older' }).click()
  if (process.env.LEDGERLINE_SCREENSHOTS) {
    await page.screenshot({
      path: join(process.env.LEDGERLINE_SCREENSHOTS, 'ledgerline-desktop.png'),
    })
  }
  await page.getByRole('button', { name: 'Analyze meeting' }).click()
  await page.getByRole('button', { name: 'Actions', exact: true }).click()
  await page.locator('.claim-button').first().click()
  await page.locator('.evidence-quote').first().waitFor()
  await page.getByLabel('Owners', { exact: true }).fill('Review Owner')
  await page.getByRole('button', { name: 'Save correction' }).click()
  await page.getByRole('button', { name: 'Approve', exact: true }).click()
  await page.getByRole('button', { name: 'Save locally' }).click()
  await page.getByRole('status').filter({ hasText: 'Meeting saved on this device' }).waitFor()
  await page.getByText('Export meeting ledger', { exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'CSV', exact: true }).click()
  assert.match((await download).suggestedFilename(), /^ledgerline.*\.csv$/)
  await page.getByRole('button', { name: 'Meetings', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Select for export' }).check()
  const batch = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export selected meetings (1)' }).click()
  assert.equal((await batch).suggestedFilename(), 'ledgerline-meetings.json')
  await page.getByRole('button', { name: 'Software sprint sync', exact: true }).click()
  await page.getByRole('button', { name: 'Actions', exact: true }).click()
  await page.locator('.claim-button').first().click()
  assert.equal(await page.getByLabel('Owners', { exact: true }).inputValue(), 'Review Owner')
  await page.getByRole('button', { name: 'Experiment Lab', exact: true }).click()
  await page.getByRole('button', { name: 'Compare strategies' }).click()
  await page.locator('.lab-card').nth(1).waitFor()
  assert.match(await page.locator('.lab-card').first().innerText(), /Stored output/)
  await page.getByRole('button', { name: 'Meetings', exact: true }).click()
  await page.getByRole('button', { name: 'New meeting', exact: true }).click()
  await page.getByLabel('Meeting title').fill('New client meeting')
  await page.getByRole('button', { name: 'Analyze meeting' }).click()
  await page.getByRole('alert').filter({ hasText: 'Add at least 40 characters' }).waitFor()
  await page.getByLabel('Built-in sample').selectOption('sprint')
  await page.getByRole('button', { name: 'Analyze meeting' }).click()
  await page.locator('.claim-button').first().waitFor()
  await page.setViewportSize({ width: 390, height: 850 })
  await page.getByRole('button', { name: 'Source', exact: true }).click()
  await page.getByLabel('Meeting notes').waitFor()
  if (process.env.LEDGERLINE_SCREENSHOTS) {
    await page.screenshot({
      path: join(process.env.LEDGERLINE_SCREENSHOTS, 'ledgerline-mobile.png'),
    })
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  )
  assert.equal(overflow, false)
  assert.deepEqual(consoleErrors, [])
  assert.deepEqual(providerRequests, [])
})

test('live v3 requires consent, reports a provider error, and recovers with mocked audited evidence', async (t) => {
  const page = await withBrowser(t)
  let requests = 0
  let fail = true
  const quote = 'I will have a PR by Friday.'
  const wire = {
    id: 'c1',
    kind: 'action',
    text: 'Open the tax retry PR',
    commitment: 'confirmed',
    owners: ['Jordan Park'],
    deadline: 'by Friday',
    condition: '',
    dependencies: [],
    evidence: [],
  }
  await page.route('https://api.openai.com/**', async (route) => {
    requests++
    const messages = route.request().postDataJSON().messages
    const input = JSON.parse(messages[1].content)
    if (fail) return route.fulfill({ status: 503, json: { error: { message: 'test failure' } } })
    const turn = input.turns.find(({ text }) => text.includes(quote))
    const refs = [{ segment: turn.id, quote }]
    const candidate = { ...wire, evidence: refs }
    const supported = { verdict: 'supported', reason: 'The quoted speaker committed.', refs }
    const response = input.candidates
      ? {
          audits: [
            {
              id: 'c1',
              correction: candidate,
              contradictions: [],
              fields: {
                claim: supported,
                commitment: supported,
                owner: supported,
                deadline: supported,
                condition: supported,
              },
            },
          ],
        }
      : { claims: [candidate] }
    return route.fulfill({
      json: { model: 'mock-v3', choices: [{ message: { content: JSON.stringify(response) } }] },
    })
  })
  await page.goto(url)
  await page.getByRole('button', { name: 'I am 13 or older' }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  assert.equal(await page.getByLabel('Provider', { exact: true }).inputValue(), 'gemini')
  assert.equal(await page.getByLabel('Model identifier').inputValue(), 'gemini-3.6-flash')
  await page.getByLabel('Provider', { exact: true }).selectOption('openai')
  await page.getByLabel('API key', { exact: true }).fill('local-mock-token')
  await page.getByRole('button', { name: 'Workspace', exact: true }).click()
  await page.getByRole('button', { name: 'Live model', exact: true }).click()
  assert.equal(await page.getByLabel('Strategy').inputValue(), 'v2')
  await page.getByLabel('Strategy').selectOption('v3')
  const analyze = page.getByRole('button', { name: 'Analyze meeting' })
  assert.equal(await analyze.isDisabled(), true)
  assert.equal(requests, 0)
  await page.getByRole('checkbox', { name: /Allow this run/ }).check()
  await analyze.click()
  await page.getByRole('alert').filter({ hasText: 'HTTP 503' }).waitFor()
  assert.equal(requests, 1)
  assert.equal(await analyze.isDisabled(), true)
  fail = false
  await page.getByRole('checkbox', { name: /Allow this run/ }).check()
  await analyze.click()
  await page.getByRole('button', { name: 'Open the tax retry PR' }).waitFor()
  assert.equal(requests, 3)
  await page.getByRole('button', { name: 'Open the tax retry PR' }).click()
  await page.locator('.source-turns mark').filter({ hasText: quote }).waitFor()
  assert.equal(
    await page.evaluate(() => JSON.stringify(localStorage).includes('local-mock-token')),
    false,
  )
})

test('the production CSP blocks inline script and transcript text is rendered literally', async (t) => {
  const page = await withBrowser(t)
  await page.goto(url)
  await page.getByRole('button', { name: 'I am 13 or older' }).click()
  const blocked = page.evaluate(
    () =>
      new Promise((resolve) => {
        document.addEventListener('securitypolicyviolation', (event) => resolve(event.blockedURI), {
          once: true,
        })
        const script = document.createElement('script')
        script.textContent = 'window.untrustedInlineScript = true'
        document.body.append(script)
        setTimeout(() => resolve('no violation reported'), 1000)
      }),
  )
  assert.equal(await blocked, 'inline')
  assert.equal(await page.evaluate(() => window.untrustedInlineScript), undefined)
  const source = '<img src=x onerror="window.transcriptExecuted = true">'
  await page.getByLabel('Meeting notes').fill(source)
  await page.getByRole('button', { name: 'Read', exact: true }).click()
  await page.locator('.source-turns').getByText(source, { exact: true }).waitFor()
  assert.equal(await page.locator('.source-turns img').count(), 0)
})
