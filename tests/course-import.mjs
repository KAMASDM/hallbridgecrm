import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import Papa from 'papaparse'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await p.goto((process.env.TEST_URL || 'http://localhost:5173') + '/?workspace=sample#courses')
  await p.getByRole('button', { name: 'Bulk upload courses' }).click()
  const dialog = p.getByRole('dialog')
  const waiting = p.waitForEvent('download')
  await dialog.getByRole('link', { name: 'Download sample CSV' }).click()
  const dl = await waiting
  const contents = await readFile(await dl.path(), 'utf8')
  const [header, row] = Papa.parse(contents.trim()).data
  const csv = async (entries) => {
    await dialog
      .getByLabel('Upload completed CSV')
      .setInputFiles({
        name: 'courses.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(Papa.unparse([header, ...entries])),
      })
  }
  await csv([row, row])
  await dialog.getByRole('button', { name: 'Import 1 course', exact: true }).click()
  await dialog.getByText('Created 1 · Skipped 1', { exact: true }).waitFor()
  row[header.indexOf('Academic entry and country equivalencies')] = 'Updated university requirement'
  await csv([row])
  await dialog.getByRole('button', { name: 'Import 1 course', exact: true }).click()
  await dialog.getByText('Updated 1', { exact: true }).waitFor()
  await csv([row])
  await dialog.getByText('Already in catalogue with the same details.').waitFor()
  assert.equal(await dialog.getByRole('button', { name: 'Import 0 courses' }).isDisabled(), true)
  console.log(
    'Verified mobile download, preview, create, duplicate skip, update and unchanged re-import.',
  )
} finally {
  await browser.close()
}
