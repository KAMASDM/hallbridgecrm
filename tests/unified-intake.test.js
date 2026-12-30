import { paidPence } from '../functions/lib/postApplication.js'
import { universityIds } from '../functions/lib/student.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { workspaceCommand } from '../functions/lib/engine.js'
import { baseRoles } from '../functions/lib/catalog.js'
import { mandatoryDocuments } from '../functions/lib/student.js'
test('unified intake, duplicate passport, optional UG, course history and both pre-CAS attempts', async () => {
  const store = new Map()
  const table = (t) => {
    if (!store.has(t)) store.set(t, new Map())
    return store.get(t)
  }
  const db = {
    get: async (t, k) => table(t).get(k),
    find: async (t, k, v) => [...table(t).values()].filter((r) => r[k] === v),
    put: (t, r) => table(t).set(r.id, r),
    remove: (t, k) => table(t).delete(k),
  }
  const admin = {
    name: 'Admissions',
    email: 'admin@example.test',
    org: 'hallbridge',
    roleId: 'administrator',
    grants: baseRoles[0][2],
  }
  const agent = {
    ...admin,
    org: 'agency',
    email: 'agency@example.test',
    grants: ['intake', 'admissions', 'upload'],
  }
  db.put('members', { ...admin, id: admin.email, status: 'Active' })
  for (const id of ['york', 'london'])
    db.put('courses', { id, status: 'Active', name: id, campus: id, intake: '2027', level: 'UG' })
  let ref
  const run = (op, data = {}, actor = admin, id = ref) =>
    workspaceCommand(
      db,
      actor,
      '',
      { type: 'cases', op, data, ...(id ? { id } : {}) },
      '2026-12-22T12:00:00Z',
      () => crypto.randomUUID(),
    )
  const profile = {
    name: 'Test Student',
    passportNumber: 'Ab-2345',
    placeOfIssue: 'Delhi',
    country: 'India',
    email: 'student@example.test',
  }
  await assert.rejects(run('create', { ...profile, placeOfIssue: '' }, agent), /place of issue/)
  ref = await run('create', profile, agent)
  const row = () => db.get('cases', ref)
  assert.equal((await row()).stage, 'Application Received')
  await assert.rejects(
    run('create', { ...profile, passportNumber: ' ab2345 ' }, admin),
    /already exists/,
  )
  await assert.rejects(
    run('create', { ...profile, passportNumber: 'ZX345', courseIds: ['york', 'london'] }),
    /one application/,
  )
  await run('changeCourse', { courseId: 'york' }, agent)
  await run('studentDetails', { ...profile, universityStudentId: 'YSJ-100' }, agent)
  await assert.rejects(run('submit', {}, agent), /checklist/)
  for (const document of mandatoryDocuments)
    await run('upload', { document, file: { path: 'test/' + document, name: 'doc.pdf' } }, agent)
  await run('submit', {}, agent)
  await run('changeCourse', { courseId: 'london' }, agent)
  assert.equal((await row()).stage, 'Application Assigned for Assessment')
  assert.match((await row()).history.at(-1).notes, /york.*london/)
  await run('addUniversityUid', { universityStudentId: 'YSJ-101' }, agent)
  assert.deepEqual(
    universityIds(await row()).map((e) => [e.uid, e.courseId, e.actorEmail]),
    [
      ['YSJ-100', 'york', agent.email],
      ['YSJ-101', 'london', agent.email],
    ],
  )
  await assert.rejects(
    run('addUniversityUid', { universityStudentId: ' ysj-100 ' }, agent),
    /already recorded/,
  )
  await run('studentDetails', profile, agent)
  assert.equal((await row()).universityStudentId, 'YSJ-101')
  const legacy = { ...(await row()), id: 'legacy-id', universityStudentId: 'YSJ-old', history: [] }
  db.put('cases', legacy)
  await run('addUniversityUid', { universityStudentId: 'YSJ-new' }, agent, legacy.id)
  assert.deepEqual(
    universityIds(await db.get('cases', legacy.id)).map((e) => e.uid),
    ['YSJ-old', 'YSJ-new'],
  )
  const date = '2026-12-22',
    booking = { appointment: date + 'T10:00', timezone: 'Asia/Kolkata', owner: admin.email }
  db.put('cases', {
    ...(await row()),
    id: 'legacy-offer',
    stage: 'Conditional offer',
    applicationWorkflow: false,
  })
  await run('updateJourney', {}, admin, 'legacy-offer')
  assert.equal((await db.get('cases', 'legacy-offer')).stage, 'Conditional Offer Issued')
  await run('assessmentHold', { reason: 'Missing evidence' })
  await run('resumeAssessment')
  await run('sendForSubmission', { conditions: 'Final transcript' })
  await run('ysj', { date, universityStudentId: 'YSJ-102' })
  assert.equal((await row()).universityStudentId, 'YSJ-102')
  assert.equal((await row()).stage, 'Waiting for Conditional Offer Letter')
  await run('universityOffer', { date })
  await assert.rejects(run('unconditional', { date }), /unavailable/)
  await run('requestMock', booking, agent)
  await run('interviewRecorded', { date }, agent)
  for (const document of ['UCO documents', 'CAS documents']) {
    await run(
      'upload',
      { document, file: { path: 'test/' + document, name: 'evidence.pdf' } },
      agent,
    )
    assert.equal((await row()).docs[document].versions.length, 1)
  }
  assert.equal(
    (await db.find('staffNotices', 'caseId', ref)).filter(
      (n) => n.org === 'hallbridge' && n.recipient === admin.email,
    ).length,
    4,
  )
  await run('mock', booking)
  const firstPass = 'passed-first-mock'
  db.put('cases', { ...(await row()), id: firstPass })
  await assert.rejects(run('mockTwo', { ...booking, feedback: 'Missing outcome' }))
  await run('mockTwo', { ...booking, feedback: 'Ready', mockResult: 'Passed' }, admin, firstPass)
  assert.equal((await db.get('cases', firstPass)).stage, 'Formal PCI')
  assert.deepEqual(
    (await db.find('tasks', 'caseId', firstPass))
      .filter((t) => t.workflowJob && t.status !== 'Done')
      .map((t) => t.operation),
    ['pci'],
  )
  await run('mockTwo', { ...booking, feedback: 'First mock complete', mockResult: 'Failed' })
  assert.equal((await row()).stage, 'Mock PCI 2')
  await run('formalBooking', { ...booking, feedback: 'Further preparation', mockResult: 'Failed' })
  assert.equal((await row()).stage, 'Mock PCI 3')
  await run('formalBooking', { feedback: 'Needs review', mockResult: 'Failed' })
  assert.equal((await row()).stage, 'Mock PCI 3')
  assert.equal((await row()).history.at(-1).mockResult, 'Failed')
  await run('formalBooking', { ...booking, feedback: 'Ready', mockResult: 'Passed' })
  await assert.rejects(
    run('pci', { result: 'Cleared – Second Attempt', date, notes: 'Wrong attempt' }),
  )
  await run('pci', { result: 'Failed – First Attempt', date, notes: 'Repeat interview' })
  assert.equal((await row()).closed, null)
  await run('resit', { ...booking, reason: 'Second attempt' })
  const failedId = 'second-attempt-check'
  db.put('cases', { ...(await row()), id: failedId })
  await run(
    'pci',
    { result: 'Failed – Second Attempt', date, notes: 'Second attempt' },
    admin,
    failedId,
  )
  assert.equal((await db.get('cases', failedId)).finalPciFailure, true)
  await assert.rejects(
    run('resit', { ...booking, reason: 'Third attempt' }, admin, failedId),
    /unavailable/,
  )
  await run('pci', { result: 'Cleared – Second Attempt', date, notes: 'Passed' })
  assert.equal((await row()).stage, 'UCO Documents Pending')
  await run('awaitUco')
  await run('unconditional', { date, clearance: 'University conditions satisfied' })
  await run('changeCourse', { courseId: 'york' }, agent)
  await run('beginCas')
  await run('awaitCas')
  const receipt = { date, currency: 'GBP', reference: 'P1' }
  await run('payment', { ...receipt, amount: '800', tuition: '2000' })
  assert.equal((await row()).paymentStatus, 'Paid Less Than 50%')
  await assert.rejects(run('cas', { date, reference: 'CAS1' }), /50%/)
  await run('paymentStatus', { ...receipt, amount: '1100' })
  assert.equal((await row()).paymentStatus, 'Paid 50% or Above')
  assert.equal(paidPence(await row()), 110000)
  assert.equal((await row()).stage, 'Waiting for CAS')
  await run('cas', { date, reference: 'CAS1' })
  await run('visa', { date, reference: 'GWF1' })
  await run('ukviInterview')
  await run('outcome', { date, result: 'Visa Issued', reason: 'University update' })
  await run('enrol', { date, result: 'P2', source: 'Registrar' })
  await run('enrol', { date, result: 'Enrolment Done', source: 'Registrar' })
  assert.equal((await row()).stage, 'Enrolment Done')
  assert.ok((await row()).closed)
  assert.ok(
    (await db.find('tasks', 'caseId', ref))
      .filter((t) => t.operation === 'enrol')
      .every((t) => t.status === 'Done'),
  )
  await run('paymentStatus', { ...receipt, amount: '990' })
  assert.equal((await row()).stage, 'Enrolment Done')
})
