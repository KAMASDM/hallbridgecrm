import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const url = (process.env.TEST_URL || 'http://127.0.0.1:4188') + '/?workspace=sample#chat'
  async function openAs(email) {
    const page = await context.newPage()
    await page.addInitScript((user) => sessionStorage.setItem('hb-user', user), email)
    await page.goto(url)
    return page
  }
  const sender = await openAs('dev@example.test')
  const bytes = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aN1cAAAAASUVORK5CYII=',
    'base64',
  )
  await sender.getByLabel('Message', { exact: true }).fill('Please review the attachment.')
  await sender
    .locator('input[type=file]')
    .setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: bytes })
  await sender.getByRole('button', { name: 'Send', exact: true }).click()
  await sender.locator('.chatfeed').getByText('Please review the attachment.').waitFor()
  const colleague = await openAs('sara@example.test')
  await colleague.getByRole('button', { name: 'View image' }).click()
  await colleague.waitForFunction(
    () => document.querySelector('.chatattachment img')?.naturalWidth === 1,
  )
  const downloading = colleague.waitForEvent('download')
  await colleague.getByRole('button', { name: 'sample.png' }).click()
  assert.equal((await downloading).suggestedFilename(), 'sample.png')
  await colleague.getByLabel('Message', { exact: true }).fill('Received.')
  await colleague.getByRole('button', { name: 'Send', exact: true }).click()
  await sender.bringToFront()
  await sender.locator('.chatfeed').getByText('Received.').waitFor()
  const admin = await openAs('maya@example.test')
  await admin.getByLabel('Agency room').selectOption('north')
  await admin.locator('.chatfeed').getByText('Received.').waitFor()
  assert.equal(await admin.getByLabel('Message', { exact: true }).count(), 0)
  await admin.getByLabel('Agency room').selectOption('atlas')
  await admin.getByText('No messages yet.').waitFor()
  assert.ok(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  console.log(
    'Agency conversation, attachment download and preview, polling, administrator room selection and mobile layout passed.',
  )
} finally {
  await browser.close()
}
