import test from 'node:test'
import assert from 'node:assert/strict'
import { command, identity, types, visible } from '../functions/lib/engine.js'
import { baseRoles, renderMessage, categories } from '../functions/lib/catalog.js'
import { projectRow } from '../functions/lib/operations.js'
function fixture() {
  const data = Object.fromEntries(types.map((t) => [t, new Map()])),
    admin = {
      org: 'hallbridge',
      name: 'Admin',
      email: 'admin@example.test',
      grants: baseRoles[0][2],
    }
  const db = {
    get: async (t, k) => data[t].get(k),
    find: async (t, k, v) => [...data[t].values()].filter((r) => r[k] === v),
    put(t, r) {
      data[t].set(r.id, r)
    },
    remove(t, k) {
      data[t].delete(k)
    },
  }
  db.put('members', { ...admin, id: admin.email, status: 'Active', roleId: 'administrator' })
  db.put('courses', {
    id: 'programme',
    org: 'hallbridge',
    name: 'Management',
    internationalFee: '£2,000 full course',
    intake: 'September',
    campus: 'York',
    level: 'UG',
    required: ['Passport'],
    status: 'Active',
  })
  const student = {
    name: 'Test Student',
    email: 'student@example.test',
    phone: '+919000000000',
    preference: 'Email and WhatsApp',
    city: 'Pune',
    state: 'Maharashtra',
    courseId: 'programme',
  }
  const time = '2026-12-15T12:00:00Z'
  const act = (type, op, d, id, actor = admin) =>
    command(db, actor, { type, op, data: d, id }, time, () => crypto.randomUUID())
  const createApplication = async (profile, actor = admin) => {
    const leadId = crypto.randomUUID()
    db.put('leads', { ...profile, id: leadId, org: actor.org, status: 'Applied', history: [] })
    return act(
      'cases',
      'create',
      {
        leadId,
        courseIds: [profile.courseId],
        admissionsCircumstances: profile.admissionsCircumstances,
      },
      null,
      actor,
    )
  }
  return { data, db, admin, student, act, createApplication }
}
const file = { path: 'evidence/test/upload', name: 'evidence.pdf' }
test('direct enquiry converts, documents are versioned, retest and visa evidence persist', async () => {
  const { createApplication, act, admin, db, student } = fixture()
  const lead = await act('leads', 'create', {
    ...student,
    source: 'Fair',
    interest: 'Management',
    owner: admin.email,
    next: 'Call student',
    due: '2026-12-20',
  })
  await act('messages', 'compose', {
    leadId: lead,
    category: 'followup',
    channels: ['Email'],
    detail: 'Confirm course',
  })
  await act('leads', 'status', { status: 'Applied' }, lead)
  const id = await act('leads', 'convert', { courseId: 'programme' }, lead)
  const step = (op, d = {}) => act('cases', op, d, id)
  await assert.rejects(step('submit'), /checklist/)
  for (const document of (await db.get('cases', id)).required)
    await step('upload', { document, file })
  await step('submit')
  assert.equal((await db.get('leads', lead)).status, 'Applied')
  assert.equal((await db.find('messages', 'reference', lead)).length, 1)
  await step('assign', { owner: admin.email, next: 'Assess file', due: '2026-12-23' })
  // Continue this regression with a record already on the legacy assessment path.
  db.put('cases', {
    ...(await db.get('cases', id)),
    stage: 'Submitted',
    applicationWorkflow: false,
  })
  await step('assess', { notes: 'Reviewing' })
  await step('query', { document: 'Passport', reason: 'Clearer copy' })
  await step('upload', { document: 'Passport', file })
  for (const document of (await db.get('cases', id)).required)
    await step('review', { document, status: 'Accepted', reason: 'Verified' })
  await step('ready', { notes: 'Ready' })
  await step('offer', {
    conditions: 'English test',
    recipients: student.email,
    file,
    date: '2026-12-15',
  })
  await step('mock', {
    appointment: '2026-12-15T15:00',
    timezone: 'Asia/Kolkata',
    owner: admin.email,
  })
  const appointment = {
    appointment: '2026-12-16T10:00',
    timezone: 'Asia/Kolkata',
    owner: admin.email,
  }
  await assert.rejects(step('pci', { result: 'Passed' }), /stage/)
  const mockTask = (await db.find('tasks', 'caseId', id)).find((t) => t.operation === 'mockTwo')
  await assert.rejects(
    act('tasks', 'status', { status: 'Done' }, mockTask.id),
    /linked application/,
  )
  await act(
    'tasks',
    'perform',
    {
      caseVersion: (await db.get('cases', id)).updated,
      values: { ...appointment, feedback: 'Prepared', mockResult: 'Failed' },
    },
    mockTask.id,
  )
  assert.equal((await db.get('tasks', mockTask.id)).status, 'Done')
  await step('formalBooking', {
    ...appointment,
    feedback: 'Ready for formal interview',
    mockResult: 'Passed',
  })
  await step('pci', { result: 'Pending', notes: 'Awaiting decision', date: '2026-12-15' })
  await step('resit', { ...appointment, reason: 'University requires another interview' })
  await assert.rejects(step('resit', appointment), /stage/)
  await step('pci', { result: 'Passed', notes: 'Second attempt', date: '2026-12-16' })
  await assert.rejects(step('depositReview', { tuition: 2000 }), /50%/)
  await step('payment', {
    amount: 1000,
    currency: 'GBP',
    reference: 'TX',
    date: '2026-12-16',
    verification: 'Verified',
    file,
  })
  await assert.rejects(
    step('payment', {
      amount: 1000,
      currency: 'GBP',
      reference: 'TX',
      date: '2026-12-16',
      verification: 'Verified',
      file,
    }),
    /already/,
  )
  await step('casLetter', { reference: 'CAS-101', date: '2026-12-17', file })
  await step('depositReview', { tuition: 2000 })
  const cas = { reference: 'CAS-101', date: '2026-12-17' }
  await assert.rejects(step('cas', cas), /financial and TB/)
  await assert.rejects(
    step('financeReview', { status: 'Requirements met', notes: 'Checked' }),
    /financial evidence/,
  )
  await step('upload', { document: 'Pre-CAS financial evidence', file })
  await step('review', {
    document: 'Pre-CAS financial evidence',
    status: 'Accepted',
    reason: 'Confirmed',
  })
  await step('review', {
    document: 'Approved-clinic TB certificate',
    status: 'Not applicable',
    reason: 'Individual checklist reviewed',
  })
  await step('financeReview', { status: 'Requirements met', notes: 'Confirmed' })
  await assert.rejects(step('cas', cas), /offer conditions/)
  await step('clearConditions', { notes: 'English condition satisfied' })
  await step('cas', cas)
  const visa = { reference: 'GWF123', date: '2026-12-17' }
  await assert.rejects(step('visa', visa), /requirements first/)
  await step('visaChecklist', {
    confirmation: 'Checked against the individual UKVI checklist',
    visaCircumstances: [
      'Using funds held by a parent or legal guardian',
      'Applicant will be under 18 at visa application',
    ],
  })
  await assert.rejects(step('visa', visa), /Parent or guardian bank evidence/)
  const documents = (await db.get('cases', id)).visaRequired
  assert.equal(documents.length, 4)
  for (const document of documents) {
    await step('upload', { document, file })
    await step('review', { document, status: 'Accepted', reason: 'Verified' })
  }
  await step('visa', visa)
  await step('outcome', { result: 'Granted', reason: 'Decision received', date: '2026-12-18' })
  await step('travel', { planned: '2027-01-05', actual: '2027-01-06' })
  await step('enrol', { result: 'Enrolled', date: '2027-01-10', source: 'University' })
  const r = await db.get('cases', id)
  assert.equal(r.stage, 'Enrolled')
  assert.equal(r.docs.Passport.versions.length, 2)
  assert.equal(r.history.filter((e) => e.action === 'Record formal PCI').length, 2)
  const repeat = await createApplication({ ...student, studentId: r.studentId })
  assert.notEqual(repeat, id)
  assert.equal((await db.get('cases', repeat)).studentId, r.studentId)
})
test('agency role delegation, suspension, scope and internal note isolation', async () => {
  const { createApplication, act, db, student } = fixture()
  db.put('agencies', { id: 'north', org: 'hallbridge', status: 'Active' })
  db.put('members', {
    id: 'agent@example.test',
    email: 'agent@example.test',
    name: 'Agent',
    org: 'north',
    roleId: 'partner',
    status: 'Active',
  })
  const a = await identity(db, 'agent@example.test')
  const id = await createApplication(student, a)
  const other = await createApplication(student)
  assert.equal(visible(a, 'cases', await db.get('cases', other)), false)
  await assert.rejects(act('cases', 'upload', { document: 'Passport', file }, other, a))
  await assert.rejects(act('roles', 'create', { name: 'Too broad', grants: ['hr'] }, null, a))
  const role = await act(
    'roles',
    'create',
    { name: 'Case reader', grants: ['admissions'] },
    null,
    a,
  )
  await act(
    'members',
    'create',
    { name: 'Reviewer', email: 'reviewer@example.test', roleId: role },
    null,
    a,
  )
  const reviewer = await identity(db, 'reviewer@example.test')
  assert.equal(visible(reviewer, 'cases', await db.get('cases', id)), true)
  db.put('agencies', { id: 'south', status: 'Active' })
  db.put('members', { ...a, id: 'south@example.test', email: 'south@example.test', org: 'south' })
  const separate = await identity(db, 'south@example.test')
  assert.equal(visible(separate, 'cases', await db.get('cases', id)), false)
  assert.equal(visible(separate, 'members', await db.get('members', reviewer.email)), false)
  await act('cases', 'note', { notes: 'Internal only' }, id)
  assert.equal(visible(a, 'notes', (await db.find('notes', 'reference', id))[0]), false)
  await act('agencies', 'status', { status: 'Blocked', reason: 'Suspended' }, 'north')
  await assert.rejects(identity(db, a.email), /suspended/)
  assert.equal((await db.get('cases', id)).org, 'north')
})
test('salary, approval, payroll, bank deductions and employee privacy', async () => {
  const { act, db } = fixture()
  const emp = await act('employees', 'create', {
    name: 'Employee',
    email: 'e@example.test',
    manager: 'm@example.test',
    position: 'Assessor',
    department: 'Admissions',
    date: '2026-01-01',
    basic: '10000',
    hra: '3000',
    special: '2000',
    bank: 'private',
  })
  const bonus = await act('bonuses', 'create', {
    employee: emp,
    month: '2026-12',
    amount: '500',
    reason: 'Performance',
  })
  await act('bonuses', 'status', { status: 'Approved' }, bonus)
  const pay = await act('payroll', 'create', {
    employee: emp,
    month: '2026-12',
    paidDays: '30',
    periodDays: '30',
    pf: '1000',
    tax: '200',
    tds: '500',
  })
  const r = await db.get('payroll', pay)
  assert.equal(r.net, 13800)
  const employee = { email: 'e@example.test', org: 'hallbridge', grants: ['self'] }
  assert.equal(visible(employee, 'payroll', r), false)
  await act('payroll', 'status', { status: 'Approved' }, pay)
  assert.equal(visible(employee, 'payroll', await db.get('payroll', pay)), true)
  await act('payroll', 'status', { status: 'Paid' }, pay)
  assert.equal((await db.get('bonuses', bonus)).status, 'Paid')
  const manager = { ...employee, email: 'm@example.test' }
  assert.equal(projectRow(manager, 'employees', await db.get('employees', emp)).bank, undefined)
})
test('retention requires approved elapsed policy and releases all holds', async () => {
  const { act, db, admin } = fixture()
  db.put('cases', {
    id: 'old',
    org: 'hallbridge',
    closed: '2020-01-01T00:00:00Z',
    name: 'Student',
    docs: {},
    history: [],
    stage: 'Rejected',
  })
  await assert.rejects(act('cases', 'dispose', { reason: 'approved' }, 'old'))
  await act('policies', 'configure', { years: '2', reason: 'Owner decision' })
  await act('cases', 'hold', { reason: 'Review' }, 'old')
  await assert.rejects(act('cases', 'dispose', { reason: 'approved' }, 'old'))
  await act('cases', 'release', { reason: 'Review complete' }, 'old')
  await act('cases', 'dispose', { reason: 'approved' }, 'old')
  assert.equal((await db.get('cases', 'old')).name, 'Anonymised record')
})
test('every category renders HTML and text, escaping recipient content', () => {
  for (const k of Object.keys(categories)) {
    const m = renderMessage(k, 'A < B', 'HB-1', '<custom>')
    assert.ok(m.html.includes('&lt;custom&gt;'))
    assert.ok(m.text.includes('<custom>'))
    assert.ok(m.subject)
  }
})
test('independent approval binds the requested action to the case revision', async () => {
  const { createApplication, act, db, admin, student } = fixture()
  const id = await createApplication(student)
  const row = await db.get('cases', id)
  db.put('cases', { ...row, stage: 'Assessment' })
  await act('controls', 'create', {
    operation: 'reject',
    secondReview: 'Required',
    evidence: 'Optional',
  })
  const approval = await act(
    'cases',
    'reject',
    { reason: 'Entry requirements', date: '2026-12-15' },
    id,
  )
  assert.equal((await db.get('cases', id)).stage, 'Assessment')
  await assert.rejects(
    act('approvals', 'approve', { notes: 'Reviewed' }, approval),
    /different officer/,
  )
  await act('approvals', 'approve', { notes: 'Reviewed' }, approval, {
    ...admin,
    email: 'second@example.test',
    name: 'Second officer',
  })
  assert.equal((await db.get('cases', id)).stage, 'Rejected')
})

