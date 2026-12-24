import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync, strFromU8 } from 'fflate'
import { applicationExportColumns, admissionsRows, workbook } from '../src/admissionsTable.js'

test('application workbook preserves university ID and all recorded condition comments', async () => {
  const app = {
    studentId: 'ST-100',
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
