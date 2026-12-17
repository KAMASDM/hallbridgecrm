// Tuition and the deposit threshold are stored in GBP pence.
export function catalogueTuition(text = '') {
  const match = /^(?:£|GBP\s+)([\d,]+(?:\.\d{1,2})?)(?=\s|$)/i.exec(text.trim())
  return match ? Math.round(Number(match[1].replaceAll(',', '')) * 100) : 0
}
export function paidPence(record) {
  const receipts = new Map()
  for (const e of record.history || []) {
    if (
      e.action === 'Record payment' &&
      e.verification === 'Verified' &&
      e.currency?.toUpperCase() === 'GBP' &&
      e.reference
    ) {
      receipts.set(e.reference.trim().toLowerCase(), Math.round(Number(e.amount) * 100))
    }
  }
  return [...receipts.values()].reduce((sum, value) => sum + value, 0)
}
export const money = (pence) =>
  new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(pence / 100)
export const financeEvidence = ['Pre-CAS financial evidence', 'Approved-clinic TB certificate']
export function financeEvidenceMet(record) {
  return (
    record.docs?.[financeEvidence[0]]?.status === 'Accepted' &&
    ['Accepted', 'Not applicable'].includes(record.docs?.[financeEvidence[1]]?.status)
  )
}
export const offerStages = ['Offer received', 'Conditional offer', 'Unconditional offer']
export const interviewStages = [
  'Mock PCI',
  'Mock PCI 1',
  'Mock PCI 2',
  'Formal PCI',
  'PCI resit',
  'Retest approved',
]
export const depositStages = ['PCI passed', 'Deposit due', 'Payment', 'Financial and TB documents']
export const checks = {
  'Offer accepted by student': [...offerStages, ...interviewStages, ...depositStages],
  'Draft CAS checked by student': ['Financial and TB documents', 'CAS issued'],
  'Biometrics attended': ['Visa submitted', 'Visa granted'],
  'Accommodation arranged': ['Visa granted', 'Travel'],
  'Pre-departure briefing attended': ['Visa granted', 'Travel'],
  'Arrived in the UK': ['Travel', 'Enrolled'],
  'Right to Study check completed': ['Travel', 'Enrolled'],
}
export function teamFor(stage) {
  if (stage === 'Draft') return 'Sales'
  if ([...offerStages, ...interviewStages, 'PCI failed'].includes(stage)) return 'Conversion'
  if (
    [
      'Submitted',
      'Accepted',
      'Assessment',
      'Awaiting documents',
      'Ready for decision',
      'Rejected',
    ].includes(stage)
  )
    return 'Admissions'
  return 'Compliance'
}
export const workflowJobs = [
  ['Assess application', 'Admissions', ['Submitted', 'Assessment', 'Ready for decision'], 3],
  ['Chase outstanding information', 'Admissions', ['Awaiting documents'], 3, 'informationReceived'],
  ['Upload offer letter', 'Admissions', ['Accepted'], 5, 'universityOffer'],
  ['Book Mock PCI 1', 'Conversion', offerStages, 5, 'mock'],
  ['Mock PCI 1 feedback and booking', 'Conversion', ['Mock PCI', 'Mock PCI 1'], 7, 'mockTwo'],
  ['Mock PCI 2 feedback and booking', 'Conversion', ['Mock PCI 2'], 7, 'formalBooking'],
  ['Formal PCI result', 'Conversion', ['Formal PCI'], 7, 'pci'],
  ['PCI resit result', 'Conversion', ['Retest approved', 'PCI resit'], 7, 'pci'],
  [
    'Deposit follow-up',
    'Compliance',
    [...offerStages, ...interviewStages, 'PCI passed', 'Deposit due', 'Payment'],
    5,
    'payment',
  ],
  ['Financial and TB review', 'Compliance', ['Financial and TB documents'], 5, 'financeReview'],
  ['Issue CAS', 'Compliance', ['Financial and TB documents'], 3, 'cas'],
  [
    'Confirm minimum deposit',
    'Compliance',
    ['Deposit due', 'PCI passed', 'Payment'],
    3,
    'depositReview',
  ],
  ['Visa submission follow-up', 'Compliance', ['CAS issued'], 7, 'visa'],
  ['Visa outcome follow-up', 'Compliance', ['Visa submitted'], 7, 'outcome'],
  ['Travel and arrival', 'Compliance', ['Visa granted'], 7, 'travel'],
  ['Enrolment confirmation', 'Compliance', ['Travel', 'Deferred'], 7, 'enrol'],
  [
    'Chase offer conditions',
    'Admissions',
    [...offerStages, ...interviewStages, ...depositStages],
    5,
    'clearConditions',
  ],
  [
    'Nurture direct applicant',
    'Sales',
    [
      'Submitted',
      'Assessment',
      'Accepted',
      'Ready for decision',
      'Awaiting documents',
      ...offerStages,
      ...interviewStages,
      ...depositStages,
      'CAS issued',
      'Visa submitted',
      'Visa granted',
      'Travel',
    ],
    7,
  ],
]
export function currentJobs(r) {
  if (r.closed) return []
  const depositMet = r.tuitionPence > 0 && paidPence(r) >= Math.ceil(r.tuitionPence / 2)
  const cleared = r.financeStatus === 'Requirements met' && financeEvidenceMet(r)
  return workflowJobs.filter(
    ([name, , stages]) =>
      stages.includes(r.stage) &&
      (name !== 'Deposit follow-up' || !depositMet) &&
      (name !== 'Confirm minimum deposit' || depositMet || !r.tuitionPence) &&
      (name !== 'Issue CAS' || cleared) &&
      (name !== 'Financial and TB review' || !cleared) &&
      (name !== 'Chase offer conditions' || (r.conditions && r.conditionsMet !== true)) &&
      (name !== 'Nurture direct applicant' || r.route === 'Direct'),
  )
}
export function hasOffer(r) {
  return (
    !!r.offerType ||
    offerStages.includes(r.stage) ||
    (r.history || []).some(
      (e) => offerStages.includes(e.stage) || e.action === 'Issue conditional offer',
    )
  )
}
export function availableDecision(r, op) {
  if (['conditions', 'clearConditions', 'withdrawOffer'].includes(op))
    return !!r.conditions && !r.conditionsMet
  if (op === 'retest') return !r.finalPciFailure
  return true
}
