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
const colleague = await actor('colleague@example.test', 'agent', 'north')
const officer = await actor('officer@example.test', 'officer', 'hallbridge')
const chatUpload = (
  await invoke(colleague, {
    op: 'uploadFile',
    purpose: 'agency-chat',
    base64: Buffer.from('team file').toString('base64'),
    name: 'team.txt',
  })
).result
const message = {
  type: 'chat',
  op: 'send',
  requestId: crypto.randomUUID(),
  data: { org: 'north', text: 'Team update', file: chatUpload },
}
const sent = await invoke(colleague, message)
assert.ok(sent.result)
assert.equal((await invoke(colleague, message)).result, sent.result)
for (const token of [north, colleague, staff]) {
  const page = await invoke(token, { op: 'chatPage', org: 'north' })
  assert.equal(page.result.rows[0].text, 'Team update')
  assert.equal(
    (await invoke(token, { op: 'chatFile', id: sent.result })).result.base64,
    Buffer.from('team file').toString('base64'),
  )
}
for (const token of [south, officer]) {
  assert.ok((await invoke(token, { op: 'chatPage', org: 'north' })).error)
  assert.ok((await invoke(token, { op: 'chatFile', id: sent.result })).error)
}
assert.equal((await invoke(south, { op: 'chatPage', org: 'south' })).result.rows.length, 0)
console.log(
  'Agency chat membership, administrator oversight, protected attachments and retry checks passed.',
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
const agencyLead = (
  await invoke(north, {
    type: 'leads',
    op: 'create',
    requestId: crypto.randomUUID(),
    data: { ...cmd.data, source: 'Visit', interest: 'Management', next: 'Call', due: '2027-01-04' },
  })
).result
assert.ok(agencyLead)
const applicationRequest = { ...cmd, data: { leadId: agencyLead, courseIds: ['course'] } }
assert.ok((await invoke(north, applicationRequest)).error)
assert.ok(
  (
    await invoke(north, {
      type: 'leads',
      op: 'status',
      requestId: crypto.randomUUID(),
      id: agencyLead,
      data: { status: 'Applied' },
    })
  ).result,
)
assert.ok((await invoke(south, applicationRequest)).error)
const created = await Promise.all([
  invoke(north, applicationRequest),
  invoke(north, applicationRequest),
])
assert.equal(created[0].result, created[1].result)
assert.match(created[0].result, /^HB-/)
const id = created[0].result
assert.equal((await invoke(south, { op: 'list', type: 'cases' })).result.rows.length, 0)
const courseRow = {
  university: 'CSV Test University',
  name: 'CSV Programme',
  campus: 'York',
  level: 'PG',
  intake: 'Spring',
  academicEntry: '70%',
  deposit: '500',
}
const bulk = (rows) => ({
  type: 'courses',
  op: 'bulkImport',
  requestId: crypto.randomUUID(),
  data: { rows },
})
assert.ok((await invoke(north, bulk([{ values: courseRow }]))).error)
const matching = await Promise.all([1, 2].map(() => invoke(staff, bulk([{ values: courseRow }]))))
assert.deepEqual(matching.map((r) => r.result[0].status).sort(), ['Created', 'Skipped'])
const imported = (await invoke(staff, { op: 'list', type: 'courses' })).result.rows.find(
  (r) => r.name === courseRow.name,
)
const update = {
  values: { ...courseRow, academicEntry: '75%' },
  id: imported.id,
  version: imported.updated,
}
delete update.values.deposit
assert.equal((await invoke(staff, bulk([update]))).result[0].status, 'Updated')
assert.equal(
  (await invoke(staff, bulk([{ ...update, values: { ...update.values, academicEntry: '80%' } }])))
    .result[0].status,
  'Skipped',
)
assert.equal((await fs.doc('hb_courses/' + imported.id).get()).data().deposit, '500')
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
const inCase = (op, data, extra = {}) => ({
  type: 'chat',
  op,
  requestId: crypto.randomUUID(),
  data: { org: 'north', caseId: id, ...data },
  ...extra,
})
const share = await invoke(
  colleague,
  inCase('send', { source: JSON.stringify(['Passport', 0, attachment.result.path]) }),
)
assert.ok(share.result)
const chatVersionCount = async () =>
  (await fs.doc('hb_cases/' + id).get()).data().docs.Passport.versions.length
assert.equal(await chatVersionCount(), 1)
assert.ok(
  (
    await invoke(
      colleague,
      inCase('organize', { pin: true, tags: ['Passport'] }, { id: share.result }),
    )
  ).result,
)
const thread = await invoke(staff, { op: 'chatPage', org: 'north', caseId: id })
assert.equal(thread.result.pins[0].file.name, 'proof.txt')
assert.deepEqual(thread.result.pins[0].tags, ['Passport'])
assert.ok((await invoke(south, { op: 'chatPage', org: 'north', caseId: id })).error)
assert.ok((await invoke(south, { op: 'chatFile', id: share.result, caseId: id })).error)
assert.equal(
  (await invoke(colleague, { op: 'chatFile', id: share.result, caseId: id })).result.base64,
  Buffer.from('student evidence').toString('base64'),
)
await fs
  .doc('hb_roles/chat-reader')
  .set({ id: 'chat-reader', org: 'north', name: 'Application reader', grants: ['admissions'] })
const chatReader = await actor('chat-reader@example.test', 'chat-reader', 'north')
const restricted = await invoke(chatReader, { op: 'chatPage', org: 'north', caseId: id })
assert.equal(restricted.result.rows.find((m) => m.id === share.result).restricted, true)
assert.equal(restricted.result.pins.length, 0)
assert.ok((await invoke(chatReader, { op: 'chatFile', id: share.result, caseId: id })).error)
assert.ok(
  (
    await invoke(
      chatReader,
      inCase('send', { source: JSON.stringify(['Passport', 0, attachment.result.path]) }),
    )
  ).error,
)
const card = await invoke(north, inCase('send', { form: 'upload' }))
assert.ok(card.result)
const caseUpload = inCase('caseAction', {
  action: 'upload',
  values: { document: 'Passport', file: attachment.result },
})
assert.ok((await invoke(north, caseUpload)).result)
assert.equal((await invoke(north, caseUpload)).result, (await invoke(north, caseUpload)).result)
assert.equal(await chatVersionCount(), 2)
console.log(
  'Application threads, scoped downloads, pins, tags, forms and share-without-copy checks passed.',
)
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
for (const [suffix, link] of [
  ['application', { caseId: id }],
  ['enquiry', { leadId: 'qa-reminder-enquiry' }],
  ['missing', { caseId: 'qa-missing-application' }],
]) {
  await fs
    .doc('hb_tasks/reminder-' + suffix)
    .set({ ...(await dueRef.get()).data(), id: 'reminder-' + suffix, ...link })
}
await fs.doc('hb_leads/qa-reminder-enquiry').set({ org: 'hallbridge', name: 'Anjali <Shah>' })
await fs
  .doc('hb_tasks/reminder-foreign')
  .set({
    ...(await dueRef.get()).data(),
    id: 'reminder-foreign',
    org: 'south',
    owner: 'south@example.test',
    caseId: id,
  })
await dailyTaskReminders.run({})
await dailyTaskReminders.run({})
const reminders = await fs.collection('hb_messages').where('taskId', '==', 'reminder-test').get()
assert.equal(reminders.size, 1)
assert.equal(reminders.docs[0].data().destination, 'staff@example.test')
for (const [suffix, label] of [
  ['application', 'Application for Student'],
  ['enquiry', 'Enquiry from Anjali <Shah>'],
  ['missing', null],
  ['foreign', null],
  ['test', null],
]) {
  const rows = await fs
    .collection('hb_messages')
    .where('taskId', '==', 'reminder-' + suffix)
    .get()
  assert.equal(rows.size, 1)
  const m = rows.docs[0].data()
  assert.match(m.text, /Due: 1 January 2020/)
  assert.ok(![m.subject, m.html, m.text].some((value) => value.includes(m.reference)))
  if (label) assert.ok(m.text.includes(label))
  else assert.doesNotMatch(m.text, /Application for|Enquiry from/)
  if (suffix === 'application') assert.match(m.text, /Management.*Autumn/)
  if (suffix === 'enquiry') assert.ok(m.html.includes('Anjali &lt;Shah&gt;'))
}
console.log(
  'Passed Firebase integration: authentication, password-only administrator access, rules, tenant isolation, retry safety, evidence upload, submission, outbox, blocked session.',
)

const leadCommand = async (type, op, data, id) => {
  const response = await invoke(staff, {
    type,
    op,
    data,
    ...(id ? { id } : {}),
    requestId: crypto.randomUUID(),
  })
  assert.ok(response.result, response.error?.message)
  return response.result
}
const secondCourse = {
  ...(await fs.doc('hb_courses/course').get()).data(),
  id: 'other-university',
  university: 'Other University',
}
await fs.doc('hb_courses/' + secondCourse.id).set(secondCourse)
const enquiry = await leadCommand('leads', 'create', {
  ...cmd.data,
  email: 'registration@example.test',
  source: 'Walk in',
  interest: 'Management',
  due: '2027-01-04',
  next: 'Call',
})
await leadCommand('leads', 'status', { status: 'Applied' }, enquiry)
const registeredCase = await leadCommand(
  'leads',
  'register',
  { courseIds: ['course', secondCourse.id] },
  enquiry,
)
const registration = (await fs.doc('hb_leads/' + enquiry).get()).data()
assert.equal(registration.caseIds.length, 2)
const sharedFile = (
  await invoke(staff, {
    op: 'uploadFile',
    name: 'passport.txt',
    base64: Buffer.from('synthetic passport').toString('base64'),
  })
).result
await leadCommand('cases', 'upload', { document: 'Passport', file: sharedFile }, registeredCase)
const otherCase = registration.caseIds.find((key) => key !== registeredCase)
const sibling = (await fs.doc('hb_cases/' + otherCase).get()).data()
assert.equal(sibling.docs.Passport.versions[0].file.path, sharedFile.path)
const stored = (await fs.doc('hb_objects/' + sharedFile.path.split('/').at(-1)).get()).data()
assert.ok(registration.caseIds.every((key) => stored.refs.includes('hb_cases/' + key)))
console.log(
  'Registered two university applications atomically and verified both reference one storage object.',
)
const advance = (op, data) => leadCommand('cases', op, data, registeredCase)
const application = async () => (await fs.doc('hb_cases/' + registeredCase).get()).data()
for (const document of (await application()).required) await advance('upload', { document, file: sharedFile })
await advance('submit', {})
const day = stamp.slice(0, 10),
  appointment = { appointment: day + 'T10:00', timezone: 'Asia/Kolkata', owner: 'staff@example.test' }
await advance('offer', {
  conditions: 'Transcript',
  recipients: 'sample@example.test',
  file: sharedFile,
  date: day,
})
await advance('mock', appointment)
const task = (await fs.collection('hb_tasks').where('caseId', '==', registeredCase).get()).docs
  .map((d) => d.data())
  .find((t) => t.operation === 'mockTwo')
await leadCommand(
  'tasks',
  'perform',
  { caseVersion: (await application()).updated, values: { ...appointment, feedback: 'First mock complete' } },
  task.id,
)
await advance('formalBooking', { ...appointment, feedback: 'Second mock complete' })
await advance('pci', { date: day, result: 'Passed', notes: 'Passed' })
for (const [reference, amount] of [
  ['A', 600],
  ['B', 400],
])
  await advance('payment', {
    reference,
    amount,
    currency: 'GBP',
    date: day,
    verification: 'Verified',
    file: sharedFile,
  })
await advance('depositReview', { tuition: 2000 })
assert.equal((await application()).docs['Pre-CAS financial evidence'].status, 'Requested')
await advance('casLetter', { reference: 'TEST-CAS', date: day, file: sharedFile })
await advance('upload', { document: 'Pre-CAS financial evidence', file: sharedFile })
await advance('review', {
  document: 'Pre-CAS financial evidence',
  status: 'Accepted',
  reason: 'Reviewed',
})
await advance('review', {
  document: 'Approved-clinic TB certificate',
  status: 'Not applicable',
  reason: 'Checklist reviewed',
})
await advance('financeReview', { status: 'Requirements met', notes: 'Checked' })
await advance('clearConditions', { notes: 'Satisfied' })
await advance('cas', { reference: 'TEST-CAS', date: day })

await advance('visaChecklist', {
  visaCircumstances: [],
  confirmation: 'Checked against the individual UKVI checklist',
})
for (const document of ['Passport', ...(await application()).visaRequired]) {
  await advance('upload', { document, file: sharedFile })
  await advance('review', { document, status: 'Accepted', reason: 'Reviewed sample visa evidence' })
}
await advance('visa', { reference: 'TEST-GWF', date: day })
await advance('outcome', {
  result: 'Granted',
  date: day,
  reason: 'Practice visa outcome',
  file: sharedFile,
})
await advance('travel', { planned: day, actual: day })
await advance('enrol', { result: 'Deferred', date: day, source: 'Practice registrar' })
await advance('enrol', { result: 'Enrolled', date: day, source: 'Practice registrar', file: sharedFile })
assert.equal((await application()).stage, 'Enrolled')
assert.ok((await application()).closed)
console.log(
  'Passed production-handler journey through both mocks, formal PCI, deposit, financial review, CAS, visa, arrival, deferral and enrolment.',
)
