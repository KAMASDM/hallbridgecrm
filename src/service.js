import { migrateSample } from '../functions/lib/student.js'
import { noticeActivity, isPartnerNotice } from '../functions/lib/noticeActivity.js'
import { chatContext, presentChat } from '../functions/lib/chat.js'
import { baseRoles, internal } from '../functions/lib/catalog'
import { reporting } from '../functions/lib/reporting.js'
import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getFunctions, httpsCallable, connectFunctionsEmulator } from 'firebase/functions'
import {
  workspaceCommand,
  chatRoomAccess,
  identity,
  previewIdentity,
  types,
  visible,
  readable,
} from '../functions/lib/engine.js'
import { projectRow } from '../functions/lib/operations.js'
import { sample, samplePeople, SAMPLE_KEY, adminEmail } from './sample'
import { fixtureBlob, retainedTables } from './sampleScenarios.js'
const env = import.meta.env
const app = initializeApp(
  env.VITE_EMULATORS === 'true'
    ? {
        projectId: 'demo-hallbridge',
        apiKey: 'emulator-only',
        appId: 'demo',
        authDomain: 'localhost',
        storageBucket: 'demo-hallbridge.appspot.com',
      }
    : Object.fromEntries(
        ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'].map(
          (k) => [k, env['VITE_FIREBASE_' + k.replace(/[A-Z]/g, (m) => '_' + m).toUpperCase()]],
        ),
      ),
)
export const auth = getAuth(app),
  fn = getFunctions(app, 'asia-south1')
if (env.VITE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099')
  connectFunctionsEmulator(fn, '127.0.0.1', 5001)
}
export const previewEmail = new URLSearchParams(location.search).get('preview') || ''
async function sampleActor(db) {
  const admin = await identity(db, demoUser(), adminEmail)
  return previewEmail ? previewIdentity(db, admin, previewEmail) : admin
}
const call = async (d) =>
  (await httpsCallable(fn, 'workspace', { timeout: 120000 })({ ...d, preview: previewEmail })).data
const requestedMode = new URLSearchParams(location.search).get('workspace')
if (['sample', 'live'].includes(requestedMode)) sessionStorage.setItem('hb-mode', requestedMode)
export const demoMode = () =>
  sessionStorage.getItem('hb-mode') === 'sample' ||
  (!sessionStorage.getItem('hb-mode') && env.DEV && env.VITE_EMULATORS !== 'true')
