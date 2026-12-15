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
    ['admissions', 'intake', 'upload', 'evidence', 'offerLetters', 'tasks', 'messages'],
  ],
  ['people', 'HR manager', ['hr', 'self']],
]
export const stages = [
  'Draft',
  'Submitted',
  'Assessment',
  'Awaiting documents',
  'Ready for decision',
  'Conditional offer',
  'Mock PCI',
  'Formal PCI',
  'Payment',
  'CAS issued',
  'Visa submitted',
  'Visa granted',
  'Travel',
  'Enrolled',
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
  mock: [
    'Mock PCI appointment',
    'Please review your mock interview appointment and confirm your availability.',
  ],
  pci: [
    'PCI outcome',
    'Your formal interview outcome has been recorded. Please review the next steps with your adviser.',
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
    'Your Hallbridge workspace invitation is ready. Open the CRM and select Activate invitation using this email address.',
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
export function renderMessage(category, name, reference, detail = '') {
  const [subject, body] = categories[category]
  const portal = ['invitation', 'reminder'].includes(category)
    ? 'https://hallbridgecrm.web.app/?workspace=live' + (category === 'reminder' ? '#tasks' : '')
    : ''
  const lines = [
    'Hello ' + name + ',',
    body,
    detail,
    reference ? 'Reference: ' + reference : '',
    'Hallbridge Education',
  ].filter(Boolean)
  return {
    subject: subject + (reference ? ' · ' + reference : ''),
    text: [...lines, portal].filter(Boolean).join('\n\n'),
    html:
      '<!doctype html><html lang="en"><body style="background:#f6f2fb;font:16px Arial;color:#41394d;padding:24px"><table role="presentation" style="max-width:580px;background:white;margin:auto;width:100%;border-collapse:collapse"><tr><td style="padding:24px;background:#ede4fa;color:#493562;font-size:20px">Hallbridge Education</td></tr><tr><td style="padding:28px"><h1 style="font-size:24px">' +
      esc(subject) +
      '</h1>' +
      lines
        .map((l) => '<p style="line-height:1.6">' + esc(l).replaceAll('\n', '<br>') + '</p>')
        .join('') +
      (portal
        ? '<p><a href="' +
          portal +
          '" style="color:#63419a;font-weight:bold">Open Hallbridge CRM</a></p>'
        : '') +
      '</td></tr></table></body></html>',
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
export const actions = {
  submit: {
    label: 'Submit application',
    from: ['Draft'],
    to: 'Submitted',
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
  reject: {
    label: 'Reject application',
    from: ['Assessment', 'Ready for decision'],
    to: 'Rejected',
    right: 'assess',
    fields: [f('reason', 'Decision reason', 'textarea'), f('date', 'Decision date', 'date')],
  },
  offer: {
    label: 'Issue conditional offer',
    from: ['Ready for decision', 'Conditional offer'],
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
    label: 'Schedule mock PCI',
    from: ['Conditional offer', 'Mock PCI', 'Retest approved'],
    to: 'Mock PCI',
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
    from: ['Conditional offer', 'Mock PCI', 'Formal PCI', 'PCI passed', 'Payment'],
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
    from: ['Mock PCI', 'Formal PCI', 'Retest approved'],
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
    from: ['PCI passed', 'Payment'],
    to: 'Payment',
    right: 'progress',
    fields: [
      f('amount', 'Amount', 'number'),
      f('currency', 'Currency'),
      f('date', 'Payment date', 'date'),
      f('reference', 'Payment reference'),
      choice('verification', 'Verification', ['Pending', 'Verified', 'Rejected']),
      f('file', 'Payment receipt', 'file'),
    ],
  },
  cas: {
    label: 'Record CAS',
    from: ['Payment'],
    to: 'CAS issued',
    right: 'progress',
    fields: [
      f('reference', 'CAS reference'),
      f('date', 'Issue date', 'date'),
      f('file', 'CAS document', 'file'),
    ],
  },
  visaChecklist: {
    label: 'Set visa document requirements',
    right: 'progress',
    from: [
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
  from: stages.slice(5).concat(['PCI passed', 'PCI failed', 'Retest approved']),
  right: 'offer',
  fields: actions.offer.fields,
}
