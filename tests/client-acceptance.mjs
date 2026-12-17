import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { samplePeople, SAMPLE_KEY } from '../src/sample.js'

const url = (process.env.TEST_URL || 'http://127.0.0.1:4199') + '/?workspace=sample'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const reviewer = await browser.newContext()
  const independent = await browser.newContext()
  const p = await reviewer.newPage(),
    other = await independent.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const records = (page) =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAMPLE_KEY)
  await Promise.all([p.goto(url), other.goto(url)])
  await Promise.all([
    p.locator('aside .profile').waitFor(),
    other.locator('aside .profile').waitFor(),
  ])
  const initial = await records(p)
  for (const role of samplePeople) {
    await p.locator('aside .profile').click()
    await p.getByLabel('Sample role').selectOption(role.id)
    await p.getByLabel('Sample role').waitFor({ state: 'hidden' })
    await p.locator('aside .profile').filter({ hasText: role.name }).waitFor()
    const nav = p.locator('aside nav button')
    for (let i = 0; i < (await nav.count()); i++) {
      await nav.nth(i).click()
      const tabs = p.locator('.areaTabs button')
      for (let j = 0; j < (await tabs.count()); j++) {
        await tabs.nth(j).click()
        await p.locator('.areaTabs button.on').waitFor()
      }
    }
  }
  await p.locator('aside .profile').click()
  await p.getByLabel('Sample role').selectOption(samplePeople[0].id)
  const r = initial.cases.find((c) => c.stage === 'Submitted')
  await p.goto(url + '#student/' + r.id + '/documents')
  await p.getByRole('button', { name: 'Documents', exact: true }).click()
  const link = p.getByRole('button', { name: /Version 1 · Passport - practice.txt/ }).first()
  const downloading = p.waitForEvent('download')
  await link.click()
  const dl = await downloading
  assert.match(await readFile(await dl.path(), 'utf8'), /Synthetic evidence/)
  await p.locator('aside .profile').click()
  const clear = p.getByRole('button', { name: 'Clear practice records' })
  p.once('dialog', (d) => d.dismiss())
  await clear.click()
  assert.equal((await records(p)).cases.length, initial.cases.length)
  p.once('dialog', (d) => d.accept())
  await Promise.all([p.waitForEvent('domcontentloaded'), clear.click()])
  await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).cases.length === 0, SAMPLE_KEY)
  await p.reload()
  await p.locator('aside .profile').waitFor()
  const cleared = await records(p)
  assert.deepEqual(cleared.courses, initial.courses)
  assert.equal(cleared.leads.length + cleared.messages.length + cleared.employeeDocs.length, 0)
  assert.equal((await records(other)).cases.length, initial.cases.length)
  await p.locator('aside .profile').click()
  p.once('dialog', (d) => d.accept())
  await Promise.all([
    p.waitForEvent('domcontentloaded'),
    p.getByRole('button', { name: 'Restore practice scenarios' }).click(),
  ])
  await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).cases.length > 0, SAMPLE_KEY)
  assert.equal((await records(p)).cases.length, initial.cases.length)
  assert.deepEqual((await records(p)).courses, initial.courses)
  assert.deepEqual(errors, [])
  console.log(
    'All nine sample identities navigated their available modules and tabs. Evidence download, cancel, clear, reload, preservation, restore and independent browser isolation passed.',
  )
} finally {
  await browser.close()
}
