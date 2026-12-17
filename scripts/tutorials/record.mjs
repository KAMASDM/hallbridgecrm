// Record against a local preview or use "voice" to retime existing recordings.
// Set KOKORO_MODEL_DIR and TUTORIAL_PYTHON for narration, then run "index".
import { chromium } from '@playwright/test'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { mkdtemp, mkdir, readFile, writeFile, rm, copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepareSpeech, revoice } from './voice.mjs'
import { lessons } from './lessons.mjs'
const exec = promisify(execFile)
const base = new URL(process.env.TUTORIAL_URL || 'http://127.0.0.1:4340')
if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw Error('Use a local preview')
const out = 'public/tutorials'
const stamp = (n) => new Date(Math.round(n * 1000)).toISOString().slice(11, 23)
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
await mkdir(out, { recursive: true })
if (process.argv[2] === 'index') {
  const catalogue = []
  for (const { id, title, group, scope, steps } of lessons) {
    const vtt = await readFile(join(out, id + '.vtt'), 'utf8')
    const entries = vtt
      .trim()
      .split(/\n\n/)
      .slice(1)
      .map((block) => {
        const lines = block.split('\n')
        const id = lines[0].includes(' --> ') ? null : lines.shift()
        const seconds = (value) =>
          value.split(':').reduce((sum, part) => sum * 60 + Number(part), 0)
        const [start, end] = lines.shift().split(' --> ').map(seconds)
        return {
          index: id ? Number(id.split('-')[0]) - 1 : null,
          start,
          end,
          text: lines.join(' '),
        }
      })
    const chapters = steps.map(([text], i) => {
      const cues = entries.filter((cue, j) => (cue.index ?? j) === i)
      if (!cues.length || cues.map((c) => c.text).join(' ') !== text)
        throw Error(id + ' stale caption ' + (i + 1))
      return { start: cues[0].start, end: cues.at(-1).end, text }
    })
    let track = 'WEBVTT\n\n'
    for (const [i, chapter] of chapters.entries()) {
      const words = chapter.text.split(' '),
        chunks = []
      let line = ''
      for (const word of words) {
        if (
          line &&
          (line.length + word.length > 72 || (line.length > 34 && /[.!?;]$/.test(line)))
        ) {
          chunks.push(line)
          line = ''
        }
        line += (line ? ' ' : '') + word
      }
      if (line) chunks.push(line)
      let count = 0
      const time = () => chapter.start + ((chapter.end - chapter.start) * count) / words.length
      for (const [j, chunk] of chunks.entries()) {
        const start = time()
        count += chunk.split(' ').length
        track +=
          i +
          1 +
          '-' +
          (j + 1) +
          '\n' +
          stamp(start) +
          ' --> ' +
          stamp(time()) +
          '\n' +
          chunk +
          '\n\n'
      }
    }
    await writeFile(join(out, id + '.vtt'), track)
    if (!process.argv.includes('--keep-posters'))
      await exec('ffmpeg', [
        '-loglevel',
        'error',
        '-y',
        '-ss',
        '2',
        '-i',
        join(out, id + '.mp4'),
        '-frames:v',
        '1',
        '-q:v',
        '5',
        join(out, id + '.jpg'),
      ])
    catalogue.push({
      id,
      title,
      group,
      ...scope,
      mediaVersion: createHash('sha256')
        .update(await readFile(join(out, id + '.mp4')))
        .update(track)
        .digest('hex')
        .slice(0, 12),
      duration: chapters.at(-1).end,
      chapters: chapters.map(({ start, text }) => ({ start, text })),
    })
  }
  // Arrange the student journey in order, followed by team and administration topics.
  const order = [
    'journey-tour',
    'orientation',
    'enquiry',
    'applications',
    'student',
    'documents',
    'submission',
    'assessment',
    'replacements',
    'estimate',
    'decision',
    'interviews',
    'finance',
    'visa-submit',
    'visa',
    'enrolment',
    'exceptions',
    'account',
    'mobile',
    'tasks',
    'communications',
    'room',
    'agency-chat',
    'agency-profile',
    'reports',
    'agencies',
    'roles',
    'agency-roles',
    'courses',
    'schedules',
    'controls',
    'templates',
    'duplicates',
    'audit',
    'retention',
    'super-admin',
    'chat-oversight',
    'employees',
    'attendance',
    'payroll',
    'appraisals',
    'bonuses',
    'warnings',
    'lifecycle',
    'staff-files',
    'self-service',
  ]
  if (catalogue.some((l) => !order.includes(l.id)) || new Set(order).size !== catalogue.length)
    throw Error('Update the tutorial playback order')
  catalogue.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  await writeFile('src/tutorialCatalogue.json', JSON.stringify(catalogue, null, 2) + '\n')
  process.exit()
}
const replaceVoice = process.argv[2] === 'voice'
const selected = process.argv.slice(replaceVoice ? 3 : 2)
const batch = lessons.filter((l) => !selected.length || selected.includes(l.id))
if (!batch.length) throw Error('No matching tutorials')
if (replaceVoice) {
  const speechDir = await mkdtemp(join(tmpdir(), 'hb-narration-'))
  try {
    await prepareSpeech(batch, speechDir)
    await revoice(batch, speechDir, out)
  } finally {
    await rm(speechDir, { recursive: true, force: true })
  }
  process.exit()
}
const browser = await chromium.launch({ channel: 'chrome' })
let failures = 0
for (const lesson of batch) {
  const work = await mkdtemp(join(tmpdir(), 'hb-clip-'))
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(4000)
  const actor = lesson.actor || 'maya@example.test'
  await p.addInitScript(
    ({ actor }) => {
      sessionStorage.setItem('hb-user', actor)
      localStorage.setItem(
        'hb-hints:' +
          (actor === 'dev@example.test' || actor === 'sara@example.test' ? 'north' : 'hallbridge') +
          '/' +
          actor,
        'off',
      )
      document.addEventListener(
        'pointerdown',
        (e) => {
          const ring = document.createElement('span')
          Object.assign(ring.style, {
            position: 'fixed',
            left: e.clientX - 14 + 'px',
            top: e.clientY - 14 + 'px',
            width: '28px',
            height: '28px',
            border: '3px solid #7650ae',
            borderRadius: '50%',
            boxShadow: '0 0 0 4px #ffffffaa',
            pointerEvents: 'none',
            zIndex: 2147483647,
          })
          ;(e.target.closest('dialog') || document.body).append(ring)
          setTimeout(() => ring.remove(), 500)
        },
        true,
      )
    },
    { actor },
  )
  const dialog = () => p.locator('dialog[open]').last()
  const button = (name, root = p) => root.getByRole('button', { name, exact: true }).last()
  const click = async (name, root = p) => {
    await button(name, root).click()
    await pause(250)
  }
  const field = (name) => dialog().getByLabel(name, { exact: true })
  const route = async (hash) => {
    await p.goto(base + '?workspace=sample#' + hash)
    await p.locator('aside .profile').waitFor()
    await p.evaluate(() => document.fonts.ready)
  }
  const student = async (stage, extra) => {
    const id = await p.evaluate(
      ({ stage, extra }) =>
        JSON.parse(localStorage.getItem('hallbridge.sample.v1')).cases.find(
          (r) => r.stage === stage && (!extra || r.financeStatus === extra),
        ).id,
      { stage, extra },
    )
    await route('student/' + id)
  }
  const row = async (regex) => {
    const rows = p.locator('tbody .rowbtn')
    await (regex ? rows.filter({ hasText: regex }) : rows).first().click()
    await pause(200)
  }
  const tab = async (name) => click(name, p.locator('.areaTabs'))
  const upload = (name) => ({
    name,
    mimeType: 'text/plain',
    buffer: Buffer.from('Fictional Hallbridge training evidence'),
  })
  const api = { p, route, student, click, field, button, dialog, row, tab, upload, base, pause }
  try {
    await prepareSpeech([lesson], work)
    await route(lesson.route || 'home')
    if (lesson.setup) await lesson.setup(api)
    let elapsed = 0,
      vtt = 'WEBVTT\n\n'
    for (const [index, [text, action]] of lesson.steps.entries()) {
      console.log(lesson.id, index + 1)
      const audio = join(work, lesson.id, index + '.wav')
      const frames = []
      let done = false
      const recording = (async () => {
        do {
          frames.push(await p.screenshot({ type: 'jpeg', quality: 85 }))
          await pause(125)
        } while (!done)
      })()
      try {
        await pause(240)
        await action(api)
        await pause(460)
      } finally {
        done = true
        await recording
      }
      const voiceLength = Number(
        (
          await exec('ffprobe', [
            '-v',
            'error',
            '-show_entries',
            'format=duration',
            '-of',
            'csv=p=0',
            audio,
          ])
        ).stdout.trim(),
      )
      const duration = Math.ceil(Math.max(frames.length / 6 + 0.3, voiceLength + 0.45) * 6) / 6
      const stills = join(work, 'frames.mjpg')
      await writeFile(stills, Buffer.concat(frames))
      const part = join(work, 'part-' + index + '.mp4')
      await exec('ffmpeg', [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'mjpeg',
        '-framerate',
        '6',
        '-i',
        stills,
        '-i',
        audio,
        '-vf',
        'fps=12,tpad=stop_mode=clone:stop_duration=' + duration,
        '-af',
        'apad',
        '-t',
        String(duration),
        '-c:v',
        'libx264',
        '-threads',
        '2',
        '-preset',
        'veryfast',
        '-crf',
        '20',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-ar',
        '44100',
        '-b:a',
        '72k',
        part,
      ])
      vtt += stamp(elapsed) + ' --> ' + stamp(elapsed + duration) + '\n' + text + '\n\n'
      elapsed += duration
    }
    await writeFile(
      join(work, 'parts'),
      lesson.steps.map((_, i) => 'file part-' + i + '.mp4').join('\n'),
    )
    await exec('ffmpeg', [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      join(work, 'parts'),
      '-c',
      'copy',
      '-movflags',
      '+faststart',
      join(work, 'final.mp4'),
    ])
    await copyFile(join(work, 'final.mp4'), join(out, lesson.id + '.mp4'))
    await writeFile(join(out, lesson.id + '.vtt'), vtt)
  } catch (e) {
    failures++
    console.error('FAILED', lesson.id, e.message)
  } finally {
    await ctx.close()
    await rm(work, { recursive: true, force: true })
  }
}
await browser.close()
process.exitCode = failures ? 1 : 0
