import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const url = process.env.TEST_URL || 'http://localhost:5173',
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
try {
  for (const width of [360, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    for (const route of [
      'home',
      'cases',
      'leads',
      'tasks',
      'agencies',
      'messages',
      'reports',
      'hr',
      'access',
      'settings',
    ]) {
      await page.goto(url + '/?workspace=sample#' + route)
      await page.locator('h1').waitFor()
      await page.evaluate(() => document.fonts.ready)
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Viewport overflow in ' + route + ' at ' + width,
      )
    }
    assert.deepEqual(errors, [])
    await page.close()
    console.log('All ten workspaces fit at ' + width + 'px')
  }
} finally {
  await browser.close()
}