test('communications preserve recipient isolation and route ambiguous replies to matching', async () => {
  const { createApplication, act, db, student } = fixture()
  for (const id of ['north', 'south'])
    db.put('agencies', {
      id,
      org: 'hallbridge',
      name: id,
      email: id + '@example.test',
      phone: '+919999999999',
      status: 'Active',
      announcements: 'Opted in',
      preference: 'Email and WhatsApp',
    })
  await act('messages', 'compose', {
    category: 'appreciation',
    agencies: ['north', 'south'],
    channels: ['Email', 'WhatsApp'],
    detail: 'Thank you',
  })
  const north = {
    email: 'n@example.test',
    org: 'north',
    name: 'North',
    grants: ['admissions', 'intake', 'messages'],
  }
  const m = await db.find('messages', 'category', 'appreciation')
  assert.equal(m.length, 4)
  assert.equal(m.filter((r) => visible(north, 'messages', r)).length, 2)
  assert.ok(m.every((r) => !r.text.includes('@example.test')))
  const shared = m.find((r) => r.org === 'north')
  await act('messages', 'reply', { text: 'Acknowledged' }, shared.id, north)
  const ref = await createApplication(student, north)
  await createApplication(student)
  await act('messages', 'compose', {
    caseId: ref,
    student: true,
    category: 'followup',
    channels: ['Email'],
  })
  const privateMessage = (await db.find('messages', 'reference', ref))[0]
  assert.equal(visible(north, 'messages', privateMessage), false)
  const incoming = await act('messages', 'incoming', {
    name: student.name,
    channel: 'Email',
    text: 'A reply',
    destination: student.email,
  })
  assert.equal((await db.get('messages', incoming)).status, 'Unmatched')
  await act('messages', 'link', { caseId: ref }, incoming)
  assert.equal((await db.get('messages', incoming)).reference, ref)
})
test('programme availability is checked again when submitting a saved draft', async () => {
  const { createApplication, act, db, student } = fixture()
  const draft = await createApplication(student)
  await act('cases', 'upload', { document: 'Passport', file }, draft)
  await act('courses', 'status', { status: 'Archived' }, 'programme')
  await assert.rejects(act('cases', 'submit', {}, draft), /no longer available/)
  assert.equal((await db.get('cases', draft)).stage, 'Application Received')
})
test('role preset changes and agency-wide permission caps take effect on the next request', async () => {
  const { act, db } = fixture()
  db.put('agencies', { id: 'north', org: 'hallbridge', status: 'Active' })
  db.put('members', {
    id: 'user@example.test',
    email: 'user@example.test',
    name: 'Reader',
    org: 'north',
    roleId: 'agent',
    status: 'Active',
  })
  await act('roles', 'preset', {
    org: 'north',
    preset: 'agent',
    name: 'Case reader',
    grants: ['admissions', 'evidence'],
  })
  let a = await identity(db, 'user@example.test')
  assert.deepEqual(a.grants, ['admissions', 'evidence'])
  await act('agencies', 'permissions', { grants: ['admissions'] }, 'north')
  a = await identity(db, 'user@example.test')
  assert.deepEqual(a.grants, ['admissions'])
})

