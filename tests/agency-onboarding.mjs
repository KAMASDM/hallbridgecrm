// Run against dev:emulators and the demo-hallbridge emulators only.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { chromium } from '@playwright/test'

const origin = new URL(process.env.TEST_URL || 'http://127.0.0.1:5188').origin
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname))
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^(localhost|127\.0\.0\.1):\d+$/)
assert.match(process.env.FIREBASE_AUTH_EMULATOR_HOST || '', /^(localhost|127\.0\.0\.1):\d+$/)
const project = 'demo-hallbridge',
  tag = randomUUID().slice(0, 8)
const req = createRequire(new URL('../functions/package.json', import.meta.url))
req('firebase-admin/app').initializeApp({ projectId: project })
const db = req('firebase-admin/firestore').getFirestore(),
  auth = req('firebase-admin/auth').getAuth()
const pw = 'Test-' + randomUUID(),
  staffEmail = 'staff-' + tag + '@example.test',
  manager = 'partner+' + tag + '@example.test',
  adviser = 'adviser+' + tag + '@example.test'
const agencyName = 'Agency onboarding ' + tag,
  stamp = new Date().toISOString()
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
const errors = []
const page = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } })
  const p = await ctx.newPage()
  p.setDefaultTimeout(15000)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(origin + '/?workspace=live')
  assert.ok(await p.evaluate(async () => !!(await import('/src/service.js')).auth.emulatorConfig))
  return p
}
const dialog = (p) => p.locator('dialog[open]').last()
const press = (p, name) => p.getByRole('button', { name, exact: true }).click()
async function invitation(email) {
  const docs = await db.collection('hb_messages').where('destination', '==', email).get()
  const rows = docs.docs.map((d) => d.data()).filter((m) => m.category === 'invitation')
  assert.equal(rows.length, 1)
  assert.equal(rows[0].status, 'Queued')
  const url = new URL(
    rows[0].text.match(/https:\/\/hallbridgecrm\.web\.app\/\?workspace=live&action=activate\S*/)[0],
  )
  assert.equal(new URLSearchParams(url.hash.slice(1)).get('invite'), email)
  return origin + url.pathname + url.search + url.hash
}
async function activate(p, email) {
  await p.goto(await invitation(email))
  const addr = p.getByLabel('Email address', { exact: true })
  assert.equal(await addr.inputValue(), email)
  assert.equal(await addr.getAttribute('readonly'), '')
  await p.getByLabel('Password', { exact: true }).fill(pw)
  await p.locator('form button.primary').click()
  await p.getByRole('heading', { name: 'Verify your email' }).waitFor()
  let code
  // The client can show the verification screen before the emulator has queued its message.
  for (let attempt = 0; !code && attempt < 30; attempt++) {
    await new Promise((r) => setTimeout(r, 150))
    const result = await (
      await fetch(
        'http://' +
          process.env.FIREBASE_AUTH_EMULATOR_HOST +
          '/emulator/v1/projects/' +
          project +
          '/oobCodes',
      )
    ).json()
    code = result.oobCodes?.find((c) => c.email === email && c.requestType === 'VERIFY_EMAIL')
  }
  assert.ok(code, 'Verification email queued in Auth emulator')
  const check = await fetch(
    'http://' +
      process.env.FIREBASE_AUTH_EMULATOR_HOST +
      '/identitytoolkit.googleapis.com/v1/accounts:update?key=emulator-only',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ oobCode: code.oobCode }),
    },
  )
  assert.equal(check.status, 200)
  await press(p, 'Check verification')
  await p.getByRole('heading', { name: 'Admissions overview.' }).waitFor()
  return p.evaluate(async () => {
    const { actor, data } = await (await import('/src/service.js')).load()
    return { org: actor.org, role: actor.roleId, agencies: data.agencies.map((a) => a.id) }
  })
}
try {
  await auth.createUser({ email: staffEmail, password: pw, emailVerified: true })
  await db
    .doc('hb_members/' + staffEmail)
    .create({
      id: staffEmail,
      email: staffEmail,
      name: 'Test admissions admin',
      org: 'hallbridge',
      roleId: 'administrator',
      status: 'Active',
      created: stamp,
      updated: stamp,
    })
  const staff = await page()
  await staff.getByLabel('Email address', { exact: true }).fill(staffEmail)
  await staff.getByLabel('Password', { exact: true }).fill(pw)
  await staff.locator('form button.primary').click()
  await press(staff.locator('nav'), 'Partner agencies')
  await press(staff, 'New agency')
  let d = dialog(staff)
  for (const [label, value] of Object.entries({
    'Agency name': agencyName,
    'Named contact': 'New partner manager',
    Email: manager,
    'WhatsApp number': '+919876543210',
    'Office city': 'Mumbai',
    State: 'Maharashtra',
  }))
    await d.getByLabel(label, { exact: true }).fill(value)
  await d.getByLabel('Agency announcements').selectOption('Opted in')
  await press(d, 'Create agency')
  await press(staff, 'Approve and invite administrator')
  d = dialog(staff)
  await d.getByLabel('Decision reason').fill('Onboarding review complete')
  await press(d, 'Approve and invite administrator')
  await press(staff, 'Invite agency member')
  assert.equal(await dialog(staff).getByLabel('Workspace', { exact: true }).count(), 0)
  await press(dialog(staff), 'Cancel')
  // Disable a preset permission at the agency level while retaining access management.
  await press(staff, 'Agency permissions')
  const checks = dialog(staff).getByRole('checkbox')
  await checks.last().waitFor()
  await dialog(staff).getByRole('checkbox', { name: 'reports', exact: true }).uncheck()
  await press(dialog(staff), 'Save changes')
  await dialog(staff).getByRole('heading', { name: agencyName, exact: true }).waitFor()
  const member = (await db.doc('hb_members/' + manager).get()).data()
  assert.equal(member.roleId, 'partner')
  const agencyId = member.org
  const mgrPage = await page()
  assert.deepEqual(await activate(mgrPage, manager), {
    org: agencyId,
    role: 'partner',
    agencies: [agencyId],
  })
  await press(mgrPage.locator('nav'), 'My agency')
  await press(mgrPage, agencyName)
  await press(mgrPage, 'Invite agency member')
  d = dialog(mgrPage)
  await d.getByLabel('Full name').fill('New adviser')
  await d.getByLabel('Invitation email').fill(adviser)
  await d.getByLabel('Role', { exact: true }).selectOption('agent')
  await press(d, 'Create invitation')
  await mgrPage.getByText(adviser + ' · Agency adviser', { exact: true }).waitFor()
  const advisorPage = await page()
  // Reopening activation for an previously created Auth account must offer sign-in.
  const existingPage = await page()
  await existingPage.goto(await invitation(manager))
  await existingPage.getByLabel('Password', { exact: true }).fill(pw)
  await existingPage.locator('form button.primary').click()
  await existingPage.getByRole('heading', { name: 'Welcome back.' }).waitFor()
  assert.equal(
    await existingPage.getByLabel('Email address', { exact: true }).inputValue(),
    manager,
  )
  await existingPage.context().close()
  await staff.goto(await invitation(adviser))
  await staff
    .getByRole('heading', { name: 'Switch accounts to activate this invitation' })
    .waitFor()
  assert.equal(
    await staff.getByRole('button', { name: 'Sign out and activate invitation' }).count(),
    1,
  )
  assert.deepEqual(await activate(advisorPage, adviser), {
    org: agencyId,
    role: 'agent',
    agencies: [agencyId],
  })
  assert.equal(
    await advisorPage.locator('nav').getByRole('button', { name: 'Roles & access' }).count(),
    0,
  )
  assert.deepEqual(errors, [])
  console.log(
    'Passed agency creation, approval and invitation, both email verifications, agency-specific role selection, roster, account switch prompt and scoped adviser sign-in.',
  )
} finally {
  await browser.close()
  // All test identities and records use fresh identifiers in the local demo project.
  const emails = [staffEmail, manager, adviser]
  const batch = db.batch()
  const agencies = await db.collection('hb_agencies').where('name', '==', agencyName).get()
  for (const doc of agencies.docs) {
    batch.delete(doc.ref)
  }
  for (const email of emails) {
    batch.delete(db.doc('hb_members/' + email))
    const messages = await db.collection('hb_messages').where('destination', '==', email).get()
    for (const doc of messages.docs) batch.delete(doc.ref)
    try {
      await auth.deleteUser((await auth.getUserByEmail(email)).uid)
    } catch (e) {
      if (e.code !== 'auth/user-not-found') throw e
    }
  }
  const audit = await db.collection('hb_audit').where('email', 'in', emails).get()
  for (const doc of audit.docs) batch.delete(doc.ref)
  await batch.commit()
  await db.terminate()
}
