import { chromium, webkit } from '@playwright/test'
import assert from 'node:assert/strict'

const base = process.env.TEST_URL || 'http://localhost:5173'
const browser =
  process.env.TEST_BROWSER === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base + '/?workspace=sample#home')
  await page.locator('aside nav').getByRole('button', { name: 'Direct enquiries' }).click()
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await page.getByRole('menuitem', { name: /New enquiry/ }).click()
  const name = page.getByLabel('Student name', { exact: true })
  await name.fill('Unsaved practice enquiry')
  const reports = async () => {
    await page.keyboard.press('Control+k')
    await page
      .getByRole('combobox', { name: 'Search names, references and courses' })
      .fill('Reports')
    await page.getByRole('option', { name: 'Reports', exact: true }).click()
  }
  const confirm = page.getByRole('alertdialog', { name: 'Unsaved changes' })
  await reports()
  await confirm.getByRole('button', { name: 'Keep editing' }).click()
  assert.equal(await name.inputValue(), 'Unsaved practice enquiry')
  await page.evaluate(() => history.back())
  await confirm.getByRole('button', { name: 'Keep editing' }).click()
  await page.waitForURL(/#leads$/)
  assert.equal(await name.inputValue(), 'Unsaved practice enquiry')
  await page.evaluate(() => history.back())
  await confirm.getByRole('button', { name: 'Discard', exact: true }).click()
  await page.waitForFunction(
    () => location.hash === '#home' && !document.querySelector('dialog[open]'),
  )
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await page.getByRole('menuitem', { name: /New enquiry/ }).click()
  await name.fill('Second unsaved enquiry')
  await reports()
  await confirm.getByRole('button', { name: 'Discard', exact: true }).click()
  await page.waitForURL(/#reports$/)
  await page.setViewportSize({ width: 390, height: 844 })
  const opener = page.getByRole('button', { name: 'Open navigation' })
  const drawer = page.getByRole('dialog', { name: 'Workspace navigation' })
  await opener.click()
  await drawer.waitFor()
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press('Tab')
    assert.ok(await drawer.evaluate((el) => el.contains(document.activeElement)))
  }
  await page.keyboard.press('Shift+Tab')
  assert.ok(await drawer.evaluate((el) => el.contains(document.activeElement)))
  await page.keyboard.press('Escape')
  await drawer.waitFor({ state: 'hidden' })
  assert.ok(await opener.evaluate((el) => el === document.activeElement))
  await opener.click()
  await drawer.getByRole('button', { name: 'Applications', exact: true }).click()
  await page.waitForURL(/#cases$/)
  await opener.click()
  await page.setViewportSize({ width: 1280, height: 800 })
  await drawer.waitFor({ state: 'hidden' })
  assert.equal(await page.locator('main').evaluate((el) => el.inert), false)
  assert.deepEqual(errors, [])
  console.log(
    'Drafts survive cancelled search and Back. Discard navigates. Mobile drawer contains focus, restores it, navigates and responds to resize.',
  )
} finally {
  await browser.close()
}
