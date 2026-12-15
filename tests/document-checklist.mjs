import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto((process.env.TEST_URL || 'http://localhost:5173') + '/?workspace=sample#cases')
  await page.getByLabel('Filter records').selectOption('CAS issued')
  await page.locator('tbody .rowbtn').first().click()
  await page.getByRole('button', { name: 'Set visa document requirements', exact: true }).click()
  const form = page.locator('dialog').last()
  await form.getByLabel('Using funds held by a parent or legal guardian').check()
  await form.getByLabel('Applicant will be under 18 at visa application').check()
  await form.getByLabel('Review confirmation').selectOption({ index: 1 })
  await form.getByRole('button', { name: 'Set visa document requirements', exact: true }).click()
  await page.getByRole('button', { name: 'Documents', exact: true }).click()
  const visa = page
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: 'Visa requirements (4)' }) })
  await visa.getByText('Consent to use parental funds', { exact: true }).waitFor()
  assert.equal(await visa.locator('.docrow').count(), 4)
  assert.equal(await visa.getByText('Approved-clinic TB certificate', { exact: true }).count(), 0)
  await page.getByRole('button', { name: 'Set visa document requirements', exact: true }).click()
  assert.equal(
    await page
      .locator('dialog')
      .last()
      .getByLabel('Using funds held by a parent or legal guardian')
      .isChecked(),
    true,
  )
  console.log('Passed mobile visa checklist configuration, deduplication, persistence and display.')
} finally {
  await browser.close()
}