test('PG and individual requirements use only the approved catalogue', async () => {
  const { createApplication, act, db, student } = fixture()
  const programme = await act('courses', 'create', {
    name: 'Design',
    level: 'PG',
    campus: 'York',
    intake: 'September',
    required: ['Portfolio'],
  })
  const id = await createApplication({
    ...student,
    courseId: programme,
    admissionsCircumstances: ['Previously held a UK visa'],
  })
  const r = await db.get('cases', id)
  for (const k of [
    'UG transcript',
    'UG degree certificate',
    'Portfolio',
    'Previous UK visas',
    'English language evidence',
    'Academic references',
    'CV',
    'Statement of purpose',
  ])
    assert.ok(r.required.includes(k))
  assert.ok(!r.required.includes('PG degree certificate'))
  await assert.rejects(act('cases', 'upload', { document: 'Other evidence', file }, id), /Invalid/)
  await assert.rejects(
    act('courses', 'create', {
      name: 'Bad',
      level: 'UG',
      intake: 'Sept',
      campus: 'York',
      required: ['Approved-clinic TB certificate'],
    }),
    /Invalid/,
  )
})

test('a final-year master’s applicant supplies interim evidence at admission and final qualifications before CAS', async () => {
  const { createApplication, act, db, student } = fixture()
  const courseId = await act('courses', 'create', {
    name: 'Data Science',
    level: 'PG',
    campus: 'London',
    intake: 'Spring',
  })
  const id = await createApplication({
    ...student,
    courseId,
    admissionsCircumstances: ['Applying for a master’s while completing a bachelor’s degree'],
  })
  const r = await db.get('cases', id)
  assert.ok(r.required.includes('Interim undergraduate transcript'))
  assert.ok(!r.required.includes('UG degree certificate'))
  assert.deepEqual(r.casRequired, ['UG transcript', 'UG degree certificate'])
  db.put('cases', {
    ...r,
    stage: 'Financial and TB documents',
    history: [{ action: 'Record payment', verification: 'Verified' }],
  })
  await assert.rejects(
    act('cases', 'cas', { reference: 'test', date: '2027-01-01', file }, id),
    /final qualification/,
  )
})

