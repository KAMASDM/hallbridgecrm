import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { unzipSync, strFromU8 } from 'fflate'
import { chromium } from '@playwright/test'
const url = process.env.TEST_URL || 'http://localhost:5173'
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
  headless: true,
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    if (window === window.top) sessionStorage.setItem('hb-mode', 'sample')
  })
  await page.goto(url)
  await page.getByRole('heading', { name: 'Admissions overview.' }).waitFor()
  await page.getByRole('button', { name: 'New application', exact: true }).click()
  const form = page.locator('dialog').last()
  async function newStudent(name, passport) {
    for (const [label, value] of [
      ['Student name', name],
      ['Country of residence', 'India'],
      ['Email address', passport + '@example.test'],
      ['Passport number', passport],
      ['Place of Issue', 'Delhi'],
    ])
      await form.getByLabel(label, { exact: true }).fill(value)
    await form.getByLabel('Course and intake', { exact: true }).selectOption('cr0')
    await form.getByRole('button', { name: 'Create application', exact: true }).click()
    await page.getByRole('heading', { name, exact: true }).waitFor()
  }
  await newStudent('Desktop Student', 'TEST001')
  await page.getByRole('button', { name: 'Edit student details', exact: true }).click()
  await page.locator('dialog').last().getByLabel('City', { exact: true }).fill('Ahmedabad')
  await form.getByLabel('Contact permission', { exact: true }).selectOption('Email only')
  await page.locator('dialog').last().getByRole('button', { name: 'Save changes' }).click()
  await page.getByRole('button', { name: 'Actions', exact: true }).click()
  await page.getByRole('button', { name: 'Upload document', exact: true }).click()
  await page
    .locator('dialog')
    .last()
    .getByLabel('Document', { exact: true })
    .selectOption('Passport')
  await page.getByLabel('Document file', { exact: true }).setInputFiles({
    name: 'proof.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('private evidence'),
  })
  await page.locator('dialog').last().getByRole('button', { name: 'Upload document' }).click()
  await page.getByRole('button', { name: 'Documents', exact: true }).click()
  await page.getByRole('button', { name: 'Version 1 · proof.txt' }).waitFor()
  await page.getByRole('button', { name: 'Upload Passport', exact: true }).click()
  await form.getByLabel('Document file').setInputFiles({
    name: 'replacement.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('replacement evidence'),
  })
  await form.getByRole('button', { name: 'Save file' }).click()
  await page.getByRole('button', { name: 'Version 2 · replacement.txt' }).waitFor()
  await page.getByRole('button', { name: 'Version 1 · proof.txt' }).waitFor()
  const zipReady = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download all documents' }).click()
  const archive = await zipReady
  assert.match(archive.suggestedFilename(), /-documents\.zip$/)
  const entries = unzipSync(await readFile(await archive.path()))
  assert.deepEqual(
    Object.values(entries)
      .map((str) => strFromU8(str))
      .sort(),
    ['private evidence', 'replacement evidence'],
  )
  const fileReady = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Version 1 · proof.txt' }).click()
  assert.equal((await fileReady).suggestedFilename(), 'proof.txt')
  await page.getByRole('button', { name: 'Stages', exact: true }).click()
  await page.getByRole('button', { name: 'Record payment', exact: true }).click()
  assert.equal(await form.getByLabel('Verification', { exact: true }).count(), 0)
  await form.getByLabel('Amount (GBP)', { exact: true }).fill('900')
  await form.getByLabel('Payment reference').fill('desk-receipt')
  await form.getByLabel('Payment date').fill('2026-12-22')
  await form.getByRole('button', { name: 'Record payment' }).click()
  await page.getByText('£900.00 · Paid Less Than 50%', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Update payment status', exact: true }).click()
  await form.getByLabel('Amount (GBP)', { exact: true }).fill('6100')
  await form.getByRole('button', { name: 'Update payment status' }).click()
  await page.getByText('£6,100.00 · Paid 50% or Above', { exact: true }).waitFor()
  await page.getByRole('button', { name: '← Applications' }).click()
  await page.locator('nav').getByRole('button', { name: 'Hallbridge stage dashboard' }).click()
  const source = page.getByLabel('Application source')
  const tally = async () =>
    Number((await page.getByText(/^\d+ applications$/).innerText()).split(' ')[0])
  const combined = await tally()
  await source.selectOption('Agent')
  const agents = await tally()
  await source.selectOption('Direct')
  assert.equal(agents + (await tally()), combined)
  await page.getByRole('button', { name: 'Application Received', exact: true }).click()
  await page.getByRole('button', { name: 'Desktop Student', exact: true }).waitFor()
  for (const link of [
    'Applications',
    'Work queue',
    'Partner agencies',
    'Communications',
    'Reports',
    'People & HR',
    'Roles & access',
    'Settings',
  ]) {
    await page
      .locator('nav')
      .getByRole('button', { name: link, exact: link !== 'Work queue' })
      .click()
    await page.waitForTimeout(90)
    assert.ok(await page.locator('h1').innerText())
  }
  await page.locator('nav').getByRole('button', { name: 'Communications' }).click()
  await page.getByRole('button', { name: 'Templates', exact: true }).click()
  assert.ok(await page.locator('iframe').count())
  await page.getByRole('button', { name: 'Compose message', exact: true }).click()
  await page.locator('dialog').getByLabel('Application', { exact: true }).selectOption({ index: 1 })
  await page.getByRole('button', { name: 'Queue communication' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.locator('nav').getByRole('button', { name: 'Applications', exact: true }).click()
  await page.getByRole('button', { name: 'New application', exact: true }).click()
  await newStudent('Mobile Student', 'TEST002')
  await page.getByRole('button', { name: 'Documents', exact: true }).click()
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.getByRole('button', { name: '← Applications' }).click()
  await page.getByRole('button', { name: 'Account', exact: true }).click()
  await page.getByLabel('Sample role').selectOption('sara@example.test')
  await page.getByRole('heading', { name: 'Admissions overview.' }).waitFor()
  assert.equal(await page.locator('nav').getByRole('button', { name: 'People & HR' }).count(), 0)
  await page.locator('nav').getByRole('button', { name: 'Roles & access' }).click()
  await page.getByRole('button', { name: 'Roles', exact: true }).click()
  await page.getByRole('button', { name: 'New role' }).click()
  await page.getByLabel('Role name').fill('Case reader')
  await page.getByLabel('View applications', { exact: true }).check()
  assert.equal(await page.getByLabel('Manage HR and payroll').count(), 0)
  await page.getByRole('button', { name: 'Create role' }).click()
  await page.getByRole('heading', { name: 'Case reader' }).waitFor()
  await page.getByRole('button', { name: 'Close dialog' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.locator('nav').getByRole('button', { name: 'Overview' }).click()
  await page.getByRole('heading', { name: 'Admissions overview.' }).waitFor()
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'Mobile viewport overflows',
  )
  assert.deepEqual(errors, [])
  console.log(
    'Passed desktop and mobile browser workflows: new draft, edit, file upload, navigation, message queue, agency role creation and mobile layout.',
  )
} finally {
  await browser.close()
}
