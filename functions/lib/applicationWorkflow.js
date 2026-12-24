// Ordered actions also identify the next handover shown on the application.
export const received = 'Application Received'
export const assessment = 'Application Assigned for Assessment'
export const waitingOffer = 'Waiting for Conditional Offer Letter'
export const pciResults = [
  'Cleared – First Attempt',
  'Cleared – Second Attempt',
  'Failed – First Attempt',
  'Failed – Second Attempt',
]
export const paymentBands = ['Paid Less Than 50%', 'Paid 50% or Above']
export const enrolmentStatuses = ['Enrolment Done', 'P2', 'P3', 'P4']
export const stageActions = {
  [received]: ['submit'],
  [assessment]: ['sendForSubmission', 'assessmentHold', 'reject'],
  'On Hold': ['resumeAssessment', 'reject'],
  'Sent for Submission': ['ysj'],
  [waitingOffer]: ['universityOffer', 'reject', 'dropout'],
  'Conditional Offer Issued': ['mock'],
  'Mock PCI 1': ['mockTwo'],
  'Mock PCI 2': ['formalBooking'],
  'Mock PCI 3': ['formalBooking'],
  'Formal PCI': ['pci'],
  [pciResults[2]]: ['resit'],
  'PCI resit': ['pci'],
  'UCO Documents Pending': ['awaitUco', 'ucoRejected'],
  'Waiting for UCO': ['unconditional', 'ucoRejected', 'ucoPending'],
  'UCO Issued': ['beginCas'],
  'CAS Documents Pending': ['awaitCas', 'casWithdrawn'],
  'Waiting for CAS': ['cas', 'casWithdrawn', 'casPending'],
  'CAS Issued': ['visa', 'casWithdrawn'],
  'Visa Applied': ['outcome', 'ukviInterview'],
  'UKVI Interview': ['outcome'],
  'Visa Issued': ['enrol'],
  P2: ['enrol'],
  P3: ['enrol'],
  P4: ['enrol'],
}
export const finalStages = [
  'Rejected',
  'Dropout',
  pciResults[3],
  'Rejected by University',
  'CAS Withdrawn',
  'Visa Refusal',
  'Enrolment Done',
]
export const journeyStages = [...new Set([...Object.keys(stageActions), ...finalStages])]
export const destinations = {
  submit: assessment,
  universityOffer: 'Conditional Offer Issued',
  unconditional: 'UCO Issued',
  cas: 'CAS Issued',
  visa: 'Visa Applied',
}
export function isMockDecision(op) {
  return op === 'mockTwo' || op === 'formalBooking' || op === 'mockThree'
}
export function mockDestination(stage, result) {
  if (result === 'Passed') return 'Formal PCI'
  if (result === 'Failed')
    return ['Mock PCI', 'Mock PCI 1'].includes(stage) ? 'Mock PCI 2' : 'Mock PCI 3'
  return stage
}
export function workflowDestination(op, values, target, current) {
  if (isMockDecision(op)) return mockDestination(current, values.mockResult)
  if (op === 'pci')
    return values.result?.startsWith('Cleared') ? 'UCO Documents Pending' : values.result
  if (op === 'outcome' || op === 'enrol') return values.result
  if (['confirmFunds', 'depositReview'].includes(op)) return current
  return destinations[op] || target || current
}
export function workflowTeam(stage) {
  if (
    [
      received,
      assessment,
      'On Hold',
      'Sent for Submission',
      waitingOffer,
      'UCO Documents Pending',
      'Waiting for UCO',
    ].includes(stage)
  )
    return 'Admissions'
  if (
    ['Conditional Offer Issued', 'Formal PCI', 'PCI resit', pciResults[2]].includes(stage) ||
    stage?.startsWith('Mock PCI')
  )
    return 'Conversion'
  return 'Compliance'
}

export const legacyStageMap = {
  Draft: received,
  Submitted: assessment,
  Assessment: assessment,
  'Ready for decision': assessment,
  'Awaiting documents': 'On Hold',
  Accepted: waitingOffer,
  'Offer received': 'Conditional Offer Issued',
  'Conditional offer': 'Conditional Offer Issued',
  'Mock PCI': 'Mock PCI 1',
  'Mock PCI 1': 'Mock PCI 1',
  'Mock PCI 2': 'Mock PCI 2',
  'Mock PCI 3': 'Mock PCI 3',
  'Formal PCI': 'Formal PCI',
  'Retest approved': 'PCI resit',
  'PCI resit': 'PCI resit',
  'PCI failed': pciResults[2],
  'PCI passed': 'UCO Documents Pending',
  'Unconditional offer': 'UCO Issued',
  Payment: 'CAS Documents Pending',
  'Deposit due': 'CAS Documents Pending',
  'Financial and TB documents': 'CAS Documents Pending',
  'University funds confirmed': 'Waiting for CAS',
  'CAS issued': 'CAS Issued',
  Deferred: 'Visa Issued',
  'Visa submitted': 'Visa Applied',
  'Visa granted': 'Visa Issued',
  Travel: 'Visa Issued',
}
