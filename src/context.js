import { createContext, useContext } from 'react'

export const C = createContext(null)
export const useCRM = () => useContext(C)

const parse = (s) => new Date(s.length === 10 ? s + 'T12:00:00' : s)
// The year appears only when it differs from the current one.
export const date = (s) => {
  if (!s) return '—'
  const d = parse(String(s))
  if (Number.isNaN(d.getTime())) return String(s)
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }),
  })
}
export const today = () => new Date().toLocaleDateString('en-CA')
export const addDays = (n) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return d.toLocaleDateString('en-CA')
}
// Describes a deadline relative to today: { text, tone }.
export function dueState(due, done = false) {
  if (!due) return { text: 'No due date', tone: 'grey' }
  const days = Math.round((parse(due) - parse(today())) / 86400000)
  if (done || Number.isNaN(days)) return { text: date(due), tone: '' }
  if (days < 0)
    return { text: -days === 1 ? '1 day overdue' : -days + ' days overdue', tone: 'red' }
  if (days === 0) return { text: 'Due today', tone: 'amber' }
  if (days === 1) return { text: 'Due tomorrow', tone: 'amber' }
  return { text: date(due), tone: '' }
}
const named = {
  studentId: 'Student ID',
  whatsapp: 'WhatsApp',
  zipCode: 'Postal or ZIP code',
  hra: 'HRA',
  pf: 'PF',
  tds: 'TDS',
}
export const human = (s) =>
  named[s] ||
  String(s || '')
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase())
export const initials = (n) =>
  (n || '')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase()

// Presents stored values for people: dates read as dates, staff emails as names.
const people = ['owner', 'manager', 'requester', 'counsellor', 'originalCounsellor', 'nextOwner']
export function present(key, value, members = []) {
  const s = String(value)
  if (people.includes(key)) return members.find((m) => m.id === s || m.email === s)?.name || s
  if (/^\d{4}-\d\d-\d\d$/.test(s))
    return parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  if (/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(s)) {
    const d = new Date(s)
    if (!Number.isNaN(d.getTime()))
      return d.toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
  }
  return s
}

const tones = {
  red: [
    'Rejected',
    'Declined',
    'Blocked',
    'Failed',
    'Overdue',
    'Invalid',
    'Disabled',
    'PCI failed',
    'Failed – First Attempt',
    'Failed – Second Attempt',
    'CAS Withdrawn',
    'Visa Refusal',
    'Rejected by University',
    'Dropout',
    'Visa refused',
    'Visa withdrawn',
    'Did not enrol',
    'Not proceeding',
    'Outstanding',
    'Not met yet',
  ],
  amber: [
    'Missing',
    'Replacement requested',
    'Awaiting documents',
    'On Hold',
    'UCO Documents Pending',
    'CAS Documents Pending',
    'Paid Less Than 50%',
    'Delivery unconfirmed',
    'Unmatched',
    'Deferred',
    'Requested',
    'Retry',
    'Final',
  ],
  green: [
    'Paid',
    'Paid in settlement',
    'Paid 50% or Above',
    'Enrolment Done',
    'Visa Issued',
    'CAS Issued',
    'UCO Issued',
    'Conditional Offer Issued',
    'Sent',
    'Completed',
    'Acknowledged',
    'Resolved',
    'Published',
    'Requirements met',
    'Applied',
    'Filed',
  ],
  blue: [
    'Application Received',
    'Application Assigned for Assessment',
    'Uploaded',
    'Submitted',
    'In progress',
    'Formal PCI',
    'Visa submitted',
    'Received',
  ],
  grey: [
    'Draft',
    'Archived',
    'Closed',
    'Not applicable',
    'Paused',
    'Withdrawn',
    'Superseded',
    'Exited',
    'Optional',
    'Recorded',
    'To do',
  ],
}
const toneOf = new Map(Object.entries(tones).flatMap(([t, list]) => list.map((s) => [s, t])))
export function tone(value) {
  const s = String(value || '')
  return (
    toneOf.get(s) ||
    (/refused|failed|blocked|declined|rejected|overdue/i.test(s)
      ? 'red'
      : /await|pending|due|draft|review|mock|resit|settlement/i.test(s)
        ? 'amber'
        : /offer|\bCAS\b|approved|enrolled|\bactive\b|done|passed|granted|accepted/i.test(s)
          ? 'green'
          : 'blue')
  )
}
