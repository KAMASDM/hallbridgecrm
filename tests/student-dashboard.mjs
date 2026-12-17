import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

const url = process.env.TEST_URL || 'http://127.0.0.1:4188'
const context = await chromium.launchPersistentContext('', {
  channel: 'chrome',
  headless: true,
  viewport: { width: 390, height: 844 },
})
try {
  const page = await context.newPage()
  await page.goto(url + '/?workspace=sample#cases')
  await page.locator('tbody .rowbtn').first().click()
  const dashboard = page.locator('.studentdashboard')
  await dashboard.waitFor()
  const address = page.url()
  assert.ok(address.includes('#student/'))
  const name = await dashboard.locator('h1').innerText()
  await page.reload()
  await dashboard.getByRole('heading', { name, exact: true }).waitFor()
  for (const tab of ['Stages', 'Actions', 'Documents', 'History', 'Internal notes', 'Tasks']) {
    await dashboard.getByRole('button', { name: tab, exact: true }).click()
    assert.equal(
      await dashboard.getByRole('button', { name: tab, exact: true }).getAttribute('aria-pressed'),
      'true',
    )
  }
  await dashboard.getByRole('button', { name: 'Add student task' }).click()
  const drawer = page.locator('dialog[open]')
  await drawer.getByLabel('Task', { exact: true }).fill('Confirm visa appointment')
  await drawer.getByLabel('Due date').fill('2027-01-05')
  await drawer.getByLabel('Assigned to').selectOption({ index: 1 })
  await drawer.getByRole('button', { name: 'Save changes' }).click()
  await dashboard.getByRole('button', { name: /Confirm visa appointment/ }).click()
  await drawer.getByRole('heading', { name: 'Confirm visa appointment' }).waitFor()
  await drawer.getByRole('button', { name: 'Close dialog' }).click()
  assert.equal(page.url(), address)
  await dashboard.getByRole('button', { name: 'History', exact: true }).click()
  await dashboard.getByText('Confirm visa appointment', { exact: true }).first().waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const nav = page.getByRole('navigation', { name: 'Quick navigation' })
  await nav.getByRole('button', { name: 'More' }).click()
  await drawer.getByRole('button', { name: 'Install Hallbridge' }).waitFor()
  await drawer.getByRole('button', { name: 'Close dialog' }).click()
  await nav.getByRole('button', { name: 'Students' }).click()
  await page.goBack()
  await dashboard.waitFor()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const session = await context.newCDPSession(page)
  const manifest = await session.send('Page.getAppManifest')
  assert.deepEqual(manifest.errors, [])
  assert.equal(JSON.parse(manifest.data).display, 'standalone')
  for (const issue of (await session.send('Page.getInstallabilityErrors')).installabilityErrors)
    throw new Error(issue.errorId)
  const dismiss = page.getByRole('button', { name: 'Later', exact: true })
  // Exercise the app's click handler independently of browser install-dialog automation.
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true })
    e.prompt = async () => {
      window.promptRequested = true
    }
    e.userChoice = Promise.resolve({ outcome: 'dismissed' })
    window.dispatchEvent(e)
  })
  await dismiss.waitFor()
  await page.getByRole('button', { name: 'Install Hallbridge', exact: true }).click()
  assert.equal(await page.evaluate(() => window.promptRequested), true)
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'You’re offline' }).waitFor()
  const cache = await page.evaluate(async () => {
    const names = (await caches.keys()).filter((name) => name.startsWith('hallbridge-offline-'))
    return (
      await Promise.all(
        names.map(async (name) =>
          (await (await caches.open(name)).keys()).map((request) => new URL(request.url).pathname),
        ),
      )
    )
      .flat()
      .sort()
  })
  assert.deepEqual(cache, ['/images/hallbridge-mark.webp', '/offline.html'])
  console.log(
    'Student dashboard, task drawer, mobile navigation, manifest, install handler and offline fallback passed.',
  )
} finally {
  await context.close()
}
