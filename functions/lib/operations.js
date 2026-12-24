import { internal, field } from './catalog.js'
export const sla = {
  Submitted: 3,
  Assessment: 5,
  Accepted: 7,
  'Offer received': 14,
  'Awaiting documents': 7,
  'Ready for decision': 3,
  'Conditional offer': 14,
  'Unconditional offer': 5,
  'Mock PCI 1': 7,
  'Mock PCI 2': 7,
  'PCI resit': 10,
  'Deposit due': 10,
  'Financial and TB documents': 10,
  'Mock PCI': 7,
  'Formal PCI': 7,
  'PCI passed': 7,
  Payment: 10,
  'CAS issued': 14,
  'Visa submitted': 21,
  'Visa granted': 14,
  Travel: 14,
}
export const isStalled = (r, now = Date.now()) =>
  sla[r.stage] &&
  !r.closed &&
  (now - Date.parse(r.stageSince || r.updated)) / 86400000 > sla[r.stage]
export const autoTasks = {
  submit: ['Review new application', 3],
  accept: ['Upload university offer letter', 7],
  universityOffer: ['Review university offer and next steps', 7],
  query: ['Follow up on replacement evidence', 5],
  offer: ['Schedule mock PCI', 7],
  pci: ['Follow up on PCI result', 5],
  payment: ['Review financial evidence', 5],
  cas: ['Confirm visa submission', 10],
  visa: ['Follow up on visa decision', 14],
  outcome: ['Confirm travel and enrolment', 7],
  upload: ['Review uploaded evidence', 2],
}
export function retentionDate(closed, years = 2) {
  const d = new Date(closed)
  d.setUTCFullYear(d.getUTCFullYear() + years)
  return d.toISOString().slice(0, 10)
}
export const holdFields = [field('reason', 'Reason for retention decision', 'textarea')]
export const salaryFields = [
  field('effective', 'Effective date', 'date'),
  field('basic', 'Basic pay', 'number'),
  field('hra', 'Housing allowance', 'number'),
  field('special', 'Special allowance', 'number'),
  field('reason', 'Reason for revision', 'textarea'),
]
export const settlementFields = [
  field('salaryDue', 'Unpaid salary after deductions', 'number'),
  field('leave', 'Leave encashment', 'number'),
  field('recovery', 'Notice recovery', 'number'),
  field('notes', 'Settlement approval notes', 'textarea'),
]
export function effectivePay(emp, month) {
  return (
    [...(emp.payHistory || [])]
      .filter((p) => p.effective <= month + '-31')
      .sort((a, b) => b.effective.localeCompare(a.effective))[0] || emp
  )
}
export const planned = (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10)
export function projectRow(a, t, row) {
  if (t === 'messages' && row.readBy && (a.org !== internal || a.roleId !== 'administrator'))
    return { ...row, readBy: row.readBy.filter((email) => email === a.email) }
  if (t === 'leads' && row.status === 'Converted') row = { ...row, status: 'Applied' }
  if (t === 'leads' && !a.grants.includes('leads')) {
    const { id, name, org, status, updated, caseId } = row
    return { id, name, org, status, updated, ...(caseId ? { caseId } : {}) }
  }
  if (t === 'members' && !a.grants.includes('access'))
    return { id: row.id, email: row.email, name: row.name, org: row.org, status: row.status }
  if (
    t === 'employees' &&
    !['hr', 'hrPeople', 'hrPayroll'].some((p) => a.grants.includes(p)) &&
    row.email !== a.email
  ) {
    const { id, name, position, department, manager, status, org, updated, created } = row
    return { id, name, position, department, manager, status, org, updated, created }
  }
  if (t === 'cases') {
    const readEvidence = a.grants.includes('evidence'),
      readOffers = a.grants.includes('offerLetters')
    const docs = readEvidence
      ? row.docs
      : Object.fromEntries(
          Object.entries(row.docs || {}).map(([k, d]) => [
            k,
            { ...d, versions: (d.versions || []).map(({ file, ...info }) => info) },
          ]),
        )
    const history = (row.history || []).map((entry) => {
      if (a.org !== internal && ['Begin assessment', 'Ready for decision'].includes(entry.action))
        return { action: entry.action, at: entry.at, stage: entry.stage }
      const { file, ...data } = entry
      return file &&
        ([
          'Upload university offer letter',
          'Issue conditional offer',
          'Issue unconditional offer',
          'Issue revised offer',
        ].includes(entry.action)
          ? readOffers
          : readEvidence)
        ? entry
        : data
    })
    return { ...row, docs, history }
  }
  return row
}
