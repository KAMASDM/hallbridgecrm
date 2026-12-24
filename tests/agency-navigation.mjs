import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

const origin = process.env.TEST_URL || 'http://localhost:5187'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  await page.goto(origin + '/?workspace=sample')
  await page.getByRole('heading', { name: 'Admissions overview.' }).waitFor()
  const nav = page.getByRole('navigation', { name: 'Main', exact: true })
  const labels = () => nav.locator('button > span:first-of-type').allTextContents()
  const base = ['Overview', 'Applications', 'Work queue', 'Communications', 'Agency chat']
  for (const [email, expected] of [
    ['dev@example.test', [...base, 'Help & tutorials']],
    ['sara@example.test', [...base, 'Reports', 'My agency', 'Roles & access', 'Help & tutorials']],
  ]) {
    await page.evaluate((email) => sessionStorage.setItem('hb-user', email), email)
    await page.reload()
    await nav.getByRole('button', { name: 'Applications', exact: true }).waitFor()
    assert.deepEqual(await labels(), expected)
  }
  await nav.getByRole('button', { name: 'My agency' }).click()
  await page.getByRole('heading', { name: 'My agency.' }).waitFor()
  await page.evaluate(() => {
    const key = 'hallbridge.sample.v1'
    const data = JSON.parse(localStorage.getItem(key))
    data.agencies.find((g) => g.id === 'north').allowedRights = ['admissions']
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.goto(origin + '/?workspace=sample#pipeline')
  await page.reload()
  await page.getByRole('heading', { name: 'Admissions overview.' }).waitFor()
  assert.deepEqual(await labels(), ['Overview', 'Applications', 'Help & tutorials'])
  assert.match(await page.title(), /^Overview/)
  await page.getByRole('button', { name: /Search workspace/ }).click()
  const search = page.getByRole('dialog', { name: 'Search' })
  assert.equal(await search.getByText('Reports', { exact: true }).count(), 0)
  await search.getByRole('button', { name: 'Close dialog' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  const quick = page.getByRole('navigation', { name: 'Quick navigation' })
  await quick.getByRole('button', { name: 'Students' }).waitFor()
  assert.equal(await quick.getByRole('button', { name: /Tasks|Inbox/ }).count(), 0)
  await quick.getByRole('button', { name: 'More' }).click()
  const more = page.getByRole('dialog', { name: 'More options' })
  assert.deepEqual(await more.locator('section > button.listline span').allTextContents(), [
    'Overview',
    'Applications',
    'Help & tutorials',
  ])
  console.log(
    'Verified agency adviser, administrator and capped permissions in desktop and mobile menus, search and direct navigation.',
  )
} finally {
  await browser.close()
}
