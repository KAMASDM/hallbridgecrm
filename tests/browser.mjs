import assert from 'node:assert/strict'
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
  const options = form.getByLabel('Applied enquiry')
  assert.equal(await options.getByText('Kavya Bose', { exact: false }).count(), 0)
  await options.selectOption('applied-sample')
  await form.getByRole('checkbox').first().check()
  await form.getByRole('button', { name: 'Continue to documents' }).click()
  await page.getByText('Specific to this university application.', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Overview', exact: true }).last().click()
  await page.getByRole('button', { name: 'Edit draft', exact: true }).click()
  await page.locator('dialog').last().getByLabel('City', { exact: true }).fill('Ahmedabad')
  await page.locator('dialog').last().getByRole('button', { name: 'Save changes' }).click()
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
  await page.getByRole('button', { name: '← Applications' }).click()
  for (const link of [
    'Applications',
    'Direct enquiries',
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
  await page.locator('nav').getByRole('button', { name: 'Direct enquiries' }).click()
  await page.getByRole('button', { name: 'New enquiry', exact: true }).click()
  for (const [label, value] of Object.entries({
    'Student name': 'Mobile Enquiry',
    'Email address': 'mobile-enquiry@example.test',
    'Phone with country code': '+919123456789',
    'State or union territory': 'Maharashtra',
    City: 'Pune',
  }))
    await form.getByLabel(label, { exact: true }).fill(value)
  assert.equal(await form.getByLabel('Country of residence').inputValue(), 'India')
  await form.getByRole('button', { name: 'Continue to study plans' }).click()
  await form.getByLabel('Course interest', { exact: true }).fill('Management')
  await form.getByRole('button', { name: 'Back', exact: true }).click()
  assert.equal(
    await form.getByLabel('Student name', { exact: true }).inputValue(),
    'Mobile Enquiry',
  )
  await form.getByRole('button', { name: 'Continue to study plans' }).click()
  assert.equal(await form.getByLabel('Course interest', { exact: true }).inputValue(), 'Management')
  await form.getByRole('button', { name: 'Continue to follow-up' }).click()
  await form.getByLabel('Enquiry source', { exact: true }).fill('Visit')
  await form.getByLabel('Next action', { exact: true }).fill('Call')
  await form.getByLabel('Follow-up date', { exact: true }).fill('2027-01-04')
  await form.getByRole('button', { name: 'Create enquiry' }).click()
  await page.getByRole('button', { name: 'Update enquiry', exact: true }).click()
  await form.getByLabel('Enquiry stage').selectOption('Ready to apply')
  await form.getByLabel('Notes or closure reason').fill('Registered for university applications')
  await form.getByRole('button', { name: 'Save changes' }).click()
  await page.getByRole('dialog', { name: 'Update enquiry' }).waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Close dialog' }).click()
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.locator('nav').getByRole('button', { name: 'Applications', exact: true }).click()
  await page.getByRole('button', { name: 'New application', exact: true }).click()
  assert.equal(
    await form
      .getByLabel('Applied enquiry')
      .getByRole('option', { name: /Mobile Enquiry/ })
      .count(),
    0,
  )
  await form.getByRole('button', { name: 'Process a ready enquiry' }).click()
  const ready = form.getByLabel('Ready enquiry')
  await ready.selectOption(
    await ready.getByRole('option', { name: /Mobile Enquiry/ }).getAttribute('value'),
  )
  await form.getByRole('button', { name: 'Mark as Applied and continue' }).click()
  await form.getByLabel('Applied enquiry').waitFor()
  assert.match(
    await form.getByLabel('Applied enquiry').locator('option:checked').textContent(),
    /Mobile Enquiry/,
  )
  const programmes = form.getByRole('checkbox')
  await form.getByLabel('Search programmes').fill('no such programme')
  await form.getByText('No programmes match these filters.').waitFor()
  await form.getByLabel('Search programmes').fill('')
  await programmes.nth(0).check()
  await programmes.nth(1).check()
  await form.getByRole('button', { name: 'Continue to documents' }).click()
  await page.getByRole('heading', { name: 'Mobile Enquiry', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Documents', exact: true }).click()
  await page.getByText('Specific to this university application.', { exact: true }).waitFor()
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
