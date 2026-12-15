import nodemailer from 'nodemailer'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { defineSecret } from 'firebase-functions/params'
import { createHash } from 'node:crypto'
import { renderMessage } from './lib/catalog.js'
const password = defineSecret('CRM_SMTP_PASSWORD'),
  mailbox = 'connect@hallbridgecrm.com'
const coll = (t) => getFirestore().collection('hb_' + t)
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
const address = (v) => typeof v === 'string' && /^[^\s,@;<>:]+@[^\s,@;<>:]+\.[^\s,@;<>:]+$/.test(v)
export const sendQueuedEmail = onSchedule(
  { region: 'asia-south1', schedule: 'every 1 minutes', timeoutSeconds: 300, secrets: [password] },
  async () => {
    if (process.env.FUNCTIONS_EMULATOR === 'true') return
    const messages = coll('messages')
    const expired = await messages
      .where('smtpStartedAt', '<', new Date(Date.now() - 600000))
      .limit(40)
      .get()
    for (const d of expired.docs)
      await getFirestore().runTransaction(async (tx) => {
        const m = (await tx.get(d.ref)).data()
        if (m?.status === 'Sending')
          tx.update(d.ref, {
            status: 'Delivery unconfirmed',
            smtpStartedAt: FieldValue.delete(),
            updated: new Date().toISOString(),
          })
      })
    const batch = await messages.where('smtpPending', '==', true).limit(12).get()
    for (let i = 0; i < batch.docs.length; i += 3)
      await Promise.all(batch.docs.slice(i, i + 3).map(deliver))
  },
)
async function deliver(after) {
  const message = await getFirestore().runTransaction(async (tx) => {
    const m = (await tx.get(after.ref)).data()
    if (
      !m?.smtpPending ||
      m.status !== 'Queued' ||
      m.channel !== 'Email' ||
      m.direction !== 'Outgoing'
    )
      return null
    const get = async (t, id) =>
      typeof id === 'string' && id && !id.includes('/')
        ? (await tx.get(coll(t).doc(id))).data()
        : null
    let ok = address(m.destination)
    if (m.taskId && m.category === 'reminder') {
      const t = await get('tasks', m.taskId),
        member = await get('members', m.destination)
      ok =
        ok &&
        t &&
        t.status !== 'Done' &&
        t.due &&
        t.due <= today() &&
        member?.status === 'Active' &&
        member.org === t.org &&
        (t.owner || '') === m.taskOwner
      if (ok && !t.owner && t.caseId) {
        const app = await get('cases', t.caseId)
        if (app?.owner && app.owner !== m.destination) ok = false
      }
    } else if (m.category === 'invitation' && !m.recipientType)
      ok = ok && (await get('members', m.destination))?.status === 'Active'
    else if (['cases', 'leads', 'agencies'].includes(m.recipientType)) {
      const p = await get(m.recipientType, m.recipientId)
      ok =
        ok &&
        p &&
        !p.disposed &&
        p.email === m.destination &&
        p.preference?.includes('Email') &&
        (m.recipientType !== 'agencies' || p.status === 'Active')
    }
    tx.update(after.ref, {
      status: ok ? 'Sending' : 'Suppressed',
      smtpPending: FieldValue.delete(),
      ...(ok ? { smtpStartedAt: new Date() } : {}),
      updated: new Date().toISOString(),
    })
    return ok ? m : null
  })
  if (!message) return
  const smtp = nodemailer.createTransport({
    host: 'smtpout.secureserver.net',
    port: 465,
    secure: true,
    auth: { user: mailbox, pass: password.value() },
    connectionTimeout: 15000,
    socketTimeout: 35000,
    disableFileAccess: true,
    disableUrlAccess: true,
  })
  let result,
    submitting = false
  try {
    const attachments = []
    if (message.file) {
      const [content] = await getStorage().bucket().file(message.file.path).download()
      attachments.push({ filename: message.file.name, content })
    }
    submitting = true
    const sent = await smtp.sendMail({
      from: { name: 'Hallbridge Education', address: mailbox },
      to: { address: message.destination, name: message.name || '' },
      subject: message.subject,
      text: message.text,
      html: message.html,
      attachments,
      messageId: '<' + after.id + '@hallbridgecrm.com>',
    })
    result = { status: 'Sent', smtpId: sent.messageId, sentAt: new Date().toISOString() }
  } catch (e) {
    const uncertain =
      submitting && !e.responseCode && !['EAUTH', 'EDNS', 'ECONNECTION'].includes(e.code)
    result = {
      status: uncertain ? 'Delivery unconfirmed' : 'Failed',
      deliveryError: String(e.responseCode || e.code || 'SMTP failure'),
    }
  } finally {
    smtp.close()
  }
  await after.ref.update({
    ...result,
    smtpStartedAt: FieldValue.delete(),
    updated: new Date().toISOString(),
  })
}
export const dailyTaskReminders = onSchedule(
  {
    region: 'asia-south1',
    schedule: '0 9 * * *',
    timeZone: 'Asia/Kolkata',
    timeoutSeconds: 540,
    retryCount: 2,
  },
  async () => {
    const date = today(),
      fallback = new Map()
    for await (const doc of coll('tasks').where('due', '<=', date).stream()) {
      const t = doc.data()
      if (!t.due || t.status === 'Done') continue
      let owner = t.owner
      if (!owner && t.caseId) owner = (await coll('cases').doc(t.caseId).get()).data()?.owner
      if (!owner) {
        if (!fallback.has(t.org)) {
          const members = await coll('members').where('org', '==', t.org).get()
          const lead = members.docs
            .map((d) => d.data())
            .filter((m) => m.status === 'Active' && ['administrator', 'partner'].includes(m.roleId))
            .sort((a, b) => a.email.localeCompare(b.email))[0]
          fallback.set(t.org, lead?.email)
        }
        owner = fallback.get(t.org)
      }
      if (!address(owner)) continue
      const id =
        'reminder_' +
        createHash('sha256')
          .update(JSON.stringify([date, doc.id, owner]))
          .digest('hex')
      await getFirestore().runTransaction(async (tx) => {
        const out = coll('messages').doc(id)
        const [prior, live, member] = await tx.getAll(out, doc.ref, coll('members').doc(owner))
        if (
          prior.exists ||
          !live.exists ||
          live.data().updated !== t.updated ||
          member.data()?.status !== 'Active' ||
          member.data().org !== t.org
        )
          return
        const now = new Date().toISOString()
        tx.create(out, {
          id,
          org: t.org,
          category: 'reminder',
          name: member.data().name,
          destination: owner,
          channel: 'Email',
          direction: 'Outgoing',
          status: 'Queued',
          smtpPending: true,
          taskId: doc.id,
          taskOwner: t.owner || '',
          reference: t.caseId || doc.id,
          ...renderMessage(
            'reminder',
            member.data().name,
            t.caseId || doc.id,
            t.name + ' · Due ' + t.due,
          ),
          actor: 'Task reminders',
          created: now,
          updated: now,
        })
      })
    }
  },
)
