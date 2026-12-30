import { noticeActivity } from './lib/noticeActivity.js'
import { chatContext, presentChat } from './lib/chat.js'
import { moveDate, reportPeriod, reportMessage } from './lib/schedules.js'
import { hrAccess, hrCan } from './lib/people.js'
import { reporting } from './lib/reporting.js'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore, FieldPath, Filter, FieldValue } from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'
import { projectRow } from './lib/operations.js'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https'
import { randomUUID, createHash } from 'node:crypto'
import {
  command,
  workspaceCommand,
  agentViewAudit,
  chatRoomAccess,
  identity,
  previewIdentity,
  types,
  visible,
  readable,
  has,
  must,
} from './lib/engine.js'
import { internal } from './lib/catalog.js'
import { hrTypes } from './lib/forms.js'
initializeApp()
const fs = getFirestore()
const coll = (t) => fs.collection('hb_' + t)
const repo = (txn) => {
  const writes = new Map(),
    original = new Map()
  const fetch = (q) => (txn ? txn.get(q) : q.get())
  const remember = (d) => {
    const item = d.data()
    original.set(d.ref.path, item)
    return item
  }
  return {
    async get(t, id) {
      if (typeof id !== 'string' || !id || id.includes('/')) return null
      const ref = coll(t).doc(id)
      return writes.has(ref.path) ? writes.get(ref.path).row : remember(await fetch(ref)) || null
    },
    async find(t, k, v) {
      const rows = new Map(
        (await fetch(coll(t).where(k, '==', v))).docs.map((d) => [d.id, remember(d)]),
      )
      for (const { ref, row } of writes.values()) {
        if (ref.parent.id !== coll(t).id) continue
        if (row?.[k] === v) rows.set(ref.id, row)
        else rows.delete(ref.id)
      }
      return [...rows.values()]
    },
    put(t, row) {
      const ref = coll(t).doc(row.id)
      writes.set(ref.path, { ref, row })
    },
    remove(t, id) {
      const ref = coll(t).doc(id)
      writes.set(ref.path, { ref })
    },
    async flush() {
      const edits = []
      for (const { ref, row } of writes.values()) {
        const before = new Set(fileRefs(original.get(ref.path)).map((f) => f.path)),
          after = new Set(fileRefs(row).map((f) => f.path))
        for (const path of new Set([...before, ...after]))
          if (before.has(path) !== after.has(path)) {
            const object = coll('objects').doc(path.split('/').at(-1)),
              state = (await txn.get(object)).data()
            if (after.has(path))
              must(state && !state.deleting, 'This file has expired. Upload it again.')
            edits.push({
              object,
              patch: {
                path,
                refs: after.has(path)
                  ? FieldValue.arrayUnion(ref.path)
                  : FieldValue.arrayRemove(ref.path),
                reviewAfter: new Date(Date.now() + 86400000),
              },
            })
          }
      }
      for (const { object, patch } of edits) txn.set(object, patch, { merge: true })
      for (const { ref, row } of writes.values()) {
        if (
          ref.parent.id === 'hb_messages' &&
          row?.status === 'Queued' &&
          row.channel === 'Email' &&
          row.direction === 'Outgoing' &&
          original.get(ref.path)?.status !== 'Queued'
        )
          row.smtpPending = true
        if (row) txn.set(ref, row)
        else txn.delete(ref)
      }
    },
  }
}
function fileRefs(obj) {
  if (!obj || typeof obj !== 'object') return []
  const nested = Object.values(obj).flatMap(fileRefs)
  return typeof obj.path === 'string' && typeof obj.name === 'string' ? [obj, ...nested] : nested
}
const digest = (value) => createHash('sha256').update(value).digest('hex')
export const evidence = onRequest(
  { region: 'asia-south1', maxInstances: 10, cors: true },
  async (req, res) => {
    try {
      const key = String(req.query.key || '')
      must(key.length === 72)
      const ticket = (await coll('downloads').doc(digest(key)).get()).data()
      must(ticket && ticket.expires.toMillis() > Date.now(), 'Download expired')
      const db = repo(),
        requester = await identity(db, ticket.email),
        a = ticket.preview ? await previewIdentity(db, requester, ticket.preview) : requester,
        row = await db.get(ticket.type, ticket.id)
      must(
        row &&
          visible(a, ticket.type, row) &&
          fileRefs(projectRow(a, ticket.type, row)).some((f) => f.path === ticket.path),
      )
      const file = getStorage().bucket().file(ticket.path),
        [bytes] = await file.download()
      const audit = coll('audit').doc()
      await audit.set({
        id: audit.id,
        org: a.org,
        name: 'Evidence downloaded',
        reference: ticket.id,
        actor: requester.name,
        email: requester.email,
        ...(ticket.preview ? { preview: ticket.preview } : {}),
        created: new Date().toISOString(),
      })
      res
        .set({
          'Cache-Control': 'private, no-store',
          'Content-Disposition':
            "attachment; filename*=UTF-8''" + encodeURIComponent(ticket.name).replace(/'/g, '%27'),
          'Content-Type': 'application/octet-stream',
          'X-Content-Type-Options': 'nosniff',
        })
        .send(bytes)
    } catch {
      res.set('Cache-Control', 'no-store').status(403).send('Download expired or unavailable.')
    }
  },
)
async function buildReport(a, db, options) {
  const pairs = await Promise.all(
    ['cases', 'messages', 'agencies', 'tasks'].map(async (t) => {
      if (a.org !== internal && t === 'agencies')
        return [t, [await db.get(t, a.org)].filter(Boolean)]
      const q = a.org === internal ? coll(t) : coll(t).where('org', '==', a.org)
      const rows = []
      for await (const row of q.stream()) rows.push(row.data())
      return [t, rows]
    }),
  )
  return reporting(Object.fromEntries(pairs), options)
}
async function prepareScheduledReports(today) {
  const due = await coll('schedules').where('nextRun', '<=', today).get()
  for (const doc of due.docs) {
    const s = doc.data()
    if (s.status !== 'Active') continue
    let owner
    try {
      owner = await identity(repo(), s.createdBy)
      must(
        owner.org === internal &&
          ['scheduleReports', 'export', 'reports'].every((p) => has(owner, p)),
      )
    } catch {
      await doc.ref.update({ status: 'Paused', reason: 'Schedule owner access requires review' })
      continue
    }
    const filter = reportPeriod(s.nextRun, s.cadence, s.previousDue),
      report = await buildReport(owner, repo(), { tab: s.report, group: s.group, filter }),
      message = reportMessage(s, report, filter)
    await fs.runTransaction(async (tx) => {
      const live = (await tx.get(doc.ref)).data()
      if (live.status !== 'Active' || live.nextRun !== s.nextRun || live.updated !== s.updated)
        return
      const now = new Date().toISOString(),
        id = 'report_' + s.id + '_' + s.nextRun
      tx.set(coll('messages').doc(id), {
        id,
        org: internal,
        channel: 'Email',
        category: 'report',
        name: s.recipient,
        destination: s.email,
        reference: s.id,
        actor: 'Scheduled reports',
        direction: 'Outgoing',
        status: 'Queued',
        smtpPending: true,
        ...message,
        created: now,
        updated: now,
      })
      tx.update(doc.ref, {
        lastRun: now,
        previousDue: s.nextRun,
        anchorDay: s.anchorDay || Number(s.nextRun.slice(-2)),
        nextRun: moveDate(s.nextRun, s.cadence, 1, s.anchorDay),
        updated: now,
      })
      tx.set(coll('audit').doc(id), {
        id,
        org: internal,
        actor: 'Scheduled reports',
        name: 'Report prepared for ' + s.email,
        reference: s.id,
        created: now,
        updated: now,
      })
    })
  }
}
export const workspace = onCall(
  { region: 'asia-south1', maxInstances: 10, memory: '512MiB' },
  async (req) => {
    try {
      const { auth, data } = req
      must(auth?.token.email_verified, 'Sign in with a verified email address.')
      const session = async (db) => identity(db, auth.token.email)
      const db = repo(),
        admin = await session(db),
        a = data.preview ? await previewIdentity(db, admin, data.preview) : admin,
        t = data.type
      if (data.op === 'noticeActivity') return noticeActivity(db, a, data.id)
      if (data.op === 'session') return a
      if (data.op === 'chatPage') {
        must(chatRoomAccess(a, data.org), 'Room unavailable')
        const ctx = await chatContext(db, a, data.org, data.caseId)
        const board = await db.get('chatBoards', ctx.key)
        const revision = board?.revision || ''
        let query = coll(ctx.type)
          .where(ctx.app ? 'caseId' : 'org', '==', data.caseId || data.org)
          .orderBy(FieldPath.documentId(), 'desc')
        if (ctx.app) query = query.where('org', '==', data.org)
        if (data.before) query = query.startAfter(String(data.before))
        else if (
          revision === (data.revision || '') &&
          data.latest &&
          (await query.limit(1).get()).docs[0]?.id === data.latest
        )
          return { unchanged: true }
        const page = await query.limit(41).get()
        const pinned = await Promise.all((board?.pins || []).map((key) => db.get(ctx.type, key)))
        return {
          rows: page.docs.slice(0, 40).map((d) => presentChat(d.data(), ctx)),
          more: page.size > 40,
          revision,
          pins: pinned
            .filter((m) => m && m.org === data.org)
            .map((m) => presentChat(m, ctx))
            .filter((m) => m.file),
        }
      }
      if (data.op === 'chatFile') {
        const message = await db.get(data.caseId ? 'applicationChat' : 'chat', data.id)
        must(message && (message.caseId || '') === (data.caseId || ''), 'Attachment unavailable')
        const ctx = await chatContext(db, a, message.org, message.caseId)
        const file = ctx.app ? ctx.files.get(message.source)?.file : message.file
        must(file, 'Attachment unavailable')
        const [bytes] = await getStorage().bucket().file(file.path).download()
        if (data.preview) {
          const ref = coll('audit').doc()
          await ref.create(
            agentViewAudit(
              admin,
              a,
              'Opened chat attachment',
              data.id,
              new Date().toISOString(),
              ref.id,
            ),
          )
        }
        return { base64: bytes.toString('base64') }
      }
      if (data.op === 'report') {
        must(has(a, 'reports'))
        return buildReport(a, db, data.options)
      }
      if (data.op === 'list') {
        must(types.includes(t), 'Unknown collection')
        if (t === 'leads' || !readable(a, t)) return { rows: [], cursor: null }
        let q = coll(t)
        if (a.org !== internal) {
          if (t === 'agencies')
            return { rows: [await db.get(t, a.org)].filter(Boolean), cursor: null }
          if (t !== 'courses') q = q.where('org', '==', a.org)
        }
        if (hrTypes.includes(t) && !hrCan(a, t) && !(t === 'employees' && hrAccess(a))) {
          const own = Filter.where(t === 'employees' ? 'email' : 'employeeEmail', '==', a.email)
          q = q.where(
            ['employees', 'attendance', 'appraisals', 'bonuses', 'warnings', 'lifecycle'].includes(
              t,
            )
              ? Filter.or(own, Filter.where('manager', '==', a.email))
              : own,
          )
        }
        q = q.orderBy(FieldPath.documentId()).limit(200)
        if (data.cursor) q = q.startAfter(String(data.cursor))
        const page = await q.get()
        return {
          rows: page.docs
            .map((d) => d.data())
            .filter((r) => visible(a, t, r))
            .map((r) => projectRow(a, t, r)),
          cursor: page.size === 200 ? page.docs.at(-1).id : null,
        }
      }
      if (data.op === 'uploadFile') {
        must(
          (data.purpose === 'agency-chat' && a.org !== internal) ||
            ['upload', 'progress', 'offer', 'hr', 'hrDocs', 'agencies', 'messages'].some((p) =>
              has(a, p),
            ),
        )
        const buffer = Buffer.from(data.base64, 'base64')
        must(buffer.length > 0 && buffer.length <= 8 * 1024 * 1024, 'Files must be 8 MB or smaller')
        const path = 'evidence/' + auth.uid + '/' + randomUUID()
        await coll('objects')
          .doc(path.split('/').at(-1))
          .create({ path, refs: [], reviewAfter: new Date(Date.now() + 86400000) })
        await getStorage()
          .bucket()
          .file(path)
          .save(buffer, {
            resumable: false,
            contentType: 'application/octet-stream',
            metadata: { cacheControl: 'private,no-store' },
          })
        if (data.preview) {
          const ref = coll('audit').doc()
          await ref.create(
            agentViewAudit(
              admin,
              a,
              'Uploaded attachment',
              String(data.name).slice(0, 250),
              new Date().toISOString(),
              ref.id,
            ),
          )
        }
        return { path, name: String(data.name).slice(0, 250) }
      }
      if (data.op === 'download') {
        must(types.includes(t) && t !== 'chat')
        const row = await db.get(t, data.id)
        must(
          row &&
            visible(a, t, row) &&
            fileRefs(projectRow(a, t, row)).some((f) => f.path === data.path),
        )
        const file = fileRefs(projectRow(a, t, row)).find((f) => f.path === data.path),
          key = randomUUID() + randomUUID()
        await coll('downloads')
          .doc(digest(key))
          .create({
            path: file.path,
            name: file.name,
            type: t,
            id: data.id,
            email: admin.email,
            ...(data.preview ? { preview: a.email } : {}),
            expires: new Date(Date.now() + 120000),
          })
        const project = process.env.GCLOUD_PROJECT,
          host =
            process.env.FUNCTIONS_EMULATOR === 'true'
              ? 'http://127.0.0.1:5001/' + project + '/asia-south1'
              : 'https://asia-south1-' + project + '.cloudfunctions.net'
        const url = host + '/evidence?key=' + key
        return { url }
      }
      must(/^[a-zA-Z0-9-]{20,60}$/.test(data.requestId), 'Missing request identifier')
      const attachments = fileRefs(data.data)
      for (const f of attachments) {
        must(
          f.path.startsWith('evidence/' + auth.uid + '/') &&
            (await getStorage().bucket().file(f.path).exists())[0],
          'Upload evidence from your account',
        )
      }
      return await fs.runTransaction(async (tx) => {
        const db = repo(tx),
          actor = await session(db),
          receipt = coll('requests').doc(
            auth.uid + '_' + (data.preview ? digest(a.email) + '_' : '') + data.requestId,
          )
        const prior = await tx.get(receipt)
        if (prior.exists) return prior.data().id
        const id = await workspaceCommand(
          db,
          actor,
          data.preview,
          data,
          new Date().toISOString(),
          randomUUID,
        )
        await db.flush()
        tx.create(receipt, { id, at: new Date() })
        return id
      })
    } catch (e) {
      if (e instanceof HttpsError) throw e
      throw new HttpsError('failed-precondition', e.message || 'Request failed')
    }
  },
)

export const housekeeping = onSchedule(
  {
    region: 'asia-south1',
    schedule: 'every day 03:15',
    timeoutSeconds: 540,
    timeZone: 'Asia/Kolkata',
    retryCount: 3,
  },
  async () => {
    const expired = await coll('downloads').where('expires', '<', new Date()).limit(400).get()
    const batch = fs.batch()
    for (const link of expired.docs) batch.delete(link.ref)
    await batch.commit()
    const objects = await coll('objects').where('reviewAfter', '<=', new Date()).limit(300).get()
    for (const item of objects.docs) {
      const path = await fs.runTransaction(async (tx) => {
        const r = (await tx.get(item.ref)).data()
        if (!r) return null
        if (r.refs?.length) {
          tx.update(item.ref, { reviewAfter: FieldValue.delete() })
          return null
        }
        tx.update(item.ref, { deleting: true })
        return r.path
      })
      if (path) {
        await getStorage().bucket().file(path).delete({ ignoreNotFound: true })
        await item.ref.delete()
      }
    }
    await fs.runTransaction(async (tx) => {
      const db = repo(tx)
      await command(
        db,
        { email: 'scheduler', name: 'Scheduled review', org: internal, grants: ['assign'] },
        { type: 'tasks', op: 'stalled' },
        new Date().toISOString(),
        randomUUID,
      )
      await db.flush()
    })
    await prepareScheduledReports(
      new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
    )
  },
)

export { sendMemberVerification, sendQueuedEmail, dailyTaskReminders } from './mail.js'
