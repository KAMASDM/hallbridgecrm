import { isMockDecision, pciResults, enrolmentStatuses } from './applicationWorkflow.js'
import { checks } from './postApplication.js'
// Stored document names are stable keys shared by the portal and the callable API.
const core = [
  'Passport',
  'Class 10 marksheet',
  'Class 12 marksheet',
  'Statement of purpose',
  'CV',
  'English language evidence',
  'Academic references',
]
export const awaitingAward = 'Applying for a master’s while completing a bachelor’s degree'
export const admissionsCircumstances = {
  [awaitingAward]: ['Interim undergraduate transcript'],
  'Previously held a UK visa': ['Previous UK visas'],
  'Academic documents require an English translation': ['Certified academic translations'],
  'A postgraduate qualification is being relied on': ['PG transcript', 'PG degree certificate'],
  'Work experience is being relied on': ['Work reference'],
}
export const programmeEvidence = [
  'School leaving or board certificate',
  'Portfolio',
  'Written work sample',
  'Professional registration evidence',
  'Course-required safeguarding clearance',
  'Course-required occupational health clearance',
]
export const admissionsDocuments = [
  ...core,
  'Mark sheet/Transcript',
  'UG verification supporting document',
  'UG transcript',
  'UG degree certificate',
  ...Object.values(admissionsCircumstances).flat(),
  ...programmeEvidence,
]
export const visaCircumstances = {
  'Using personal or joint bank funds and financial evidence is required': [
    'Personal or joint bank evidence',
  ],
  'Using funds held by a parent or legal guardian': [
    'Parent or guardian bank evidence',
    'Consent to use parental funds',
    'Proof of parent or guardian relationship',
  ],
  'Using eligible partner funds and evidence is required': [
    'Partner bank evidence',
    'Proof of partner relationship and immigration status',
  ],
  'Using a qualifying education loan': ['Education loan confirmation'],
  'Official sponsorship needs evidence beyond the CAS': ['Official financial sponsorship letter'],
  'Previous official sponsor consent is required': ['Previous sponsor consent letter'],
  'Applicant will be under 18 at visa application': [
    'Parental consent for study, care and travel',
    'Proof of parent or guardian relationship',
  ],
  'TB screening is required for this residence history and stay': [
    'Approved-clinic TB certificate',
  ],
  'ATAS clearance is required for this course and nationality': ['ATAS clearance certificate'],
  'Visa evidence needs a certified translation': ['Certified visa translations'],
  'Current UK immigration status evidence is required': ['Current UK immigration status evidence'],
}
export const visaDocuments = [...new Set(Object.values(visaCircumstances).flat())]
export const stageDocuments = ['UCO documents', 'CAS documents']
export const applicationDocuments = [
  'Statement of purpose',
  'Offer condition documents',
  ...stageDocuments,
]
export const postApplicationDocuments = [
  'Offer condition documents',
  'Pre-CAS financial evidence',
  ...stageDocuments,
]
export const documentTypes = [...admissionsDocuments, ...visaDocuments, ...postApplicationDocuments]
export function casRequired(level, circumstances = []) {
  return level === 'PG' && circumstances.includes(awaitingAward)
    ? ['UG transcript', 'UG degree certificate']
    : []
}
export function requiredDocs(course, circumstances = []) {
  const deferred = casRequired(course?.level, circumstances)
  return [
    ...new Set([
      ...core,
      ...(course?.level === 'PG' ? ['UG transcript', 'UG degree certificate'] : []),
      ...(course?.required || []).filter((d) => admissionsDocuments.includes(d)),
      ...circumstances
        .filter((k) => k !== awaitingAward || course?.level === 'PG')
        .flatMap((k) => admissionsCircumstances[k] || []),
    ]),
  ].filter((k) => !deferred.includes(k))
}
export const visaRequired = (choices) => [
  ...new Set(choices.flatMap((k) => visaCircumstances[k] || [])),
]
export function documentFields(fields, record, op) {
  if (['payment', 'paymentStatus'].includes(op)) {
    if (record.tuitionPence) fields = fields.filter((f) => f.key !== 'paymentStatus')
    else
      fields = [
        ...fields,
        { key: 'tuition', label: 'Tuition fee (GBP)', type: 'number', required: false },
      ]
  }
  if (record.studentIntake && op) {
    if (op !== 'upload')
      fields = fields.map((f) => (f.type === 'file' ? { ...f, required: false } : f))
    if (op === 'unconditional')
      fields = [
        ...fields,
        {
          key: 'clearance',
          label: 'Offer conditions and supporting documents',
          type: 'select',
          options: ['University conditions satisfied'],
          required: true,
        },
      ]
  }

  if (record.applicationWorkflow) {
    const results =
      op === 'pci'
        ? record.stage === 'PCI resit'
          ? [pciResults[1], pciResults[3]]
          : [pciResults[0], pciResults[2]]
        : op === 'outcome'
          ? ['Visa Issued', 'Visa Refusal']
          : op === 'enrol'
            ? enrolmentStatuses
            : null
    if (results) fields = fields.map((f) => (f.key === 'result' ? { ...f, options: results } : f))
  }
  if (isMockDecision(op)) {
    const round = Number(record.stage.slice(-1)) || 1
    fields = [
      {
        key: 'mockResult',
        label: 'Mock PCI ' + round + ' outcome',
        type: 'select',
        options: ['Passed', 'Failed'],
        required: true,
      },
      ...fields.map((field) => {
        if (field.key === 'feedback')
          return {
            ...field,
            label: 'Mock PCI ' + round + ' feedback',
            mockRound: round < 3 ? round : undefined,
          }
        if (['appointment', 'owner', 'timezone'].includes(field.key))
          return {
            ...field,
            label: 'Next interview · ' + field.label,
            hideOnFailedMock: round === 3,
          }
        return field
      }),
    ]
  }
  const legacy = [...(record.required || []), ...Object.keys(record.docs || {})].includes(
    'Other evidence',
  )
  return fields.map((f) =>
    f.key === 'checkpoint'
      ? { ...f, options: f.options.filter((k) => checks[k].includes(record.stage)) }
      : f.key === 'document' && legacy
        ? { ...f, options: [...documentTypes, 'Other evidence'] }
        : f,
  )
}
export const sources = {
  admissions: 'https://www.yorksj.ac.uk/international/how-to-apply/apply-direct/',
  cas: 'https://www.yorksj.ac.uk/international/international-offer-holders/preparing-for-cas/',
  visa: 'https://www.gov.uk/student-visa/documents-you-must-provide',
  funding:
    'https://www.gov.uk/guidance/financial-evidence-for-student-and-child-student-route-applicants',
}

export const guidance = {
  'Pre-CAS financial evidence':
    'Upload the requested 28-day bank statements or education loan letter for Compliance to review.',
  Passport: 'Current passport identity page or accepted travel document.',
  'English language evidence':
    'Provide the test result or qualification accepted for the programme. This can include an eligible school English qualification.',
  'Academic references':
    'Upload the number of references specified by the programme. Include referee details and official endorsement.',
  'Interim undergraduate transcript': 'Include completed modules and those still to be completed.',
  'Approved-clinic TB certificate':
    'Check residence history, intended stay and the UK-approved clinic list.',
  'Parental consent for study, care and travel':
    'Include consent for the visa application, UK living and care arrangements, and travel.',
}
