import nodemailer from 'nodemailer'
import { verificationLimited } from './lib/verification.js'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { defineSecret } from 'firebase-functions/params'
import { createHash } from 'node:crypto'
import { getAuth } from 'firebase-admin/auth'
import { onCall, HttpsError } from 'firebase-functions/v2/https'
import { identity, visible } from './lib/engine.js'
import { renderTaskReminder, renderVerificationEmail } from './lib/catalog.js'
const password = defineSecret('CRM_SMTP_PASSWORD'),
  mailbox = 'connect@hallbridgecrm.com'
const coll = (t) => getFirestore().collection('hb_' + t)
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
const address = (v) => typeof v === 'string' && /^[^\s,@;<>:]+@[^\s,@;<>:]+\.[^\s,@;<>:]+$/.test(v)
function transport() {
  return nodemailer.createTransport({
    host: 'smtpout.secureserver.net',
    port: 465,
    secure: true,
    auth: { user: mailbox, pass: password.value() },
    connectionTimeout: 15000,
    socketTimeout: 35000,
    disableFileAccess: true,
    disableUrlAccess: true,
  })
}
export const sendMemberVerification = onCall(
  { region: 'asia-south1', secrets: [password], timeoutSeconds: 60 },
  async ({ auth }) => {
    if (!auth) throw new HttpsError('unauthenticated', 'Sign in to verify your invited address.')
    if (process.env.FUNCTIONS_EMULATOR === 'true')
      throw new HttpsError('unavailable', 'Use the Auth emulator verification link.')
    const user = await getAuth().getUser(auth.uid)
    const email = user.email?.toLowerCase()
    if (!email || email !== auth.token.email?.toLowerCase() || user.disabled || email.includes('/'))
      throw new HttpsError('permission-denied', 'Please sign in with your invited email.')
    if (user.emailVerified) return { verified: true }
    const limit = coll('verificationLimits').doc(createHash('sha256').update(email).digest('hex'))
    const profile = await getFirestore().runTransaction(async (tx) => {
      const member = (await tx.get(coll('members').doc(email))).data()
      if (member?.status !== 'Active')
        throw new HttpsError(
          'permission-denied',
          'Ask your administrator to invite this email address.',
        )
      let workspace = 'Hallbridge'
      if (member.org !== 'hallbridge') {
        const agency = (await tx.get(coll('agencies').doc(member.org))).data()
        if (agency?.status !== 'Active')
          throw new HttpsError(
            'permission-denied',
            'Contact your agency administrator about workspace access.',
          )
        workspace = agency.name
      }
      const now = Date.now()
      const times = ((await tx.get(limit)).data()?.times || []).filter((t) => t > now - 3600000)
      if (times.some((t) => t > now - 60000) || times.length >= 5)
        throw new HttpsError(
          'resource-exhausted',
          'Check your inbox for the latest verification email. Please wait before requesting another.',
        )
      tx.set(limit, { times: [...times, now] })
      return { name: member.name, workspace }
    })
    let link
    try {
      link = await getAuth().generateEmailVerificationLink(user.email, {
        url: 'https://hallbridgecrm.web.app/?workspace=live',
      })
    } catch (error) {
      const limited = verificationLimited(error)
      console.warn('Verification link generation failed', { code: error.code, limited })
      if (limited)
        throw new HttpsError(
          'resource-exhausted',
          'Firebase temporarily limited verification links. No email was sent for this request. You can use an earlier verification email or return later and select Resend verification email.',
        )
      throw new HttpsError(
        'unavailable',
        'A verification link could not be created. Please try again later.',
      )
    }
    const smtp = transport()
    try {
      const message = renderVerificationEmail(profile.name, profile.workspace, link)
      await smtp.sendMail({
        ...message,
        from: { name: 'Hallbridge Education', address: mailbox },
        to: { address: user.email },
      })
      return { sent: true }
    } catch {
      throw new HttpsError(
        'unavailable',
        'The verification email could not be sent. Please try again in a minute.',
      )
    } finally {
      smtp.close()
    }
  },
)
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
async function reminderContent(tx, task, member) {
  const get = async (type, id) =>
    typeof id === 'string' && id && !id.includes('/')
      ? (await tx.get(coll(type).doc(id))).data()
      : null
  const type = task.caseId ? 'cases' : 'leads'
  let record = await get(type, task.caseId || task.leadId)
  if (record && !record.disposed && (member.org === 'hallbridge' || member.org === record.org)) {
    let actor
    try {
      actor = await identity({ get }, member.email)
    } catch (error) {
      if (
        ![
          'Invalid role assignment',
          'Agency access is suspended.',
          'Your account needs an active workspace invitation.',
        ].includes(error.message)
      )
        throw error
    }
    if (!actor || !visible(actor, type, record)) record = null
  } else record = null
  return renderTaskReminder(member.name || member.email, task, record)
}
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
    let content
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
      if (ok) content = await reminderContent(tx, t, member)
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
      ...content,
      status: ok ? 'Sending' : 'Suppressed',
      smtpPending: FieldValue.delete(),
      ...(ok ? { smtpStartedAt: new Date() } : {}),
      updated: new Date().toISOString(),
    })
    return ok ? { ...m, ...content } : null
  })
  if (!message) return
  const smtp = transport()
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
          reference: t.caseId || t.leadId || doc.id,
          ...(await reminderContent(tx, t, member.data())),
          actor: 'Task reminders',
          created: now,
          updated: now,
        })
      })
    }
  },
)
