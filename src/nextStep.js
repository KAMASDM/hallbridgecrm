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
    ['Conditional offer', 'Offer received', 'Retest approved'],
    'mock',
    'Arrange a mock interview and confirm the appointment with the student.',
  ],
  [
    ['Mock PCI', 'Formal PCI'],
    'pci',
    'Record the formal PCI decision separately from mock feedback.',
  ],
  [['PCI passed'], 'payment', 'Record the payment details and attach the receipt.'],
  [['Payment'], 'cas', 'Verify payment and final qualification evidence before issuing CAS.'],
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
  const step = milestone(r.stage)
  const files = r.docs || {}
  const pending = (r.required || []).filter(
    (k) =>
      !['Accepted', 'Not applicable', ...(r.stage === 'Draft' ? ['Uploaded'] : [])].includes(
        files[k]?.status,
      ),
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
        (r.stage === 'Draft' ? 'Supply' : 'Review') +
        ' the remaining evidence: ' +
        pending.join(', '),
    }
  if (
    r.stage === 'Payment' &&
    r.history?.filter((e) => e.action === 'Record payment').at(-1)?.verification !== 'Verified'
  )
    return { ...step, op: 'payment', text: 'Record a verified payment receipt before issuing CAS.' }
  if (r.stage === 'Payment' && r.casRequired?.some((k) => files[k]?.status !== 'Accepted'))
    return {
      ...step,
      op: 'documents',
      text: 'Review and accept the final qualification evidence before issuing CAS.',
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
  let stage = actions[op]?.to || record.stage
  if (op === 'pci')
    stage =
      values.result && values.result !== 'Pending'
        ? 'PCI ' + values.result.toLowerCase()
        : 'Formal PCI'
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