export function mode(sample) {
  sessionStorage.setItem('hb-mode', sample ? 'sample' : 'live')
  location.assign(location.pathname)
}
export const demoUser = () => sessionStorage.getItem('hb-user') || adminEmail
function sampleDb() {
  const saved = localStorage.getItem(SAMPLE_KEY)
  const data = saved ? JSON.parse(saved) : sample()
  const missing = samplePeople.filter(
    (person) => !data.members.some((member) => member.id === person.id),
  )
  const stamp = new Date().toISOString()
  data.members.push(...missing.map((person) => ({ ...person, created: stamp, updated: stamp })))
  const migrate = !data.studentMigration
  if (migrate) migrateSample(data)
  data.passportClaims ??= []
  if (migrate || !saved || missing.length) localStorage.setItem(SAMPLE_KEY, JSON.stringify(data))
  for (const t of types) data[t] ??= []
  const db = {
    remove(t, k) {
      data[t] = data[t].filter((r) => r.id !== k)
    },
    get: async (t, k) => data[t].find((r) => r.id === k),
    find: async (t, k, v) => data[t].filter((r) => r[k] === v),
    put(t, r) {
      data[t] = [r, ...data[t].filter((v) => v.id !== r.id)]
    },
  }
  return { data, db }
}
function workspace(actor, data) {
  if (actor.grants.includes('access')) {
    const orgs =
      actor.org === internal ? [internal, ...data.agencies.map((g) => g.id)] : [actor.org]
    for (const org of orgs)
      for (const [key, name, grants] of baseRoles) {
        if ((org !== internal) !== ['partner', 'agent'].includes(key)) continue
        if (!data.roles.some((r) => r.org === org && r.preset === key))
          data.roles.push({
            id: 'builtin_' + org + '_' + key,
            preset: key,
            org,
            name,
            grants,
            created: '',
            updated: '',
          })
      }
  }
  return { actor, data }
}
export async function load() {
  if (demoMode()) {
    const { data, db } = sampleDb(),
      actor = await sampleActor(db)
    return workspace(
      actor,
      Object.fromEntries(
        types.map((t) => [
          t,
          (['chat', 'leads'].includes(t) ? [] : data[t])
            .filter((r) => visible(actor, t, r) || (t === 'agencies' && r.id === actor.org))
            .map((r) => projectRow(actor, t, r)),
        ]),
      ),
    )
  }
  const actor = await call({ op: 'session' })
  const rows = await Promise.all(
    types.map(async (type) => {
      if (type === 'leads' || !readable(actor, type)) return [type, []]
      let rows = [],
        cursor
      do {
        const page = await call({ op: 'list', type, cursor: cursor || null })
        rows.push(...page.rows)
        cursor = page.cursor
      } while (cursor)
      return [type, rows]
    }),
  )
  return workspace(actor, Object.fromEntries(rows))
}
export async function run(c) {
  if (!demoMode()) {
    const bytes = new TextEncoder().encode(JSON.stringify([auth.currentUser?.uid, previewEmail, c]))
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (x) =>
      x.toString(16).padStart(2, '0'),
    ).join('')
    const key = 'hb-request-' + hash,
      requestId = sessionStorage.getItem(key) || crypto.randomUUID()
    sessionStorage.setItem(key, requestId)
    const result = await call({ ...c, requestId })
    sessionStorage.removeItem(key)
    return result
  }
  return navigator.locks.request(SAMPLE_KEY, async () => {
    const { data, db } = sampleDb(),
      admin = await identity(db, demoUser(), adminEmail)
    const id = await workspaceCommand(db, admin, previewEmail, c, new Date().toISOString(), () =>
      crypto.randomUUID(),
    )
    localStorage.setItem(SAMPLE_KEY, JSON.stringify(data))
    return id
  })
}
function localFiles() {
  return new Promise((resolve, reject) => {
    const o = indexedDB.open('hb-sample-files', 1)
    o.onupgradeneeded = () => o.result.createObjectStore('files')
    o.onsuccess = () => resolve(o.result)
    o.onerror = () => reject(o.error)
  })
}
const stagedFiles = new WeakMap()
export async function upload(file, purpose = '') {
  if (file.size > 8388608 || !file.size)
    throw Error(file.name + ' must be between 1 byte and 8 MB.')
  if (demoMode()) {
    const db = await localFiles(),
      path = crypto.randomUUID()
    await new Promise((res, rej) => {
      const tx = db.transaction('files', 'readwrite')
      tx.objectStore('files').put(file, path)
      tx.oncomplete = res
      tx.onerror = () => rej(tx.error)
    })
    return { path, name: file.name }
  }
  const uid = auth.currentUser?.uid
  if (!uid) throw Error('Sign in again before uploading this file.')
  const cached = stagedFiles.get(file)
  if (cached?.uid === uid && cached.expires > Date.now()) return cached.stored
  const data = await new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(r.result.split(',')[1])
    r.onerror = () => rej(new Error('Could not read ' + file.name + '. Choose the file again.'))
    r.readAsDataURL(file)
  })
  const stored = await call({ op: 'uploadFile', base64: data, name: file.name, purpose })
  stagedFiles.set(file, { uid, stored, expires: Date.now() + 60 * 60 * 1000 })
  return stored
}
async function practiceFile(file) {
  const fixture = fixtureBlob(file)
  if (fixture) return fixture
  const db = await localFiles()
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction('files').objectStore('files').get(file.path)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  } finally {
    db.close()
  }
}
export async function resetPractice(restore) {
  if (previewEmail || !demoMode() || demoUser() !== adminEmail)
    throw Error('Select the sample administrator first.')
  return navigator.locks.request(SAMPLE_KEY, async () => {
    const { data } = sampleDb()
    const fresh = restore ? sample() : Object.fromEntries(types.map((t) => [t, []]))
    for (const type of retainedTables) {
      const existing = new Set(data[type].map((r) => r.id))
      fresh[type] = [...data[type], ...fresh[type].filter((r) => !existing.has(r.id))]
    }
    migrateSample(fresh)
    const keep = new Set()
    const serialized = JSON.stringify(fresh, (key, value) => {
      if (key === 'path') keep.add(value)
      return value
    })
    localStorage.setItem(SAMPLE_KEY, serialized)
    const db = await localFiles()
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction('files', 'readwrite')
        const cursor = tx.objectStore('files').openCursor()
        cursor.onsuccess = () => {
          const row = cursor.result
          if (row) {
            if (!keep.has(row.key)) row.delete()
            row.continue()
          }
        }
        tx.oncomplete = resolve
        tx.onabort = () => reject(tx.error)
      })
    } finally {
      db.close()
    }
  })
}
export async function getNoticeActivity(id) {
  if (!demoMode()) return call({ op: 'noticeActivity', id })
  const { db } = sampleDb()
  return noticeActivity(db, await sampleActor(db), id)
}
export async function downloadApplicationFiles(record, files) {
  const { Zip, ZipPassThrough } = await import('fflate')
  const chunks = []
  const zip = new Zip((error, chunk) => {
    if (error) throw error
    chunks.push(chunk)
  })
  for (const [index, file] of files.entries()) {
    let blob
    if (demoMode()) blob = await practiceFile(file)
    else {
      const { url } = await call({ op: 'download', type: 'cases', id: record.id, path: file.path })
      const response = await fetch(url, { credentials: 'omit', cache: 'no-store' })
      if (response.ok) blob = await response.blob()
    }
    if (!blob) throw Error('Unable to download ' + file.name)
    const name = file.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    const entry = new ZipPassThrough(index + 1 + '-' + name)
    zip.add(entry)
    entry.push(new Uint8Array(await blob.arrayBuffer()), true)
  }
  zip.end()
  const url = URL.createObjectURL(new Blob(chunks, { type: 'application/zip' }))
  const link = document.createElement('a')
  link.href = url
  link.download = record.id + '-documents.zip'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export async function download(type, id, file) {
  let url
  if (demoMode()) {
    const blob = await practiceFile(file)
    if (!blob) throw Error('File is unavailable')
    if (type === 'messages')
      await navigator.locks.request(SAMPLE_KEY, async () => {
        const { db, data } = sampleDb()
        const row = await db.get(type, id)
        if (!isPartnerNotice(row)) return
        const a = await sampleActor(db)
        if (!visible(a, type, row) || row.file?.path !== file.path)
          throw Error('Attachment unavailable')
        const requester = await identity(db, demoUser(), adminEmail)
        db.put('audit', {
          id: crypto.randomUUID(),
          name: 'Evidence downloaded',
          org: a.org,
          reference: id,
          actor: requester.name,
          email: requester.email,
          preview: previewEmail,
          created: new Date().toISOString(),
        })
        localStorage.setItem(SAMPLE_KEY, JSON.stringify(data))
      })
    url = URL.createObjectURL(blob)
  } else url = (await call({ op: 'download', type, id, path: file.path })).url
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  if (demoMode()) setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export async function getReport(options) {
  if (!demoMode()) return call({ op: 'report', options })
  const { data, db } = sampleDb(),
    a = await sampleActor(db)
  if (!a.grants.includes('reports')) throw Error('Report permission required')
  return reporting(
    Object.fromEntries(
      Object.entries(data)
        .filter(([t]) => types.includes(t))
        .map(([t, rows]) => [
          t,
          rows.filter(
            (r) => a.org === 'hallbridge' || (t === 'agencies' ? r.id === a.org : r.org === a.org),
          ),
        ]),
    ),
    options,
  )
}

export async function chatPage(org, before, latest, caseId = '', revision = '') {
  if (!demoMode())
    return call({
      op: 'chatPage',
      org,
      before: before || null,
      latest: latest || null,
      caseId,
      revision,
    })
  const { data, db } = sampleDb(),
    actor = await sampleActor(db),
    ctx = await chatContext(db, actor, org, caseId)
  const board = await db.get('chatBoards', ctx.key)
  const rows = data[ctx.type]
    .filter((m) => m.org === org && (m.caseId || '') === caseId && (!before || m.id < before))
    .sort((a, b) => b.id.localeCompare(a.id))
  if (latest && !before && rows[0]?.id === latest && revision === (board?.revision || ''))
    return { unchanged: true }
  return {
    rows: rows.slice(0, 40).map((m) => presentChat(m, ctx)),
    more: rows.length > 40,
    revision: board?.revision || '',
    pins: data[ctx.type]
      .filter((m) => m.org === org && board?.pins.includes(m.id))
      .map((m) => presentChat(m, ctx))
      .filter((m) => m.file),
  }
}
export async function chatBlob(message) {
  if (!demoMode()) {
    const result = await call({ op: 'chatFile', id: message.id, caseId: message.caseId || '' })
    return new Blob([Uint8Array.from(atob(result.base64), (c) => c.charCodeAt(0))])
  }
  const { db } = sampleDb(),
    actor = await sampleActor(db),
    row = await db.get(message.caseId ? 'applicationChat' : 'chat', message.id)
  if (!row) throw Error('Attachment unavailable')
  const ctx = await chatContext(db, actor, row.org, row.caseId)
  const file = ctx.app ? ctx.files.get(row.source)?.file : row.file
  if (!file) throw Error('Attachment unavailable')
  const blob = await practiceFile(file)
  if (!blob) throw Error('File unavailable')
  return blob
}
