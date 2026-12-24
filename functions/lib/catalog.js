import {
  assessment,
  legacyStageMap,
  waitingOffer,
  stageActions,
  journeyStages,
  paymentBands,
} from './applicationWorkflow.js'
import { offerStages, interviewStages, depositStages, checks } from './postApplication.js'
import { documentTypes, visaCircumstances } from './documents.js'
export { documentTypes, requiredDocs } from './documents.js'
export const internal = 'hallbridge'
export const rights = {
  admissions: 'View applications',
  intake: 'Create and submit applications',
  upload: 'Upload applicant evidence',
  evidence: 'Read private evidence files',
  offerLetters: 'Read offer letters',
  leads: 'Manage direct enquiries',
  assign: 'Assign work',
  assess: 'Assess files and documents',
  approve: 'Approve controlled stage transitions',
  offer: 'Issue offers',
  progress: 'Manage student progression',
  tasks: 'Manage tasks',
  messages: 'Prepare communications',
  reports: 'View reports',
  scheduleReports: 'Manage scheduled reporting',
  export: 'Export reports',
  agencies: 'Manage agencies',
  access: 'Manage roles and people',
  catalogue: 'Manage course catalogue',
  hr: 'Manage all HR and payroll',
  hrPeople: 'Manage employee records',
  hrAttendance: 'Manage attendance',
  hrPayroll: 'Run payroll and export bank transfers',
  hrReviews: 'Manage performance reviews',
  hrRelations: 'Manage bonuses and warnings',
  hrLifecycle: 'Manage onboarding and exits',
  hrDocs: 'Manage employee documents',
  self: 'Employee self-service',
  audit: 'View audit history',
  retention: 'Manage retention',
}
export const agencyRights = [
  'leads',
  'admissions',
  'intake',
  'upload',
  'evidence',
  'offerLetters',
  'tasks',
  'messages',
  'reports',
  'export',
  'access',
]
export const baseRoles = [
  ['administrator', 'Administrator', Object.keys(rights)],
  [
    'counsellor',
    'Counsellor',
    [
      'admissions',
      'intake',
      'upload',
      'evidence',
      'offerLetters',
      'leads',
      'tasks',
      'messages',
      'self',
    ],
  ],
  [
    'assessor',
    'Assessor',
    [
      'admissions',
      'upload',
      'evidence',
      'offerLetters',
      'assess',
      'progress',
      'tasks',
      'messages',
      'self',
    ],
  ],
  [
    'officer',
    'Offer officer',
    [
      'admissions',
      'upload',
      'evidence',
      'offerLetters',
      'assess',
      'offer',
      'progress',
      'messages',
      'self',
    ],
  ],
  [
    'lead',
    'Team lead',
    [
      'admissions',
      'intake',
      'upload',
      'evidence',
      'offerLetters',
      'assign',
      'leads',
      'assess',
      'progress',
      'tasks',
      'messages',
      'reports',
      'export',
      'self',
    ],
  ],
  ['partner', 'Agency administrator', agencyRights],
  [
    'agent',
    'Agency adviser',
    ['leads', 'admissions', 'intake', 'upload', 'evidence', 'offerLetters', 'tasks', 'messages'],
  ],
  ['people', 'HR manager', ['hr', 'self']],
]
export const stages = [
  ...new Set([
    ...journeyStages,
    'Draft',
    'Submitted',
    'Accepted',
    'Offer received',
    'Assessment',
    'Awaiting documents',
    'Ready for decision',
    'Conditional offer',
    'Unconditional offer',
    'Mock PCI 1',
    'Mock PCI 2',
    'Mock PCI 3',
    'Formal PCI',
    'PCI resit',
    'Deposit due',
    'Financial and TB documents',
    'University funds confirmed',
    'CAS issued',
    'Visa submitted',
    'Visa granted',
    'Travel',
    'Enrolled',
  ]),
]
export const categories = {
  reminder: [
    'Pending task reminder',
    'A task assigned to your team needs attention. Open the work queue to review it.',
  ],
  report: ['Scheduled report', 'Your Hallbridge management report is available below.'],
  acknowledgement: [
    'Application received',
    'We have received your application and will review your file.',
  ],
  documents: [
    'Document request',
    'Please review the document request on your application and upload the evidence requested.',
  ],
  offer: [
    'Conditional offer',
    'Your conditional offer is available. Please review the letter and outstanding conditions.',
  ],
  universityOffer: [
    'University offer received',
    'Your university has sent an offer letter. Please contact your adviser to review the letter and respond by the university deadline.',
  ],
  mock: [
    'Mock PCI appointment',
    'Please review your mock interview appointment and confirm your availability.',
  ],
  pci: [
    'PCI outcome',
    'Your formal interview outcome has been recorded. Please review the next steps with your adviser.',
  ],
  interviewBooking: [
    'Formal PCI appointment',
    'Please confirm the interview appointment with your adviser.',
  ],
  depositReminder: [
    'University deposit',
    'Review the tuition deposit and verified payments with your adviser.',
  ],
  financeRequest: [
    'Pre-CAS document review',
    'Please contact your adviser about financial evidence and the TB certificate decision for your application.',
  ],
  payment: ['Payment confirmation', 'Your payment record has been updated.'],
  cas: ['CAS available', 'Your Confirmation of Acceptance for Studies is available for review.'],
  visa: ['Visa update', 'There is an update on your visa record.'],
  travel: ['Travel and enrolment', 'Please confirm your travel and enrolment details.'],
  followup: ['Application follow-up', 'Your adviser has a follow-up regarding your application.'],
  agency: ['Agency update', 'Please review this update from the Hallbridge team.'],
  concern: ['Agency concern', 'Please review the concern raised by your relationship manager.'],
  appreciation: ['Agency appreciation', 'Thank you for your contribution to student recruitment.'],
  invitation: [
    'Workspace invitation',
    'Use the button below to activate your invitation. Enter this email address, choose a password, then check your inbox for your verification link. If you already have a Hallbridge account, select Sign in.',
  ],
  decision: [
    'Assessment decision',
    'Your assessment decision is available. Please contact your adviser for the next steps.',
  ],
  hr: ['Employee notification', 'There is an update in your employee workspace.'],
}
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const liveWorkspace = 'https://hallbridgecrm.web.app/?workspace=live'
const emailActions = {
  reminder: ['Open my work queue', '#tasks'],
  report: ['Ask about this report'],
  acknowledgement: ['Contact my admissions adviser'],
  documents: ['Arrange secure document submission'],
  offer: ['Discuss my offer conditions'],
  universityOffer: ['Review my offer with my adviser'],
  mock: ['Confirm my interview availability'],
  pci: ['Discuss my interview outcome'],
  interviewBooking: ['Confirm my interview'],
  depositReminder: ['Review my deposit'],
  financeRequest: ['Arrange secure document submission'],
  payment: ['Ask about my payment record'],
  cas: ['Ask about my CAS'],
  visa: ['Discuss my visa update'],
  travel: ['Confirm my travel details'],
  followup: ['Reply to my adviser'],
  agency: ['Reply to the partnerships team'],
  concern: ['Respond to this concern'],
  appreciation: ['Reply to the Hallbridge team'],
  invitation: ['Activate my invitation', '&action=activate'],
  decision: ['Discuss my application decision'],
  hr: ['Open People & HR', '#hr'],
}
export function renderMessage(category, name, reference, detail = '', invitedEmail = '') {
  const [subject, body] = categories[category]
  const [label, route] = emailActions[category]
  const title = subject + (reference ? ' · ' + reference : '')
  const url = route
    ? liveWorkspace +
      route +
      (category === 'invitation' && invitedEmail
        ? '#invite=' + encodeURIComponent(invitedEmail)
        : '')
    : 'mailto:connect@hallbridgecrm.com?subject=' +
      encodeURIComponent(('Re: ' + title).replace(/[\r\n]/g, ' '))
  const greeting = 'Hello ' + name + ','
  const paragraphs = [greeting, body, detail, reference ? 'Reference: ' + reference : ''].filter(
    Boolean,
  )
  return emailLayout(subject, title, paragraphs, label, url)
}
export function renderTaskReminder(recipient, task, record) {
  const [heading, intro] = categories.reminder
  const [label, route] = emailActions.reminder
  const date = new Date(task.due + 'T00:00:00Z')
  const due = Number.isFinite(date.getTime())
    ? date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : task.due
  const lines = ['Hello ' + recipient + ',', intro, task.name, 'Due: ' + due]
  if (record?.name) {
    lines.push((task.caseId ? 'Application for ' : 'Enquiry from ') + record.name)
    if (task.caseId) {
      const programme = [record.course, record.university, record.intake].filter(Boolean)
      if (programme.length) lines.push(programme.join(' · '))
    }
  }
  return emailLayout(heading, heading + ' · ' + task.name, lines, label, liveWorkspace + route)
}
export function renderVerificationEmail(name, workspace, url) {
  const title = 'Verify your Hallbridge email'
  return emailLayout(
    title,
    title,
    [
      'Hello ' + name + ',',
      'Confirm this email address to finish activating your account for ' + workspace + '.',
      'After verifying, return to the CRM and select Check verification. On another device, sign in with your email and password.',
      'If you did not request access, you can ignore this email.',
    ],
    'Verify my email address',
    url,
  )
}
function emailLayout(subject, title, paragraphs, label, url) {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f6f2fb;color:#41394d;font:16px/1.6 Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#fff;border:1px solid #e4dbee;border-radius:12px">
<tr><td style="background:#ede4fa;color:#493562;padding:20px 26px;font-weight:bold"><img src="https://hallbridgecrm.web.app/images/hallbridge-logo.png" alt="Hallbridge Education" width="104" style="display:block;height:auto;border:0"></td></tr>
<tr><td style="padding:24px 26px"><h1 style="margin:0 0 20px;font-size:25px;line-height:1.25">${esc(subject)}</h1>
${paragraphs.map((line) => '<p style="margin:0 0 14px">' + esc(line).replaceAll('\n', '<br>') + '</p>').join('')}
<table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#63419a" style="border-radius:7px;mso-padding-alt:12px 18px"><a href="${esc(url)}" style="display:inline-block;padding:12px 18px;color:#ffffff;font:bold 15px Arial,sans-serif;text-decoration:none">${esc(label)}</a></td></tr></table>
<p style="margin:22px 0 0;font-size:13px;color:#62576e">Hallbridge Education · <a style="color:#594078" href="mailto:connect@hallbridgecrm.com">connect@hallbridgecrm.com</a></p>
</td></tr></table></td></tr></table></body></html>`
  return {
    subject: title,
    text: [...paragraphs, label + ': ' + url, 'Hallbridge Education'].join('\n\n'),
    html,
  }
}
export const field = (key, label, type = 'text', options, required = true) => ({
  key,
  label,
  type,
  options,
  required,
})
const f = field,
  choice = (k, l, o) => f(k, l, 'select', o)
const interview = [
  f('appointment', 'Interview date and time', 'datetime-local'),
  f('timezone', 'Time zone'),
  f('owner', 'Interview owner', 'staff'),
]
export const actions = {
  outstanding: {
    label: 'Request outstanding information',
    from: ['Submitted', 'Assessment', 'Awaiting documents', 'Ready for decision'],
    to: 'Awaiting documents',
    right: 'assess',
    fields: [f('notes', 'Information or documents required', 'textarea')],
  },
  informationReceived: {
    label: 'Return to admissions decision',
    from: ['Awaiting documents'],
    to: 'Submitted',
    right: 'assess',
    fields: [f('notes', 'Information received', 'textarea')],
  },
  unconditional: {
    label: 'Issue unconditional offer',
    from: [
      'Submitted',
      'Assessment',
      'Ready for decision',
      'Accepted',
      ...offerStages,
      ...interviewStages,
      ...depositStages,
    ],
    right: 'offer',
    fields: [f('file', 'Unconditional offer letter', 'file'), f('date', 'Letter date', 'date')],
  },
  requestEvidence: {
    label: 'Request post-offer evidence',
    from: [...offerStages, ...interviewStages, ...depositStages, 'CAS issued'],
    right: 'assess',
    fields: [
      choice('document', 'Document', documentTypes),
      f('reason', 'What the student needs to provide', 'textarea'),
    ],
  },
  clearConditions: {
    label: 'Confirm offer conditions met',
    from: [...offerStages, ...interviewStages, ...depositStages],
    right: 'offer',
    fields: [f('notes', 'Evidence and clearance notes', 'textarea')],
  },
  withdrawOffer: {
    label: 'Withdraw conditional offer',
    from: ['Conditional offer'],
    to: 'Rejected',
    right: 'offer',
    fields: [f('reason', 'Withdrawal reason', 'textarea')],
  },
  mockTwo: {
    label: 'Complete Mock PCI 1 and book Mock PCI 2',
    from: ['Mock PCI 1', 'Mock PCI'],
    to: 'Mock PCI 2',
    right: 'progress',
    fields: [{ ...f('feedback', 'Mock PCI 1 feedback', 'textarea'), mockRound: 1 }, ...interview],
  },
  mockThree: {
    label: 'Book third Delhi mock interview',
    right: 'progress',
    from: ['Mock PCI 2'],
    to: 'Mock PCI 3',
    fields: [f('feedback', 'Second mock feedback', 'textarea'), ...interview],
  },
  confirmFunds: {
    label: 'Confirm university receipt of funds',
    right: 'progress',
    from: ['Unconditional offer', 'Deposit due', 'Payment', 'Financial and TB documents'],
    to: 'University funds confirmed',
    fields: [
      f('tuition', 'Confirmed tuition fee (GBP)', 'number'),
      f('reference', 'University finance confirmation reference'),
      f('date', 'Confirmation date', 'date'),
    ],
  },
  formalBooking: {
    label: 'Book online pre-CAS after mock preparation',
    from: ['Mock PCI 2', 'Mock PCI 3'],
    to: 'Formal PCI',
    right: 'progress',
    fields: [{ ...f('feedback', 'Mock PCI 2 feedback', 'textarea'), mockRound: 2 }, ...interview],
  },
  resit: {
    label: 'Book PCI resit',
    from: ['Formal PCI', 'PCI failed'],
    to: 'PCI resit',
    right: 'progress',
    fields: [f('reason', 'Resit reason', 'textarea'), ...interview],
  },
  depositReview: {
    label: 'Confirm 50% deposit received',
    from: ['PCI passed', 'Deposit due', 'Payment'],
    to: 'Financial and TB documents',
    right: 'progress',
    fields: [f('tuition', 'Confirmed tuition fee (GBP)', 'number')],
  },
  financeReview: {
    label: 'Review financial and TB documents',
    from: ['Financial and TB documents'],
    right: 'progress',
    fields: [
      choice('status', 'Compliance decision', ['Outstanding', 'Not met yet', 'Requirements met']),
      f('notes', 'Finance and TB review notes', 'textarea'),
    ],
  },
  notProceeding: {
    label: 'Not proceeding to visa',
    from: ['CAS issued'],
    to: 'Not proceeding',
    right: 'progress',
    fields: [f('reason', 'Reason for not proceeding', 'textarea')],
  },
  checkpoint: {
    label: 'Record student milestone',
    from: [...new Set(Object.values(checks).flat())],
    right: 'progress',
    fields: [
      choice('checkpoint', 'Student milestone', Object.keys(checks)),
      f('date', 'Completion date', 'date'),
    ],
  },

  submit: {
    label: 'Submit for assessment',
    from: ['Draft'],
    to: assessment,
    right: 'intake',
    fields: [],
  },
  assign: {
    label: 'Assign officer',
    right: 'assign',
    fields: [
      f('owner', 'Assigned officer', 'staff'),
      f('next', 'Next action'),
      f('due', 'Due date', 'date'),
    ],
  },
  assess: {
    label: 'Begin assessment',
    from: ['Submitted', 'Awaiting documents'],
    to: 'Assessment',
    right: 'assess',
    fields: [f('notes', 'Assessment notes', 'textarea')],
  },
  query: {
    label: 'Request replacement',
    from: ['Submitted', 'Assessment', 'Awaiting documents', 'Ready for decision'],
    to: 'Awaiting documents',
    right: 'assess',
    fields: [
      choice('document', 'Document', documentTypes),
      f('reason', 'Reason for replacement', 'textarea'),
    ],
  },
  ready: {
    label: 'Ready for decision',
    from: ['Assessment', 'Awaiting documents'],
    to: 'Ready for decision',
    right: 'assess',
    fields: [f('notes', 'Assessment decision', 'textarea')],
  },
  accept: {
    label: 'Record university acceptance',
    from: ['Submitted', 'Assessment', 'Ready for decision'],
    to: 'Accepted',
    right: 'assess',
    fields: [f('date', 'University decision date', 'date')],
  },
  reject: {
    label: 'Reject application',
    from: ['Submitted', 'Awaiting documents', 'Assessment', 'Ready for decision'],
    to: 'Rejected',
    right: 'assess',
    fields: [f('reason', 'Decision reason', 'textarea'), f('date', 'Decision date', 'date')],
  },
  universityOffer: {
    label: 'Upload university offer letter',
    from: ['Accepted'],
    to: 'Offer received',
    right: 'offer',
    fields: [
      f('file', 'University offer letter', 'file'),
      f('date', 'Letter date', 'date'),
      f('conditions', 'Offer conditions', 'textarea', null, false),
    ],
  },
  offer: {
    label: 'Issue conditional offer',
    from: ['Submitted', 'Assessment', 'Accepted', 'Ready for decision', 'Conditional offer'],
    to: 'Conditional offer',
    right: 'offer',
    fields: [
      f('conditions', 'Outstanding conditions', 'textarea'),
      f('file', 'Signed offer letter', 'file'),
      f('recipients', 'Recipients'),
      f('date', 'Issue date', 'date'),
    ],
  },
  mock: {
    label: 'Book Mock PCI 1',
    from: offerStages,
    to: 'Mock PCI 1',
    right: 'progress',
    fields: [
      f('appointment', 'Appointment', 'datetime-local'),
      f('timezone', 'Time zone'),
      f('owner', 'Interview owner', 'staff'),
    ],
  },
  conditions: {
    label: 'Update offer conditions',
    right: 'offer',
    from: [...offerStages, ...interviewStages, ...depositStages],
    fields: [f('conditions', 'Remaining conditions or confirmation', 'textarea')],
  },
  feedback: {
    label: 'Record mock feedback',
    from: ['Mock PCI'],
    right: 'progress',
    fields: [
      choice('attendance', 'Attendance', ['Attended', 'Absent', 'Rescheduled']),
      f('feedback', 'Feedback', 'textarea'),
      f('next', 'Next action'),
    ],
  },
  pci: {
    label: 'Record formal PCI',
    from: ['Formal PCI', 'PCI resit', 'Retest approved'],
    right: 'progress',
    fields: [
      choice('result', 'Formal PCI result', ['Pending', 'Passed', 'Failed']),
      f('date', 'Decision date', 'date'),
      f('notes', 'Decision notes', 'textarea'),
    ],
  },
  retest: {
    label: 'Approve retest',
    from: ['PCI failed'],
    to: 'Retest approved',
    right: 'assess',
    fields: [f('reason', 'Approval reason', 'textarea')],
  },
  payment: {
    label: 'Record payment',
    right: 'progress',
    fields: [
      f('amount', 'Amount (GBP)', 'number'),
      f('paymentStatus', 'Payment status', 'select', paymentBands, false),
      f('currency', 'Currency'),
      f('date', 'Payment date', 'date'),
      f('reference', 'Payment reference'),
      choice('verification', 'Verification', ['Pending', 'Verified', 'Rejected']),
      f('file', 'Payment receipt', 'file'),
    ],
  },
  casLetter: {
    label: 'Upload CAS letter',
    from: depositStages,
    right: 'progress',
    fields: [
      f('reference', 'CAS reference'),
      f('date', 'Letter date', 'date'),
      f('file', 'CAS letter', 'file'),
    ],
  },
  cas: {
    label: 'Record CAS',
    from: ['Financial and TB documents', 'University funds confirmed'],
    to: 'CAS issued',
    right: 'progress',
    fields: [
      f('reference', 'CAS reference'),
      f('date', 'Issue date', 'date'),
      f('file', 'CAS letter (optional if already saved under this reference)', 'file', null, false),
    ],
  },
  visaChecklist: {
    label: 'Set visa document requirements',
    right: 'progress',
    from: [
      ...offerStages,
      ...interviewStages,
      ...depositStages,
      'Offer received',
      'Conditional offer',
      'Mock PCI',
      'Formal PCI',
      'PCI passed',
      'PCI failed',
      'Retest approved',
      'Payment',
      'CAS issued',
    ],
    fields: [
      f(
        'visaCircumstances',
        'Applicable visa and funding circumstances',
        'multi',
        Object.keys(visaCircumstances),
        false,
      ),
      choice('confirmation', 'Review confirmation', [
        'Checked against the individual UKVI checklist',
      ]),
    ],
  },
  visa: {
    label: 'Record visa submission',
    from: ['CAS issued'],
    to: 'Visa submitted',
    right: 'progress',
    fields: [f('reference', 'GWF reference'), f('date', 'Submission date', 'date')],
  },
  outcome: {
    label: 'Record visa outcome',
    from: ['Visa submitted'],
    right: 'progress',
    fields: [
      choice('result', 'Outcome', ['Granted', 'Refused', 'Withdrawn']),
      f('date', 'Outcome date', 'date'),
      f('reason', 'Outcome details', 'textarea'),
      f('file', 'Evidence', 'file', null, false),
    ],
  },
  travel: {
    label: 'Update travel',
    from: ['Visa granted', 'Travel'],
    to: 'Travel',
    right: 'progress',
    fields: [
      f('planned', 'Planned travel', 'date'),
      f('actual', 'Actual travel', 'date', null, false),
    ],
  },
  enrol: {
    label: 'Record enrolment',
    from: ['Visa granted', 'Travel', 'Deferred'],
    right: 'progress',
    fields: [
      choice('result', 'Enrolment status', ['Expected', 'Enrolled', 'Deferred', 'Did not enrol']),
      f('date', 'Confirmation date', 'date'),
      f('source', 'Confirmation source'),
      f('file', 'Evidence', 'file', null, false),
    ],
  },
  ysj: {
    label: 'Log YSJ submission',
    right: 'assess',
    fields: [
      f('reference', 'YSJ reference'),
      f('date', 'Submission date', 'date'),
      f('notes', 'Acknowledgement'),
    ],
  },
  note: {
    label: 'Add internal note',
    right: 'admissions',
    fields: [f('notes', 'Internal note', 'textarea')],
  },
  review: {
    label: 'Review evidence',
    right: 'assess',
    fields: [
      choice('document', 'Document', documentTypes),
      choice('status', 'Decision', ['Accepted', 'Not applicable']),
      f('reason', 'Decision notes'),
    ],
  },
  upload: {
    label: 'Upload document',
    right: 'upload',
    fields: [choice('document', 'Document', documentTypes), f('file', 'Document file', 'file')],
  },
}
actions.revise = {
  label: 'Issue revised offer',
  from: [...offerStages, ...interviewStages, ...depositStages],
  right: 'offer',
  fields: actions.offer.fields,
}

const transition = (label, to, right, fields = []) => ({ label, to, right, fields })
const reason = [f('reason', 'Reason', 'textarea')]
Object.assign(actions, {
  sendForSubmission: transition('Send for submission', 'Sent for Submission', 'assess', [
    f('conditions', 'Assessment conditions and comments', 'textarea', null, false),
  ]),
  assessmentHold: transition('Place assessment on hold', 'On Hold', 'assess', [
    f('reason', 'Pending documents or information required', 'textarea'),
  ]),
  resumeAssessment: transition('Resume assessment', assessment, 'assess'),
  dropout: transition('Record dropout', 'Dropout', 'assess', reason),
  awaitUco: transition('Mark waiting for UCO', 'Waiting for UCO', 'offer'),
  ucoPending: transition('Mark UCO documents pending', 'UCO Documents Pending', 'offer', reason),
  ucoRejected: transition('Record university rejection', 'Rejected by University', 'offer', reason),
  beginCas: transition('Start CAS document review', 'CAS Documents Pending', 'progress'),
  awaitCas: transition('Mark waiting for CAS', 'Waiting for CAS', 'progress'),
  casPending: transition('Mark CAS documents pending', 'CAS Documents Pending', 'progress', reason),
  casWithdrawn: transition('Record CAS withdrawal', 'CAS Withdrawn', 'progress', reason),
  ukviInterview: transition('Record UKVI interview', 'UKVI Interview', 'progress'),
  paymentStatus: {
    label: 'Update payment status',
    right: 'progress',
    fields: [choice('paymentStatus', 'Payment status', paymentBands)],
  },
})
actions.ysj.to = waitingOffer
actions.ysj.fields.push(
  f('universityStudentId', 'University Student ID (if issued)', 'text', null, false),
)
for (const [stage, operations] of Object.entries(stageActions)) {
  for (const op of operations) {
    const a = actions[op]
    a.from = [...new Set([...(a.from || []), stage])]
  }
}

actions.conditions.from.push(
  assessment,
  'On Hold',
  'Sent for Submission',
  waitingOffer,
  'Conditional Offer Issued',
  'UCO Documents Pending',
  'Waiting for UCO',
)
actions.confirmFunds.from.push('CAS Documents Pending', 'Waiting for CAS')
actions.financeReview.from.push('CAS Documents Pending', 'Waiting for CAS')
actions.visaChecklist.from.push('CAS Issued')

actions.updateJourney = {
  label: 'Continue in updated application workflow',
  right: 'assess',
  from: Object.keys(legacyStageMap),
  fields: [],
}
actions.feedback.from.push('Mock PCI 1', 'Mock PCI 2', 'Mock PCI 3')
actions.depositReview.from.push('CAS Documents Pending', 'Waiting for CAS')
actions.requestEvidence.from.push(
  'Conditional Offer Issued',
  'UCO Documents Pending',
  'Waiting for UCO',
  'UCO Issued',
  'CAS Documents Pending',
  'Waiting for CAS',
)
