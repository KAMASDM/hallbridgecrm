import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto((process.env.TEST_URL || 'http://localhost:5173') + '/?workspace=sample#cases')
  await page.getByLabel('Filter records').selectOption('Draft')
  await page.locator('tbody .rowbtn').first().click()
  await page.getByRole('button', { name: 'Documents', exact: true }).click()
  const drop = page.locator('.desk-drop')
  const pdfPage = await browser.newPage()
  await pdfPage.setContent('<h1>Statement of Purpose</h1><p>I would like to study overseas.</p>')
  const pdf = await pdfPage.pdf()
  await pdfPage.close()
  await drop.evaluate(async (el, pdf) => {
    const transfer = new DataTransfer()
    const canvas = document.createElement('canvas')
    canvas.width = 750
    canvas.height = 150
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, 750, 150)
    ctx.fillStyle = 'black'
    ctx.font = 'bold 64px Arial'
    ctx.fillText('IELTS Academic', 40, 96)
    const image = await new Promise((resolve) => canvas.toBlob(resolve))
    transfer.items.add(new File([image], 'scan-001.png', { type: 'image/png' }))
    transfer.items.add(
      new File([Uint8Array.from(pdf)], 'scan-002.pdf', { type: 'application/pdf' }),
    )
    transfer.items.add(new File(['Example'], 'Passport.txt', { type: 'text/plain' }))
    transfer.items.add(new File(['Other attachment'], 'item.txt', { type: 'text/plain' }))
    el.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: transfer }))
  }, Array.from(pdf))
  for (const [file, type] of [
    ['scan-001.png', 'English language evidence'],
    ['scan-002.pdf', 'Statement of purpose'],
    ['Passport.txt', 'Passport'],
  ]) {
    await page.waitForFunction(
      ([name, value]) =>
        document.querySelector('[aria-label="Category for ' + name + '"]')?.value === value,
      [file, type],
      { timeout: 60000 },
    )
  }
  const other = page.getByLabel('Category for item.txt')
  await other.selectOption('CV')
  for (const [file, selector] of [
    ['scan-001.png', 'img'],
    ['scan-002.pdf', 'canvas'],
    ['item.txt', 'pre'],
  ]) {
    await page.getByRole('button', { name: 'Preview ' + file, exact: true }).click()
    const preview = page.getByRole('dialog', { name: 'Document preview' })
    await preview.locator(selector).waitFor()
    if (selector === 'pre')
      assert.equal(await preview.locator('pre').innerText(), 'Other attachment')
    await preview.getByRole('button', { name: 'Close dialog' }).click()
  }
  assert.equal(await other.inputValue(), 'CV')
  await page.getByRole('button', { name: 'File 4 documents', exact: true }).click()
  await page.getByText('4 processed', { exact: true }).waitFor()
  assert.equal(await page.locator('.desk-file').filter({ hasText: 'Filed' }).count(), 4)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.reload()
  await page.getByRole('button', { name: 'Documents', exact: true }).click()
  const category = page
    .locator('.document-library details')
    .filter({ hasText: 'scan-001.png' })
    .first()
  await category.waitFor()
  if (!(await category.evaluate((el) => el.open))) await category.locator('summary').click()
  await category.getByRole('button', { name: /Version \d+ · scan-001\.png/ }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Passed mobile multi-file drop, OCR, PDF recognition, filename recognition, manual selection, filing and reload.',
  )
} finally {
  await browser.close()
}
