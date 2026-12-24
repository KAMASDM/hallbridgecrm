import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

const origin = process.env.TEST_URL || 'http://localhost:5187'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1900, height: 1000 } })
  await page.goto(origin + '/?workspace=sample')
  const position = async (name) => {
    const heading = page.getByRole('heading', { name, exact: true })
    await heading.waitFor()
    return heading.boundingBox()
  }
  const notice = await position('Partner noticeboard')
  const apps = await position('Recent applications')
  const graph = await position('Application volume')
  assert.equal(await page.getByRole('heading', { name: 'Recent enquiries' }).count(), 0)
  assert.ok(notice.y < apps.y && apps.y < graph.y)
  await page.setViewportSize({ width: 390, height: 844 })
  assert.ok((await position('Recent applications')).y < (await position('Application volume')).y)
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto(origin + '/?workspace=sample&preview=sara%40example.test#chat')
  await page.getByLabel('Message', { exact: true }).fill('Demo agent-view update')
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await page.locator('.chatfeed').getByText('Demo agent-view update').waitFor()
  await page.getByRole('button', { name: 'Exit preview' }).first().click()
  await page.locator('nav').getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByText('Audit log', { exact: true }).first().click()
  await page.getByRole('button', { name: /^Agent view \d/ }).click()
  const row = page.getByRole('row').filter({ hasText: 'Agent view · chat · send' })
  for (const value of ['Maya Shah', 'maya@example.test', 'sara@example.test', 'Northstar Overseas'])
    assert.ok((await row.innerText()).includes(value))
  assert.match(await row.locator('[data-col="created"]').innerText(), /\d+:\d+/)
  console.log('Dashboard layout and end-to-end delegated write with visible attribution passed.')
} finally {
  await browser.close()
}