test('stage handovers and replies stay on their application and remain visible to the next employee', async () => {
  const { createApplication, act, db, student, admin, data } = fixture()
  const id = await createApplication(student)
  const r = await db.get('cases', id)
  db.put('cases', { ...r, stage: 'Submitted' })
  await act(
    'cases',
    'assess',
    { notes: 'Assessment opened', handoff: 'Check the certified translation' },
    id,
  )
  const root = [...data.notes.values()].find((n) => n.reference === id)
  assert.equal(root.name, 'Check the certified translation')
  assert.equal(root.stage, 'Assessment')
  const officer = { ...admin, email: 'second@example.test', grants: ['admissions'] }
  assert.equal(visible(officer, 'notes', root), true)
  const reply = await act(
    'cases',
    'note',
    { notes: 'Translation reviewed', parentId: root.id },
    id,
    officer,
  )
  assert.equal((await db.get('notes', reply)).threadId, root.id)
  const second = await createApplication({ ...student, email: 's2@example.test' })
  await assert.rejects(
    act('cases', 'note', { notes: 'wrong application', parentId: root.id }, second, officer),
  )
  assert.equal(visible({ ...officer, org: 'agency' }, 'notes', root), false)
  assert.ok(!(await db.get('cases', id)).history.some((e) => e.handoff))
})
test('admission estimate counts programme decisions and observes its minimum cohort', async () => {
  const { offerEstimate } = await import('../functions/lib/admissions.js')
  const app = { id: 'current', courseId: 'p' }
  const rows = Array.from({ length: 10 }, (_, i) => ({
    id: String(i),
    courseId: 'p',
    stage: i < 7 ? 'Conditional offer' : 'Rejected',
    entryProfile: 'meets',
  }))
  assert.deepEqual(
    offerEstimate(
      app,
      [...rows, { ...app, stage: 'Rejected' }, { id: 'open', stage: 'Draft', courseId: 'p' }],
      [],
      'meets',
    ),
    { offers: 7, decisions: 10, percent: 70 },
  )
  assert.equal(offerEstimate(app, rows.slice(1), [], 'meets').percent, null)
})

