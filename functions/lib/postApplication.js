import {
  received,
  paymentBands,
  stageActions,
  workflowTeam,
  journeyStages,
} from './applicationWorkflow.js'
// Tuition and the deposit threshold are stored in GBP pence.
export function catalogueTuition(text = '') {
  const match = /^(?:£|GBP\s+)([\d,]+(?:\.\d{1,2})?)(?=\s|$)/i.exec(text.trim())
  return match ? Math.round(Number(match[1].replaceAll(',', '')) * 100) : 0
}
export function isPaymentReceipt(entry) {
  return (
    ['Record payment', 'Update payment status'].includes(entry.action) &&
    !!entry.reference &&
    !!entry.amount
  )
}
export function paidPence(record) {
  const receipts = new Map()
  for (const e of record.history || []) {
    if (
      isPaymentReceipt(e) &&
      (!e.verification || e.verification === 'Verified') &&
      e.currency?.toUpperCase() === 'GBP'
    ) {
      receipts.set(e.reference.trim().toLowerCase(), Math.round(Number(e.amount) * 100))
    }
  }
  return [...receipts.values()].reduce((sum, value) => sum + value, 0)
}
export function paidBand(record) {
  const paid = paidPence(record)
  if (!record.tuitionPence || !paid) return ''
  return paymentBands[paid >= Math.ceil(record.tuitionPence / 2) ? 1 : 0]
}
export function paymentSummary(record) {
  return (
    paidBand(record) || record.paymentStatus || (paidPence(record) ? 'Tuition not recorded' : '')
  )
}
export function studentDepositMet(r) {
  return !!r.fundsConfirmed || (r.tuitionPence > 0 && paidPence(r) >= Math.ceil(r.tuitionPence / 2))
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
  'Mock PCI 3',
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
  if (journeyStages.includes(stage)) return workflowTeam(stage)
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
  ['Mock PCI 3 feedback', 'Conversion', ['Mock PCI 3'], 7, 'formalBooking'],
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
  if (
    (r.studentIntake || r.applicationWorkflow) &&
    ['Mock PCI', 'Mock PCI 1', 'Mock PCI 2', 'Mock PCI 3'].includes(r.stage)
  ) {
    const round = Number(r.stage.slice(-1)) || 1
    return [
      [
        'Record Mock PCI ' + round + ' outcome',
        'Conversion',
        [r.stage],
        3,
        round === 1 ? 'mockTwo' : 'formalBooking',
      ],
    ]
  }
  if (r.applicationWorkflow || r.stage === received) {
    let op = stageActions[r.stage]?.[0]
    const labels = {
      submit: 'Submit for assessment',
      sendForSubmission: 'Complete assessment',
      resumeAssessment: 'Review pending information',
      ysj: 'Submit application to YSJ',
      universityOffer: 'Record conditional offer letter',
      mock: 'Book Mock PCI 1',
      pci: 'Record Formal PCI result',
      resit: 'Book second Formal PCI attempt',
      awaitUco: 'Review UCO documents',
      unconditional: 'Record UCO letter',
      beginCas: 'Start CAS document review',
      awaitCas: 'Review CAS documents',
      financeReview: 'Review financial and TB documents',
      depositReview: 'Confirm tuition and deposit',
      payment: 'Record fee deposit',
      cas: 'Record CAS issuance',
      visa: 'Record visa application',
      visaChecklist: 'Review visa checklist',
      outcome: 'Record visa decision',
      enrol: 'Record enrolment status',
    }
    if (op === 'cas' && r.studentIntake && !studentDepositMet(r)) op = 'payment'
    if (op === 'cas' && !r.studentIntake && r.financeStatus !== 'Requirements met')
      op = 'financeReview'
    if (r.stage === 'Waiting for CAS' && !r.studentIntake && !r.tuitionPence) op = 'depositReview'
    if (op === 'visa' && !r.studentIntake && !r.visaRequired) op = 'visaChecklist'
    return op ? [[labels[op], workflowTeam(r.stage), [r.stage], 3, op]] : []
  }
  const depositMet = r.tuitionPence > 0 && paidPence(r) >= Math.ceil(r.tuitionPence / 2)
  const cleared = r.financeStatus === 'Requirements met' && financeEvidenceMet(r)
  if (r.studentIntake) {
    const readyForCas = studentDepositMet(r)
    const milestones = [
      [
        'Record university decision',
        'Admissions',
        ['Submitted', 'Assessment', 'Ready for decision'],
        'accept',
      ],
      ['Issue conditional offer', 'Admissions', ['Accepted'], 'offer'],
      ['Book Delhi mock interview', 'Conversion', ['Conditional offer', 'Offer received'], 'mock'],
      [
        'Record online pre-CAS result',
        'Conversion',
        ['Formal PCI', 'PCI resit', 'Retest approved'],
        'pci',
      ],
      ['Book final pre-CAS attempt', 'Conversion', ['PCI failed'], 'resit'],
      ['Issue unconditional offer', 'Admissions', ['PCI passed'], 'unconditional'],
      [
        readyForCas ? 'Issue CAS' : 'Record fee deposit',
        'Compliance',
        ['Unconditional offer', 'Payment', 'Deposit due', 'Financial and TB documents'],
        readyForCas ? 'cas' : 'payment',
      ],
      ['Issue CAS', 'Compliance', ['University funds confirmed'], 'cas'],
      ['Record visa application', 'Compliance', ['CAS issued'], 'visa'],
      ['Record visa outcome', 'Compliance', ['Visa submitted'], 'outcome'],
      ['Record enrolment', 'Compliance', ['Visa granted', 'Travel', 'Deferred'], 'enrol'],
    ]
    return milestones
      .filter(([, , stages]) => stages.includes(r.stage))
      .map(([name, team, stages, op]) => [name, team, stages, 3, op])
  }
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
    [...offerStages, 'Conditional Offer Issued', 'UCO Issued'].includes(r.stage) ||
    (r.history || []).some(
      (e) =>
        [...offerStages, 'Conditional Offer Issued', 'UCO Issued'].includes(e.stage) ||
        e.action === 'Issue conditional offer',
    )
  )
}
export function availableDecision(r, op) {
  if (['interviewRecorded', 'requestMock'].includes(op)) return !r.closed
  if (op === 'mockThree') return false
  if (op === 'updateJourney') return !r.applicationWorkflow && !r.closed && !r.finalPciFailure
  if (op === 'payment' || op === 'paymentStatus') return true
  if (r.applicationWorkflow || r.stage === received) {
    if (['assign', 'upload', 'review', 'note', 'override'].includes(op)) return true
    if (
      op === 'conditions' ||
      op === 'visaChecklist' ||
      op === 'requestEvidence' ||
      op === 'feedback' ||
      op === 'revise'
    )
      return !r.closed
    if (op === 'financeReview' || op === 'depositReview') return !r.studentIntake
    return (stageActions[r.stage] || []).includes(op)
  }
  if (!r.studentIntake && op === 'cas')
    return ['Financial and TB documents', 'University funds confirmed'].includes(r.stage)
  if (r.studentIntake) {
    if (op === 'mock') return ['Conditional offer', 'Offer received'].includes(r.stage)
    if (op === 'offer' || op === 'universityOffer') return r.stage === 'Accepted'
    if (op === 'revise' || op === 'conditions') return r.offerType === 'Conditional'
    if (['clearConditions', 'depositReview', 'financeReview', 'retest', 'casLetter'].includes(op))
      return false
    if (op === 'unconditional') return r.stage === 'PCI passed'
    if (op === 'resit')
      return r.stage === 'PCI failed' && !r.finalPciFailure && (r.pciAttempts || 1) < 2
    if (op === 'cas')
      return (
        r.stage === 'University funds confirmed' ||
        (depositStages.concat('Unconditional offer').includes(r.stage) && studentDepositMet(r))
      )
  }
  if (['conditions', 'clearConditions', 'withdrawOffer'].includes(op))
    return !!r.conditions && !r.conditionsMet
  if (op === 'retest') return !r.finalPciFailure
  return true
}
