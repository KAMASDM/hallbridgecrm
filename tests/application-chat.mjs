import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  page.setDefaultTimeout(15000)
  await page.addInitScript(() => sessionStorage.setItem('hb-user', 'dev@example.test'))
  await page.goto((process.env.TEST_URL || 'http://127.0.0.1:4188') + '/?workspace=sample#chat')
  await page.locator('.chatcontext select option').nth(1).waitFor({ state: 'attached' })
  const selector = page.locator('.chatcontext select')
  await selector.selectOption({ index: 1 })
  const caseId = await selector.inputValue()
  const initialVersions = await page.evaluate(
    (id) =>
      JSON.parse(localStorage.getItem('hallbridge.sample.v1')).cases.find((c) => c.id === id).docs
        .Passport.versions.length,
    caseId,
  )
  await page.getByRole('button', { name: 'Application forms' }).click()
  await page.getByRole('combobox', { name: 'Application form', exact: true }).selectOption('upload')
  await page.getByRole('button', { name: 'Post form for a colleague' }).click()
  await page.getByRole('button', { name: 'Fill in form' }).click()
  const inline = page.locator('article .chatinline')
  await inline.getByLabel('Document', { exact: true }).selectOption('Passport')
  await inline.locator('input[type=file]').setInputFiles({
    name: 'sample-passport.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Sample application evidence'),
  })
  await inline.getByRole('button', { name: 'Confirm upload application document' }).click()
  const feed = page.locator('.chatfeed')
  await feed.getByRole('button', { name: 'sample-passport.txt' }).waitFor()
  await page.getByRole('button', { name: 'Share existing document' }).click()
  const versions = page.getByLabel('Document version')
  const uploaded = await versions
    .locator('option')
    .evaluateAll(
      (options) => options.find((o) => o.textContent.includes('sample-passport.txt'))?.value,
    )
  assert.ok(uploaded)
  await versions.selectOption(uploaded)
  await page.getByRole('button', { name: 'Share version' }).click()
  const shared = feed
    .locator('article')
    .filter({ has: page.getByRole('button', { name: 'sample-passport.txt' }) })
    .last()
  await page.waitForFunction(
    () => Array.from(document.querySelectorAll('.chatfeed .chatattachment')).length === 2,
  )
  await shared.getByRole('button', { name: 'Edit tags' }).click()
  await shared.getByLabel('Tags, separated by commas').fill('passport, admissions')
  await shared.getByRole('button', { name: 'Save tags' }).click()
  await shared.getByText('#passport', { exact: true }).waitFor()
  await shared.getByRole('button', { name: 'Pin document' }).click()
  await page.getByText('Pinned documents (1)').click()
  const panel = page.locator('.chatpins')
  await panel.getByText('#passport').waitFor()
  const dl = page.waitForEvent('download')
  await panel.getByRole('button', { name: 'sample-passport.txt' }).click()
  assert.equal((await dl).suggestedFilename(), 'sample-passport.txt')
  const count = await page.evaluate(
    (id) =>
      JSON.parse(localStorage.getItem('hallbridge.sample.v1')).cases.find((c) => c.id === id).docs
        .Passport.versions.length,
    caseId,
  )
  assert.equal(count, initialVersions + 1)
  await selector.selectOption('')
  assert.equal(await page.locator('.chatpins').count(), 0)
  await page.goto(
    (process.env.TEST_URL || 'http://127.0.0.1:4188') + '/?workspace=sample#student/' + caseId,
  )
  await page.getByRole('button', { name: 'Application chat', exact: true }).click()
  await page.getByText('Pinned documents (1)').waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  console.log(
    'Posted and completed a chat form, shared one stored version, tagged, pinned and downloaded it from the student conversation.',
  )
} finally {
  await browser.close()
}