test('every CRM template has an actionable button and the same destination in plain text', () => {
  for (const kind of Object.keys(categories)) {
    const { html, text } = renderMessage(kind, 'Test', 'HB-1 & 2', 'Please review')
    const primary = html.match(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/)
    assert.ok(primary, kind)
    const url = new URL(primary[1].replaceAll('&amp;', '&'))
    assert.ok(text.includes(primary[2].replaceAll('&amp;', '&') + ': ' + url.href), kind)
    if (url.protocol === 'mailto:') {
      assert.equal(url.pathname, 'connect@hallbridgecrm.com')
      assert.ok(url.searchParams.get('subject').includes('HB-1 & 2'))
    } else assert.equal(url.origin, 'https://hallbridgecrm.web.app')
  }
})

test('an internal and agency role can be created together within the agency ceiling', async () => {
  const { db, act } = fixture()
  db.put('agencies', { id: 'north', status: 'Active', allowedRights: ['admissions', 'access'] })
  const role = { name: 'Case viewer', grants: ['admissions'], org: 'north', alsoInternal: 'Yes' }
  const id = await act('roles', 'create', role)
  assert.equal((await db.get('roles', id)).org, 'north')
  assert.deepEqual((await db.find('roles', 'org', 'hallbridge'))[0].grants, ['admissions'])
  await assert.rejects(act('roles', 'create', { ...role, grants: ['tasks'] }))
  const member = {
    org: 'north',
    name: 'Partner',
    email: 'partner@example.test',
    grants: ['access', 'admissions'],
  }
  await assert.rejects(act('roles', 'create', role, null, member))
})
test('partner notices stay in the intended workspace and retain replies and read receipts', async () => {
  const { db, act } = fixture()
  db.put('agencies', { id: 'north', name: 'North', status: 'Active', announcements: 'Opted in' })
  const notice = await act('messages', 'postNotice', {
    category: 'agency',
    recipients: ['north'],
    title: 'June intake',
    text: 'Check the updated dates.',
    file,
  })
  const partner = {
    org: 'north',
    email: 'partner@example.test',
    name: 'Partner',
    grants: ['messages'],
  }
  await act('messages', 'read', {}, notice, partner)
  const row = await db.get('messages', notice)
  assert.deepEqual(row.file, file)
  assert.deepEqual(row.readBy, [partner.email])
  assert.equal(visible({ ...partner, org: 'south' }, 'messages', row), false)
  const reply = await act('messages', 'reply', { text: 'Reviewed' }, notice, partner)
  assert.equal((await db.get('messages', reply)).parent, notice)
  await act('messages', 'archiveNotice', {}, notice)
  assert.equal((await db.get('messages', notice)).status, 'Archived')
})

