import {
  isMockDecision,
  mockDestination,
  received,
  workflowDestination,
} from '../functions/lib/applicationWorkflow.js'
import { paidPence, financeEvidenceMet, currentJobs } from '../functions/lib/postApplication.js'
import { actions } from '../functions/lib/catalog.js'

// Ordered milestones are shared by the dashboard and the action drawer.
const milestones = [
  [['Draft'], 'submit', 'Complete the admissions checklist and submit the application.'],
  [
    ['Submitted'],
    'assess',
    'Review the submitted file and record the university’s acceptance or rejection when received.',
  ],
  [
    ['Assessment', 'Awaiting documents'],
    'ready',
    'Review each required document before recording the assessment decision.',
  ],
  [
    ['Ready for decision'],
    'offer',
    'The offer officer records the conditions and attaches the signed letter.',
  ],
  [
    ['Accepted'],
    'universityOffer',
    'Upload the offer letter received for this university application.',
  ],
  [
    ['Conditional offer', 'Unconditional offer', 'Offer received'],
    'mock',
    'Book Mock PCI 1 with the student and assign the interview owner.',
  ],
  [
    ['Mock PCI', 'Mock PCI 1'],
    'mockTwo',
    'Record the first mock outcome and book the next interview.',
  ],
  [['Mock PCI 2', 'Mock PCI 3'], 'formalBooking', 'Record the mock interview outcome.'],
  [
    ['Formal PCI', 'PCI resit', 'Retest approved'],
    'pci',
    'Record the interview decision. A resit can be booked from formal PCI.',
  ],
  [
    ['PCI passed', 'Deposit due', 'Payment'],
    'depositReview',
    'Confirm the tuition fee and verify receipts covering at least half of it.',
  ],
  [
    ['Financial and TB documents'],
    'financeReview',
    'Review financial evidence and record whether the TB requirement is satisfied.',
  ],
  [['CAS issued'], 'visa', 'Confirm the visa evidence and record the GWF reference on submission.'],
  [['Visa submitted'], 'outcome', 'Record the visa decision and any supporting evidence.'],
  [['Visa granted'], 'travel', 'Confirm the planned and actual travel dates.'],
  [['Travel', 'Deferred'], 'enrol', 'Confirm the enrolment outcome and record its source.'],
]
const special = {
  'PCI failed': [
    'retest',
    'Review the failed attempt. An authorised assessor can approve a retest.',
  ],
  'Not proceeding': [null, 'Review the reason recorded after CAS in History.'],
  Rejected: [null, 'Review the recorded decision and correspondence in History.'],
  'Visa refused': [null, 'Review the refusal reason and evidence in History.'],
  'Visa withdrawn': [null, 'Review the withdrawal in History.'],
  Enrolled: [null, 'Enrolment is recorded. Review the completed journey in History.'],
  'Did not enrol': [null, 'The final outcome is recorded in History.'],
}
export function milestone(stage) {
  const index = milestones.findIndex(([stages]) => stages.includes(stage))
  const [op, text] = special[stage] ||
    milestones[index]?.slice(1) || [null, 'Review the latest update in History.']
  return { op, text, number: index + 1 }
}
export function nextStep(r) {
  if (
    r.studentIntake &&
    ['Draft', 'Application Received'].includes(r.stage) &&
    (!r.courseId || ['name', 'country', 'email', 'passportNumber'].some((k) => !r[k]))
  )
    return {
      op: 'studentDetails',
      text: 'Complete the student details and select one course before submission.',
    }
  if (
    r.stage === received &&
    r.required?.some(
      (k) => !['Uploaded', 'Accepted', 'Not applicable'].includes(r.docs?.[k]?.status),
    )
  )
    return {
      op: 'documents',
      text: 'Complete the required document checklist before submitting for assessment.',
    }
  if (r.applicationWorkflow || r.stage === received) {
    const job = currentJobs(r)[0]
    return job
      ? { op: job[4], text: job[0] }
      : { op: null, text: 'Review the recorded outcome in History.' }
  }
  if (r.studentIntake && !['Draft', 'Application Received'].includes(r.stage)) {
    const job = currentJobs(r)[0]
    if (job) return { op: job[4], text: job[0] }
    if (r.closed) return { op: null, text: 'Review the recorded outcome in History.' }
  }
  const step = milestone(r.stage)
  const files = r.docs || {}
  const pending = (r.required || []).filter(
    (k) =>
      ![
        'Accepted',
        'Not applicable',
        ...(['Draft', 'Application Received'].includes(r.stage) ? ['Uploaded'] : []),
      ].includes(files[k]?.status),
  )
  const replacements = Object.keys(files).filter(
    (k) => files[k]?.status === 'Replacement requested',
  )
  if (r.stage === 'Awaiting documents' && replacements.length)
    return {
      ...step,
      op: 'documents',
      text: 'Replace the requested evidence: ' + replacements.join(', '),
    }
  if (['Draft', 'Assessment', 'Awaiting documents'].includes(r.stage) && pending.length)
    return {
      ...step,
      op: 'documents',
      text:
        (['Draft', 'Application Received'].includes(r.stage) ? 'Supply' : 'Review') +
        ' the remaining evidence: ' +
        pending.join(', '),
    }
  if (r.finalPciFailure)
    return { ...step, op: null, text: 'Review the final PCI decision in History.' }
  if (r.stage === 'Awaiting documents' && r.outstandingInfo?.length)
    return {
      ...step,
      op: 'informationReceived',
      text: 'Review the requested information and return the file to Admissions when it arrives.',
    }
  if (
    ['PCI passed', 'Deposit due', 'Payment'].includes(r.stage) &&
    (!paidPence(r) || (r.tuitionPence && paidPence(r) < Math.ceil(r.tuitionPence / 2)))
  )
    return {
      ...step,
      op: 'payment',
      text: 'Record verified payments until they cover 50% of tuition.',
    }
  if (r.stage === 'Financial and TB documents') {
    if (!financeEvidenceMet(r))
      return {
        ...step,
        op: 'documents',
        text: 'Upload and review the financial evidence and complete the TB certificate decision.',
      }
    if (r.financeStatus === 'Requirements met') {
      if (r.conditions && !r.conditionsMet)
        return {
          ...step,
          op: 'clearConditions',
          text: 'Clear the outstanding offer conditions before issuing CAS.',
        }
      if (r.casRequired?.some((k) => files[k]?.status !== 'Accepted'))
        return {
          ...step,
          op: 'documents',
          text: 'Accept final qualification evidence before issuing CAS.',
        }
      return { ...step, op: 'cas', text: 'Record the CAS reference and university letter.' }
    }
  }
  if (r.stage === 'CAS issued' && !r.visaRequired)
    return {
      ...step,
      op: 'visaChecklist',
      text: 'Set the individual visa checklist before recording submission.',
    }
  if (
    r.stage === 'CAS issued' &&
    ['Passport', ...(r.visaRequired || [])].some((k) => files[k]?.status !== 'Accepted')
  )
    return {
      ...step,
      op: 'documents',
      text: 'Review the passport and each required visa document before submission.',
    }
  return step
}
export function afterAction(op, record, values) {
  if (isMockDecision(op)) {
    if (!values.mockResult) return 'Select the mock interview outcome.'
    if (record.stage === 'Mock PCI 3' && values.mockResult === 'Failed')
      return 'Record the failure and keep the application at Mock PCI 3 for review.'
    return 'Book the next interview for ' + mockDestination(record.stage, values.mockResult) + '.'
  }
  if (record.applicationWorkflow || record.stage === received) {
    const next = workflowDestination(op, values, actions[op]?.to, record.stage)
    return next && next !== record.stage
      ? 'Application moves to ' + next + '.'
      : 'Update saved in application history.'
  }
  if (record.studentIntake) {
    if (op === 'pci')
      return values.result === 'Passed'
        ? 'Next: issue the unconditional offer.'
        : values.result === 'Failed'
          ? record.pciAttempts
            ? 'Both pre-CAS attempts are complete.'
            : 'One online pre-CAS attempt remains.'
          : 'Await the online interview outcome.'
    if (op === 'unconditional') return 'Next: record the fee deposit.'
    if (op === 'confirmFunds') return 'Next: record the university CAS letter.'
    if (op === 'universityOffer') return 'Next: book the first Delhi mock interview.'
  }
  let stage = actions[op]?.to || record.stage
  if (op === 'pci')
    stage =
      values.result === 'Passed'
        ? 'Deposit due'
        : values.result === 'Failed'
          ? 'PCI failed'
          : record.stage
  if (op === 'pci' && values.result === 'Failed')
    return 'The unsuccessful PCI decision closes this application.'
  if (op === 'universityOffer')
    stage = values.conditions ? 'Conditional offer' : 'Unconditional offer'
  if (
    op === 'unconditional' &&
    ['Submitted', 'Assessment', 'Ready for decision', 'Accepted', 'Conditional offer'].includes(
      record.stage,
    )
  )
    stage = 'Unconditional offer'
  if (op === 'financeReview' && values.status === 'Requirements met')
    return 'Check offer conditions and final qualifications before issuing CAS.'
  if (op === 'outcome' && values.result) stage = 'Visa ' + values.result.toLowerCase()
  if (op === 'enrol' && values.result && values.result !== 'Expected') stage = values.result
  if (op === 'payment' && values.verification !== 'Verified')
    return 'Verify the payment receipt before the CAS step.'
  if (op === 'upload' && record.stage !== 'Draft')
    return 'Review the new document version and its status before continuing the current stage.'
  if (op === 'upload')
    return 'Check the updated document status. When all admission requirements are present, the draft can be submitted.'
  if (op === 'note')
    return 'The next officer can read and reply to this handover in Internal notes.'
  return milestone(stage).text
}
