// Run only through npm run test:firebase. Uses isolated demo project and loopback services.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const req = createRequire(new URL('../functions/package.json', import.meta.url))
const { initializeApp } = req('firebase-admin/app'),
  { getAuth } = req('firebase-admin/auth'),
  { getFirestore } = req('firebase-admin/firestore')
assert.equal(process.env.GCLOUD_PROJECT, 'demo-hallbridge')
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^(localhost|127\.0\.0\.1):/)
initializeApp({ projectId: 'demo-hallbridge' })
const fs = getFirestore(),
  admin = getAuth(),
  project = 'demo-hallbridge',
  stamp = new Date().toISOString()
const post = async (url, body, token) => {
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(body),
  })
  return { status: r.status, ...(await r.json()) }
}
const api = 'http://127.0.0.1:5001/' + project + '/asia-south1/workspace'
const firestore =
  'http://' +
  process.env.FIRESTORE_EMULATOR_HOST +
  '/v1/projects/' +
  project +
  '/databases/(default)/documents/'
async function actor(email, roleId, org) {
  const password = 'emulator-only-Password1'
  await admin.createUser({ email, emailVerified: true, password })
  await fs.doc('hb_members/' + email).set({
    id: email,
    name: email,
    email,
    roleId,
    org,
    status: 'Active',
    created: stamp,
    updated: stamp,
  })
  const login = await post(
    'http://' +
      process.env.FIREBASE_AUTH_EMULATOR_HOST +
      '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=sample',
    { email, password, returnSecureToken: true },
  )
  assert.ok(login.idToken)
  return login.idToken
}
const north = await actor('owner@example.test', 'partner', 'north'),
  south = await actor('south@example.test', 'partner', 'south'),
  staff = await actor('staff@example.test', 'administrator', 'hallbridge')
for (const id of ['north', 'south'])
  await fs.doc('hb_agencies/' + id).set({
    org: 'hallbridge',
    id,
    name: id,
    email: id + '@example.test',
    preference: 'Email only',
    status: 'Active',
    created: stamp,
    updated: stamp,
  })
await fs.doc('hb_courses/course').set({
  id: 'course',
  org: 'hallbridge',
  name: 'Management',
  campus: 'York',
  level: 'UG',
  intake: 'Autumn',
  required: ['Passport'],
  status: 'Active',
  created: stamp,
  updated: stamp,
})
const invoke = (token, d) => post(api, { data: d }, token)
assert.equal((await invoke(staff, { op: 'session' })).result.roleId, 'administrator')
assert.equal((await invoke(north, { op: 'session' })).result.org, 'north')
assert.equal(
  (
    await fetch(firestore + 'hb_members/owner@example.test', {
      headers: { Authorization: 'Bearer ' + north },
    })
  ).status,
  403,
)
const cmd = {
  requestId: crypto.randomUUID(),
  op: 'create',
  type: 'cases',
  data: {
    name: 'Student',
    email: 'student@example.test',
    phone: '+919100000000',
    preference: 'Email only',
    state: 'Delhi',
    city: 'Delhi',
    courseId: 'course',
  },
}
const created = await Promise.all([invoke(north, cmd), invoke(north, cmd)])
assert.equal(created[0].result, created[1].result)
assert.match(created[0].result, /^HB-/)
const id = created[0].result
assert.equal((await invoke(south, { op: 'list', type: 'cases' })).result.rows.length, 0)
const attachment = await invoke(north, {
  op: 'uploadFile',
  base64: Buffer.from('student evidence').toString('base64'),
  name: 'proof.txt',
})
assert.ok(attachment.result?.path, JSON.stringify(attachment))
const up = {
  type: 'cases',
  op: 'upload',
  id,
  requestId: crypto.randomUUID(),
  data: { document: 'Passport', file: attachment.result },
}
assert.ok((await invoke(south, up)).error)
assert.equal((await invoke(north, up)).result, id)
const draft = (await invoke(north, { op: 'list', type: 'cases' })).result.rows[0]
for (const document of draft.required.filter((k) => k !== 'Passport'))
  assert.equal(
    (await invoke(north, { ...up, requestId: crypto.randomUUID(), data: { ...up.data, document } }))
      .result,
    id,
  )
assert.equal(
  (
    await invoke(north, {
      op: 'submit',
      type: 'cases',
      id,
      requestId: crypto.randomUUID(),
      data: {},
    })
  ).result,
  id,
)
assert.equal(
  (await invoke(north, { op: 'list', type: 'messages' })).result.rows[0].status,
  'Queued',
)
const bucket = project + '.appspot.com',
  fileUrl =
    'http://127.0.0.1:9199/v0/b/' +
    bucket +
    '/o/' +
    encodeURIComponent(attachment.result.path) +
    '?alt=media'
assert.equal((await fetch(fileUrl, { headers: { Authorization: 'Bearer ' + north } })).status, 403)
const link = (
  await invoke(north, { op: 'download', type: 'cases', id, path: attachment.result.path })
).result.url
assert.equal(await (await fetch(link)).text(), 'student evidence')
await fs.doc('hb_agencies/north').update({ status: 'Blocked' })
assert.equal((await fetch(link)).status, 403)
assert.match((await invoke(north, { op: 'list', type: 'cases' })).error.message, /suspended/)
const { dailyTaskReminders } = await import('../functions/mail.js')
const dueRef = fs.doc('hb_tasks/reminder-test')
await dueRef.set({
  id: 'reminder-test',
  name: 'Confirm handover',
  org: 'hallbridge',
  owner: 'staff@example.test',
  due: '2020-01-01',
  updated: stamp,
  status: 'To do',
})
await dailyTaskReminders.run({})
await dailyTaskReminders.run({})
const reminders = await fs.collection('hb_messages').where('taskId', '==', 'reminder-test').get()
assert.equal(reminders.size, 1)
assert.equal(reminders.docs[0].data().destination, 'staff@example.test')
console.log(
  'Passed Firebase integration: authentication, password-only administrator access, rules, tenant isolation, retry safety, evidence upload, submission, outbox, blocked session.',
)