test('registration shares student evidence and retains independent university outcomes', async () => {
  const { act, db, admin, student } = fixture()
  for (const id of ['second', 'third'])
    db.put('courses', { ...(await db.get('courses', 'programme')), id, university: id })
  const adviser = {
    ...(await db.get('members', admin.email)),
    id: 'adviser@example.test',
    email: 'adviser@example.test',
    roleId: 'counsellor',
  }
  db.put('members', adviser)
  const lead = await act('leads', 'create', {
    ...student,
    source: 'Visit',
    interest: 'Management',
    next: 'Call',
    due: '2026-12-20',
    zipCode: '00112',
    destination: 'UK',
  })
  assert.equal((await db.get('leads', lead)).owner, adviser.id)
  await act(
    'leads',
    'status',
    { status: 'Contacted', reason: 'Spoke to student', due: '2026-12-22' },
    lead,
    await identity(db, adviser.email),
  )
  await assert.rejects(
    act('cases', 'create', { leadId: lead, courseIds: ['programme'] }),
    /Applied/,
  )
  await assert.rejects(act('cases', 'create', student), /country|passport/i)
  await act('leads', 'status', { status: 'Applied' }, lead)
  const first = await act('cases', 'create', { leadId: lead, courseIds: ['programme', 'second'] })
  const registered = await db.get('leads', lead)
  const second = registered.caseIds[1]
  assert.equal(registered.status, 'Applied')
  assert.equal((await db.get('cases', second)).studentId, registered.studentId)
  assert.equal((await db.get('cases', first)).zipCode, '00112')
  await assert.rejects(act('leads', 'addUniversity', { courseIds: ['second'] }, lead), /already/)
  const upload = (id, document) =>
    act(
      'cases',
      'upload',
      { document, file: { path: 'evidence/test/' + id + '-' + document, name: document + '.pdf' } },
      id,
    )
  for (const label of (await db.get('cases', first)).required) await upload(first, label)
  const sibling = await db.get('cases', second)
  assert.deepEqual(sibling.docs.Passport, (await db.get('cases', first)).docs.Passport)
  assert.equal(sibling.docs['Statement of purpose'], undefined)
  const third = await act('leads', 'addUniversity', { courseIds: ['third'] }, lead)
  assert.deepEqual((await db.get('cases', third)).docs.Passport, sibling.docs.Passport)
  await assert.rejects(act('cases', 'submit', {}, second), /checklist/)
  await upload(second, 'Statement of purpose')
  for (const id of [first, second]) await act('cases', 'submit', {}, id)
  for (const document of (await db.get('cases', first)).required)
    await act('cases', 'review', { document, status: 'Accepted', reason: 'Verified' }, first)
  await act('cases', 'sendForSubmission', {}, first)
  await act('cases', 'ysj', { date: '2026-12-21', reference: 'YSJ', notes: 'Submitted' }, first)
  await act('cases', 'reject', { date: '2026-12-21', reason: 'University decision' }, second)
  await act('cases', 'universityOffer', { date: '2026-12-22', file }, first)
  const offered = await db.get('cases', first)
  assert.equal(offered.stage, 'Conditional Offer Issued')
  assert.equal((await db.get('cases', second)).stage, 'Rejected')
  assert.equal((await db.get('cases', third)).stage, 'Application Received')
  assert.equal(
    projectRow({ ...admin, grants: ['evidence'] }, 'cases', offered).history.at(-1).file,
    undefined,
  )
  assert.deepEqual(offered.history.at(-1).file, file)
})

test('application picker permissions and eligibility are enforced when saving', async () => {
  const { db, act, student, admin } = fixture()
  const intake = { ...admin, grants: ['intake', 'admissions'] }
  const lead = { ...student, id: 'eligible', org: admin.org, history: [], status: 'Applied' }
  for (const status of ['New', 'Ready to apply', 'Application drafted', 'Closed']) {
    const row = { ...lead, status }
    db.put('leads', row)
    assert.equal(visible(intake, 'leads', row), false)
    await assert.rejects(
      act('cases', 'create', { leadId: lead.id, courseId: 'programme' }, null, intake),
    )
  }
  db.put('leads', { ...lead, status: 'Converted' })
  assert.equal(projectRow(intake, 'leads', lead).phone, undefined)
  await assert.rejects(
    act('cases', 'create', { leadId: lead.id, courseId: 'programme' }, null, {
      ...admin,
      grants: ['leads'],
    }),
  )
  const id = await act(
    'cases',
    'create',
    { leadId: lead.id, courseId: 'programme', email: 'ignored@example.test' },
    null,
    intake,
  )
  assert.equal((await db.get('cases', id)).email, student.email)
})

