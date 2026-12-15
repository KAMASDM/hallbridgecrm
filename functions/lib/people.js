import { field } from './catalog.js'
export const reviewFields = [
  field('delivery', 'Delivery against goals (1–5)', 'number'),
  field('quality', 'Quality of work (1–5)', 'number'),
  field('collaboration', 'Collaboration (1–5)', 'number'),
  field('notes', 'Review comments', 'textarea'),
]
export const finalReviewFields = [
  ...reviewFields,
  field('increment', 'Approved increment (%)', 'number'),
  field('effective', 'Effective date', 'date'),
]
export function attendanceDays(employee, month, records) {
  const [year, m] = month.split('-').map(Number),
    periodDays = new Date(year, m, 0).getDate()
  let paidDays = 0
  for (let day = 1; day <= periodDays; day++) {
    const date = month + '-' + String(day).padStart(2, '0')
    if (date < employee.date || (employee.exitDate && date > employee.exitDate)) continue
    const status = records.find((x) => x.date === date)?.status
    if (status !== 'Absent') paidDays += status === 'Half day' ? 0.5 : 1
  }
  return { paidDays, periodDays }
}

export const hrGrants = {
  employees: 'hrPeople',
  attendance: 'hrAttendance',
  payroll: 'hrPayroll',
  appraisals: 'hrReviews',
  bonuses: 'hrRelations',
  warnings: 'hrRelations',
  lifecycle: 'hrLifecycle',
  employeeDocs: 'hrDocs',
}
export const hrCan = (actor, type) =>
  actor.grants.includes('hr') || actor.grants.includes(hrGrants[type])
export const hrAccess = (actor) =>
  actor.grants.some((p) => p === 'hr' || Object.values(hrGrants).includes(p))
