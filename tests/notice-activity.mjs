import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const context = await browser.newContext()
  const url = (process.env.TEST_URL || 'http://localhost:5187') + '/?workspace=sample'
  const page = await context.newPage()
  await page.goto(url)
  await page.getByRole('button', { name: 'Post a notice' }).click()
  const form = page.locator('dialog').last()
  await form.getByLabel('Headline', { exact: true }).fill('Updated intake dates')
  await form.getByLabel('Message', { exact: true }).fill('Please review the attached dates.')
  await form.getByLabel('Audience', { exact: true }).selectOption('all')
  await form
    .getByLabel('Attachment', { exact: true })
    .setInputFiles({ name: 'dates.txt', mimeType: 'text/plain', buffer: Buffer.from('New dates') })
  await form.getByRole('button', { name: 'Save changes' }).click()
  const notice = page.locator('.notice-row').filter({ hasText: 'Updated intake dates' }).first()
  await notice.getByRole('button', { name: 'See details' }).click()
  const details = page.getByRole('dialog', { name: 'Notice activity' })
  await details.getByText('No activity recorded yet.').first().waitFor()
  await details.getByRole('button', { name: 'Close dialog' }).click()
  const agent = await context.newPage()
  await agent.addInitScript(() => sessionStorage.setItem('hb-user', 'sara@example.test'))
  await agent.goto(url)
  await agent.getByRole('button', { name: /Updated intake dates/ }).click()
  assert.equal(await agent.getByRole('button', { name: 'See details' }).count(), 0)
  const downloaded = agent.waitForEvent('download')
  await agent.getByRole('button', { name: 'Download dates.txt' }).click()
  assert.equal((await downloaded).suggestedFilename(), 'dates.txt')
  await notice.getByRole('button', { name: 'See details' }).click()
  const receipt = details.getByRole('row').filter({ hasText: 'sara@example.test' })
  await receipt.waitFor()
  for (const cell of (await receipt.getByRole('cell').all()).slice(1))
    assert.match(await cell.innerText(), /\d+:\d+/)
  await details.getByRole('heading', { name: 'Northstar Overseas' }).waitFor()
  console.log(
    'Verified admin-only notice details, automatic read, attachment download and broadcast activity.',
  )
} finally {
  await browser.close()
}
