import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { sample, adminEmail } from '../src/sample.js'
import { fixtureBlob } from '../src/sampleScenarios.js'
import { actions, stages } from '../functions/lib/catalog.js'
import { command, identity, types } from '../functions/lib/engine.js'
import { financeEvidenceMet, paidPence } from '../functions/lib/postApplication.js'

test('client scenarios cover the workflow, linked records and readable evidence', async () => {
  const data = sample(),
    present = new Set(data.cases.map((c) => c.stage))
  for (const type of types) {
    assert.ok(data[type].length, type)
    assert.equal(new Set(data[type].map((r) => r.id)).size, data[type].length, type)
  }
  for (const stage of [
    ...stages,
    ...Object.values(actions)
      .flatMap((a) => [...(a.from || []), a.to])
      .filter(Boolean),
    'Did not enrol',
    'Visa withdrawn',
    'Visa refused',
    'Deferred',
  ])
    assert.ok(present.has(stage), stage)
  for (const r of data.cases) {
    assert.ok(data.courses.some((c) => c.id === r.courseId))
    assert.ok(
      data.leads.some(
        (l) =>
          l.id === r.leadId &&
          l.org === r.org &&
          l.studentId === r.studentId &&
          l.caseIds.includes(r.id),
      ),
    )
    assert.equal(r.history.filter((e) => e.stage).at(-1).stage, r.stage)
    assert.ok(Date.parse(r.created) <= Date.parse(r.stageSince))
    for (const doc of Object.values(r.docs))
      if (doc.status === 'Accepted') {
        assert.ok(doc.versions.length)
        for (const v of doc.versions)
          assert.match(await fixtureBlob(v.file).text(), /Synthetic evidence/)
      }
    if (r.stage === 'CAS issued') {
      assert.ok(financeEvidenceMet(r))
      assert.ok(paidPence(r) >= r.tuitionPence / 2)
    }
  }
  const siblings = data.cases.filter((c) => c.studentId === data.cases[0].studentId)
  assert.equal(siblings.length, 2)
  const paths = (label) => siblings.map((c) => c.docs[label].versions[0].file.path)
  assert.equal(new Set(paths('Passport')).size, 1)
  assert.equal(new Set(paths('Statement of purpose')).size, 2)
})
test('reviewer can approve a seeded decision and compliance can issue CAS from cleared evidence', async () => {
  const data = sample()
  const db = {
    get: async (t, id) => data[t].find((r) => r.id === id),
    find: async (t, k, v) => data[t].filter((r) => r[k] === v),
    put(t, r) {
      data[t] = [r, ...data[t].filter((x) => x.id !== r.id)]
    },
  }
  const admin = await identity(db, adminEmail)
  const execute = (type, op, row, input) =>
    command(
      db,
      admin,
      { type, op, id: row.id, version: row.updated, data: input },
      new Date().toISOString(),
      randomUUID,
    )
  const request = data.approvals[0]
  await execute('approvals', 'approve', request, { notes: 'Reviewed practice decision' })
  assert.equal((await db.get('cases', request.reference)).stage, 'Rejected')
  const ready = data.cases.find(
    (c) => c.stage === 'Financial and TB documents' && c.financeStatus === 'Requirements met',
  )
  await execute('cases', 'cas', ready, {
    reference: 'PRACTICE-CAS',
    date: '2027-01-10',
    file: { name: 'cas.txt', path: 'practice-cas' },
  })
  assert.equal((await db.get('cases', ready.id)).stage, 'CAS issued')
})
