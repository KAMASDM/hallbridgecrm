import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await p.goto((process.env.TEST_URL || 'http://localhost:5173') + '/?workspace=sample#cases')
  await p.getByLabel('Filter records').selectOption('Submitted')
  await p.getByRole('button', { name: 'Stage board' }).click()
  const card = p.locator('.journeycol article').first()
  const name = await card.locator('.rowbtn').innerText()
  await card.locator('select').selectOption('assess')
  let dialog = p.locator('dialog').last()
  await dialog.getByLabel('Assessment notes').fill('Review opened')
  await dialog.getByLabel('Internal handover note').fill('Confirm final transcript on handover')
  await dialog.getByRole('button', { name: 'Begin assessment', exact: true }).click()
  await p.getByLabel('Filter records').selectOption('Assessment')
  await p.locator('.journeyboard').getByRole('button', { name, exact: true }).first().click()
  await p.getByRole('button', { name: 'Internal notes', exact: true }).click()
  await p.getByText('Confirm final transcript on handover', { exact: true }).waitFor()
  await p.getByRole('button', { name: 'Reply', exact: true }).first().click()
  dialog = p.locator('dialog').last()
  await dialog.getByLabel('Internal note').fill('Transcript checked')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await p.getByText('Transcript checked', { exact: true }).waitFor()
  await p.getByRole('button', { name: 'Admission estimate', exact: true }).click()
  await p.getByRole('button', { name: 'Review entry profile' }).click()
  dialog = p.locator('dialog').last()
  await dialog
    .getByLabel('Assessment against published entry requirements')
    .selectOption('Meets published requirements')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await p.getByText('Entry review · Meets published requirements').waitFor()
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.getByRole('button', { name: '← Applications', exact: true }).click()
  await p.getByRole('button', { name: 'Open navigation' }).click()
  await p.locator('nav').getByRole('button', { name: 'Course master', exact: true }).click()
  await p.getByRole('button', { name: 'New programme', exact: true }).waitFor()
  await p.getByRole('button', { name: 'Use YSJ Computer Science MSc' }).click()
  dialog = p.locator('dialog').last()
  assert.match(
    await dialog.getByLabel('Official university course URL').inputValue(),
    /yorksj.ac.uk/,
  )
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await p.getByRole('button', { name: 'Create another intake' }).click()
  dialog = p.locator('dialog').last()
  assert.equal(await dialog.getByLabel('Intake', { exact: true }).inputValue(), '')
  console.log(
    'Passed mobile board transition, handover thread, entry review, programme creation and intake copy.',
  )
} finally {
  await browser.close()
}
