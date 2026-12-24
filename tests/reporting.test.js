import test from 'node:test'
import assert from 'node:assert/strict'
import { reportNames, reporting } from '../functions/lib/reporting.js'
const at = '2026-12-01T00:00:00Z'
test('two agencies and a direct student reconcile applications, distinct headcount and adverse events', () => {
  const data = {
    tasks: [],
    messages: [],
    agencies: [
      { id: 'a', name: 'Alpha' },
      { id: 'b', name: 'Beta' },
    ],
    cases: [
      ['1', 's1', 'a', 'Enrolled'],
      ['2', 's2', 'b', 'Visa refused'],
      ['3', 's3', 'hallbridge', 'Rejected'],
      ['4', 's1', 'a', 'Submitted'],
    ].map(([id, studentId, org, stage]) => ({
      id,
      studentId,
      org,
      route: org === 'hallbridge' ? 'Direct' : 'Agency',
      stage,
      submitted: at,
      created: at,
      history: [{ stage, at, reason: 'Decision' }],
    })),
    leads: [
      { created: at, status: 'Converted' },
      { created: at, status: 'Closed' },
    ],
  }
  const report = (tab) => reporting(data, { tab, group: 'Agency' }, at).sections[0].rows
  const funnel = report(reportNames[0])
  assert.equal(funnel.find((r) => r[0] === 'Distinct students')[1], 3)
  assert.equal(funnel.find((r) => r[0] === 'Started applications submitted')[3], '100.0%')
  assert.deepEqual(
    report(reportNames[1]).find((r) => r[0] === 'Alpha'),
    ['Alpha', 2, 0, 1, '50.0%'],
  )
  const outcomes = report(reportNames[2])
  assert.equal(outcomes.length, 2)
  assert.equal(outcomes.find((r) => r[0] === 'Beta')[1], 'Visa refused')
  assert.equal(outcomes.find((r) => r[0] === 'Direct')[1], 'Rejected')
  const empty = reporting(data, { tab: reportNames[0], filter: { from: '2030-01-01' } })
  assert.equal(empty.sections[0].rows.find((r) => r[0] === 'Started applications submitted')[3], '')
})

test('weekly and monthly schedules produce bounded reporting periods and escaped tables', async () => {
  const { moveDate, reportPeriod, reportMessage } = await import('../functions/lib/schedules.js')
  assert.deepEqual(reportPeriod('2027-03-01', 'Monthly'), {
    from: '2027-02-01',
    until: '2027-02-28',
  })
  assert.equal(moveDate('2027-01-31', 'Monthly', 1), '2027-02-28')
  assert.equal(moveDate('2027-02-28', 'Monthly', 1, 31), '2027-03-31')
  assert.deepEqual(reportPeriod('2027-02-28', 'Monthly', '2027-01-31'), {
    from: '2027-01-31',
    until: '2027-02-27',
  })
  assert.deepEqual(reportPeriod('2027-01-08', 'Weekly'), {
    from: '2027-01-01',
    until: '2027-01-07',
  })
  const output = reportMessage(
    { recipient: 'Partner', report: 'YSJ partner report' },
    { sections: [{ label: 'Applications', head: ['Course'], rows: [['Arts & Science']] }] },
    reportPeriod('2027-03-01', 'Monthly'),
  )
  assert.ok(output.html.includes('Arts &amp; Science'))
  assert.ok(output.text.includes('Arts & Science'))
})
