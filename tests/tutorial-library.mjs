import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const catalogue = JSON.parse(
  await readFile(new URL('../src/tutorialCatalogue.json', import.meta.url), 'utf8'),
)
const base = process.env.TEST_URL || 'http://127.0.0.1:4341'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(base + '/?workspace=sample#home')
  await p.getByRole('button', { name: 'My role guide' }).click()
  await p.getByRole('button', { name: 'Watch video tutorials' }).click()
  await p.getByRole('heading', { name: 'Help & tutorials' }).waitFor()
  await p.getByLabel('Search tutorials').fill('pre-CAS')
  const library = p.getByRole('region', { name: 'Tutorial library' })
  await library.getByRole('button', { name: /Verify the deposit/ }).click()
  const v = p.locator('video')
  await p.waitForFunction(() => document.querySelector('video')?.readyState >= 1)
  await p.getByText('Transcript and timestamps', { exact: true }).click()
  await p
    .getByRole('button', { name: /Play from/ })
    .nth(1)
    .click()
  const chapter = catalogue.find((l) => l.id === 'finance').chapters[1]
  await p.waitForFunction((n) => document.querySelector('video').currentTime > n, chapter.start)
  const revision = catalogue.find((l) => l.id === 'finance').mediaVersion
  assert.match(revision, /^[a-f0-9]{12}$/)
  assert.equal(
    new URL(await v.evaluate((video) => video.currentSrc)).searchParams.get('v'),
    revision,
  )
  await v.evaluate((video) => (video.textTracks[0].mode = 'showing'))
  await p.waitForFunction(() => document.querySelector('video').textTracks[0].cues?.length > 0)
  await p.getByRole('button', { name: /Next ·/ }).click()
  assert.match(p.url(), /#help\/visa-submit$/)
  // Decode metadata for every recording, including lessons outside the internal admin's playlist.
  const failures = await p.evaluate(async (lessons) => {
    const errors = []
    for (const lesson of lessons) {
      const video = document.createElement('video')
      video.preload = 'metadata'
      const loaded = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('metadata timeout')), 10000)
        video.onloadedmetadata = () => {
          clearTimeout(timer)
          resolve()
        }
        video.onerror = () => {
          clearTimeout(timer)
          reject(Error('video format or source'))
        }
      })
      const revision = '?v=' + lesson.mediaVersion
      video.src = '/tutorials/' + lesson.id + '.mp4' + revision
      try {
        await loaded
        if (Math.abs(video.duration - lesson.duration) > 1 || video.videoWidth < 390)
          throw Error('unexpected duration or dimensions')
        const track = await fetch('/tutorials/' + lesson.id + '.vtt' + revision),
          poster = await fetch('/tutorials/' + lesson.id + '.jpg')
        if (
          !track.ok ||
          !(await track.text()).startsWith('WEBVTT') ||
          !poster.headers.get('content-type')?.includes('image/jpeg')
        )
          throw Error('missing captions or poster')
      } catch (e) {
        errors.push([lesson.id, e.message])
      } finally {
        video.removeAttribute('src')
        video.load()
      }
    }
    return errors
  }, catalogue)
  assert.deepEqual(failures, [])
  const partner = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await partner.addInitScript(() => sessionStorage.setItem('hb-user', 'sara@example.test'))
  await partner.goto(base + '/?workspace=sample#help/agency-roles')
  await partner.getByRole('heading', { name: 'Invite staff inside your own agency' }).waitFor()
  const menu = partner.getByLabel('Choose a tutorial')
  assert.equal(await menu.locator('option[value="payroll"]').count(), 0)
  assert.equal(await menu.locator('option[value="super-admin"]').count(), 0)
  await menu.selectOption('agency-chat')
  await partner
    .getByRole('heading', { name: 'Use agency chat and share application files' })
    .waitFor()
  await partner.goto(base + '/?workspace=sample#help/super-admin')
  await partner.getByText(/That tutorial is unavailable/).waitFor()
  assert.equal(await partner.locator('video[src*="super-admin"]').count(), 0)
  assert.ok(await partner.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await partner.goto(base + '/?workspace=live')
  await partner.getByText('Watch the account activation tutorial').click()
  await partner.locator('video').evaluate((el) => el.play())
  await partner.waitForFunction(() => document.querySelector('video').currentTime > 0)
  assert.deepEqual(errors, [])
  console.log(
    catalogue.length +
      ' recordings, captions and posters verified; role filtering, mobile navigation, seeking, playback and signed-out help passed.',
  )
} finally {
  await browser.close()
}