test('information requests, final decisions and post-offer evidence preserve the application stage', async () => {
  const { act, db, student, createApplication, admin } = fixture()
  const id = await createApplication(student)
  const at = async (stage) => db.put('cases', { ...(await db.get('cases', id)), stage })
  const step = (op, data) => act('cases', op, data, id)
  await at('Submitted')
  await step('outstanding', { notes: 'Confirm the intended intake' })
  await assert.rejects(step('assess', { notes: 'Reviewing' }), /information received/)
  await step('informationReceived', { notes: 'September confirmed by student' })
  await step('unconditional', { date: '2026-12-16', file })
  const offered = await db.get('cases', id)
  assert.equal(offered.stage, 'Unconditional offer')
  assert.equal(
    projectRow({ ...admin, grants: ['evidence'] }, 'cases', offered).history.at(-1).file,
    undefined,
  )
  await step('requestEvidence', {
    document: 'Pre-CAS financial evidence',
    reason: 'Supply statements',
  })
  assert.equal((await db.get('cases', id)).stage, 'Unconditional offer')
  await at('Formal PCI')
  await step('pci', { result: 'Failed', date: '2026-12-20', notes: 'University final decision' })
  assert.ok((await db.get('cases', id)).closed)
  await assert.rejects(step('retest', { reason: 'Another attempt' }))
  const second = await createApplication(student)
  db.put('cases', { ...(await db.get('cases', second)), stage: 'CAS issued' })
  await act('cases', 'notProceeding', { reason: 'Student postponed studies' }, second)
  const stopped = await db.get('cases', second)
  assert.equal(stopped.stage, 'Not proceeding')
  assert.equal(stopped.history.at(-1).reason, 'Student postponed studies')
})

test('reviewed agency can approve and invite its named contact once', async () => {
  const { db, act, admin } = fixture()
  const id = 'agency-invite'
  db.put('agencies', {
    id,
    name: 'Test agency',
    org: 'hallbridge',
    status: 'In review',
    contact: 'First adviser',
    email: 'first@example.test',
  })
  const invite = (actor) =>
    act('agencies', 'inviteAdministrator', { reason: 'Approved for onboarding' }, id, actor)
  await assert.rejects(invite({ ...admin, grants: ['agencies'] }))
  await invite(admin)
  assert.equal((await db.get('agencies', id)).status, 'Active')
  const member = await db.get('members', 'first@example.test')
  assert.equal(member.org, id)
  assert.equal(member.roleId, 'partner')
  await assert.rejects(invite(admin), /already/)
  const mail = await db.find('messages', 'destination', member.email)
  assert.equal(mail.length, 1)
  assert.equal(mail[0].status, 'Queued')
  assert.match(mail[0].html, /action=activate/)
})

test('super admin overrides bypass the normal journey, record the reason and reconcile work', async () => {
  const { createApplication, db, admin, student, data } = fixture()
  const email = 'hallbridgedevelopment@gmail.com'
  db.put('members', { ...admin, id: email, email, roleId: 'administrator', status: 'Active' })
  const owner = await identity(db, email)
  const employee = await identity(db, admin.email)
  assert.ok(owner.superAdmin)
  assert.equal(employee.superAdmin, false)
  const id = await createApplication(student)
  const override = async (actor, target, reason, version) =>
    command(
      db,
      actor,
      {
        type: 'cases',
        op: 'override',
        id,
        version: version || (await db.get('cases', id)).updated,
        data: { target, reason, superAdmin: true },
      },
      new Date().toISOString(),
      () => crypto.randomUUID(),
    )
  await assert.rejects(override(employee, 'CAS issued', 'Testing'), /Super admin/)
  await assert.rejects(override(owner, 'CAS issued', ''), /reason/)
  await assert.rejects(override(owner, 'CAS issued', 'Testing', 'stale'), /changed/)
  await assert.rejects(override(owner, 'Unknown', 'Testing'), /Invalid/)
  await override(owner, 'PCI failed', 'University recorded a final failure')
  assert.ok((await db.get('cases', id)).closed)
  await override(owner, 'Mock PCI 2', 'University reopened the interview slot')
  const row = await db.get('cases', id)
  assert.equal(row.closed, null)
  assert.equal(row.finalPciFailure, false)
  assert.equal(row.history.at(-1).from, 'PCI failed')
  assert.ok(
    (await db.find('tasks', 'caseId', id)).some(
      (t) => t.operation === 'formalBooking' && t.status === 'To do',
    ),
  )
  await override(owner, 'CAS issued', 'CAS issued externally and confirmed')
  assert.equal((await db.get('cases', id)).stage, 'CAS issued')
  assert.ok(
    [...data.audit.values()].some(
      (e) => e.before === 'Mock PCI 2' && e.after === 'CAS issued' && e.email === email,
    ),
  )
  assert.ok(
    (await db.find('tasks', 'caseId', id)).some(
      (t) => t.operation === 'formalBooking' && t.status === 'Done',
    ),
  )
})

