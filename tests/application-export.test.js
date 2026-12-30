import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync, strFromU8 } from 'fflate'
import { applicationExportColumns, admissionsRows, workbook } from '../src/admissionsTable.js'

test('application workbook preserves university ID and all recorded condition comments', async () => {
  const app = {
    studentId: 'ST-100',
    placeOfIssue: 'Delhi',
    universityStudentId: '000123',
    conditions: 'Updated condition',
    history: [
      { action: 'Send for submission', conditions: 'Transcript & translation' },
      { action: 'Update offer conditions', conditions: 'Updated condition' },
      { action: 'Confirm offer conditions met', notes: 'Both received' },
    ],
  }
  const rows = admissionsRows('cases', [app], {
    leads: [],
    cases: [app],
    agencies: [],
    members: [],
    tasks: [],
  })
  const file = await workbook(applicationExportColumns, rows).arrayBuffer()
  const xml = strFromU8(unzipSync(new Uint8Array(file))['xl/worksheets/sheet1.xml'])
  assert.match(xml, />Place of Issue</)
  assert.match(xml, />Delhi</)
  assert.match(xml, />Conditions</)
  assert.match(xml, />Updated condition</)
  assert.match(xml, />University Student ID</)
  assert.match(xml, />000123</)
  assert.match(xml, />ST-100</)
  assert.match(xml, /Transcript &amp; translation\nUpdated condition\nBoth received/)
})

test('case and linked work queue exports include conditions recorded as document requests', async () => {
  const app = {
    id: 'case',
    docs: {
      'Offer condition documents': {
        status: 'Requested',
        reason: 'Original transcript & translation',
      },
    },
    outstandingInfo: ['Confirm final grade'],
  }
  const task = { id: 'task', caseId: app.id }
  const data = { cases: [app], tasks: [task], members: [], agencies: [], leads: [] }
  for (const type of ['cases', 'tasks']) {
    const rows = admissionsRows(type, data[type], data)
    const file = await workbook(applicationExportColumns, rows).arrayBuffer()
    const xml = strFromU8(unzipSync(new Uint8Array(file))['xl/worksheets/sheet1.xml'])
    assert.match(xml, />Original transcript &amp; translation</)
    assert.match(xml, />Confirm final grade\nOriginal transcript &amp; translation</)
  }
})

test('exports one row per linked student and preserves separate students with matching names', async () => {
  const apps = [
    { id: 'old', name: 'Same Name', studentId: 'ST-101', course: 'History' },
    {
      id: 'new',
      name: 'Same Name',
      studentId: 'ST-101',
      passportNumber: 'AB-231',
      course: 'Music',
    },
    {
      id: 'legacy',
      name: 'Same Name',
      passportNumber: 'ab231',
      history: [{ action: 'Log YSJ submission', reference: 'YSJ0001' }],
    },
    { id: 'other', name: 'Same Name', studentId: 'ST-102', course: 'Art' },
  ]
  const data = { cases: apps, leads: [], members: [], agencies: [], tasks: [] }
  const rows = admissionsRows('cases', apps, data)
  const zip = await workbook(applicationExportColumns, rows).arrayBuffer()
  const sheet = strFromU8(unzipSync(new Uint8Array(zip))['xl/worksheets/sheet1.xml'])
  assert.equal(sheet.match(/<row /g).length, 3)
  assert.match(sheet, /History\nMusic/)
  assert.match(sheet, />YSJ0001</)
  assert.match(sheet, />ST-102</)
})
