import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
const root = process.env.TEST_URL || 'http://127.0.0.1:4188'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 360, height: 800 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(root + '/?workspace=sample#home')
  await p.getByRole('button', { name: 'My role guide' }).click()
  const guide = p.getByRole('region', { name: 'Role guide' })
  await guide.getByRole('button', { name: 'Reports guide step' }).click()
  await guide.getByRole('button', { name: 'Open Reports', exact: true }).click()
  await p.getByRole('figure').first().waitFor()
  await p.getByRole('button', { name: 'YSJ partner report', exact: true }).click()
  await p.getByRole('heading', { name: 'Intake and campus', exact: true }).waitFor()
  await p.getByRole('figure').first().getByLabel('Measure').selectOption('Enrolled')
  await p.getByText('Filter report and choose breakdown', { exact: true }).click()
  await p.getByLabel('Breakdown').selectOption('campus')
  await p.getByRole('figure').first().waitFor()
  await p.getByRole('button', { name: 'Account', exact: true }).click()
  await p.getByLabel('Sample role').selectOption('sara@example.test')
  await p.getByRole('button', { name: 'My role guide' }).click()
  assert.equal(await guide.getByRole('button', { name: 'People & HR guide step' }).count(), 0)
  await guide.getByRole('button', { name: 'Close guide' }).click()
  await p
    .getByRole('navigation', { name: 'Quick navigation' })
    .getByRole('button', { name: 'Students' })
    .click()
  await p
    .getByRole('navigation', { name: 'Quick navigation' })
    .getByRole('button', { name: 'Home' })
    .click()
  await p.getByText('Need a hand?', { exact: true }).waitFor({ timeout: 15000 })
  await p.getByRole('button', { name: 'Open my guide' }).click()
  await guide.getByLabel('Navigation hints').uncheck()
  assert.equal(await guide.getByLabel('Navigation hints').isChecked(), false)
  await guide.getByRole('button', { name: 'Applications guide step' }).click()
  await guide.getByRole('button', { name: 'Open Applications', exact: true }).click()
  await p.locator('tbody .rowbtn').first().click()
  await p.locator('.journeycoach').waitFor()
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log(
    'Role-filtered guides, navigation hints, agency journey and YSJ charts passed on mobile.',
  )
} finally {
  await browser.close()
}