test('a super admin can reopen a closed enquiry and its follow-up', async () => {
  const { act, db, admin, student } = fixture()
  const id = await act('leads', 'create', {
    ...student,
    source: 'Fair',
    interest: 'Management',
    owner: admin.email,
    next: 'Call student',
    due: '2026-12-20',
  })
  await act('leads', 'status', { status: 'Closed', reason: 'Requested closure' }, id)
  const closed = await db.get('leads', id)
  await command(
    db,
    { ...admin, superAdmin: true },
    {
      type: 'leads',
      op: 'override',
      id,
      version: closed.updated,
      data: { target: 'Contacted', reason: 'Student called back' },
    },
    '2026-12-17T08:00:00Z',
    () => crypto.randomUUID(),
  )
  const reopened = await db.get('leads', id)
  assert.equal(reopened.status, 'Contacted')
  assert.equal(reopened.closed, null)
  assert.equal(reopened.history.at(-1).reason, 'Student called back')
  assert.ok((await db.find('tasks', 'leadId', id)).some((task) => task.status === 'To do'))
})

test('capped agency administrator can invite an adviser and the invitation identifies the recipient', async () => {
  const { db, act } = fixture()
  const org = 'capped-agency'
  db.put('agencies', { id: org, status: 'Active', allowedRights: ['access', 'admissions'] })
  const email = 'manager@example.test'
  db.put('members', {
    id: email,
    email,
    name: 'Agency manager',
    org,
    roleId: 'partner',
    status: 'Active',
  })
  const manager = await identity(db, email)
  const id = await act(
    'members',
    'create',
    { name: 'Second adviser', email: 'New+Agency@example.test', roleId: 'agent' },
    null,
    manager,
  )
  const adviser = await identity(db, id)
  assert.equal(adviser.org, org)
  assert.deepEqual(adviser.grants, ['admissions'])
  const [invitation] = await db.find('messages', 'destination', id)
  assert.match(invitation.text, /action=activate#invite=new%2Bagency%40example.test/)
  await assert.rejects(
    act('members', 'create', { name: 'Second adviser', email: id, roleId: 'agent' }, null, manager),
    /already has a workspace account/,
  )
  assert.equal((await db.find('messages', 'destination', id)).length, 1)
})

test('revised workflow supports adverse decisions and keeps payment independent at every stage', async () => {
  const { act, db, student, createApplication } = fixture()
  const id = await createApplication(student)
  const original = await db.get('cases', id)
  const date = '2026-12-15'
  const { journeyStages, finalStages } = await import('../functions/lib/applicationWorkflow.js')
  for (const stage of journeyStages) {
    const closed = finalStages.includes(stage) ? date : null
    db.put('cases', { ...original, stage, closed, applicationWorkflow: true })
    await act(
      'cases',
      'payment',
      {
        amount: 1000,
        date,
        currency: 'GBP',
        reference: 'receipt',
        verification: 'Verified',
        file,
      },
      id,
    )
    const paid = await db.get('cases', id)
    assert.equal(paid.stage, stage)
    assert.equal(paid.closed, closed)
    assert.equal(paid.paymentStatus, 'Paid 50% or Above')
  }
  for (const [stage, op, target] of [
    ['Application Assigned for Assessment', 'reject', 'Rejected'],
    ['Waiting for Conditional Offer Letter', 'dropout', 'Dropout'],
    ['Waiting for Conditional Offer Letter', 'reject', 'Rejected'],
    ['Waiting for UCO', 'ucoRejected', 'Rejected by University'],
    ['CAS Issued', 'casWithdrawn', 'CAS Withdrawn'],
    ['UKVI Interview', 'outcome', 'Visa Refusal'],
  ]) {
    db.put('cases', { ...original, stage, applicationWorkflow: true })
    await act('cases', op, { reason: 'Decision received', date, result: target }, id)
    const app = await db.get('cases', id)
    assert.equal(app.stage, target)
    assert.ok(app.closed)
  }
})
