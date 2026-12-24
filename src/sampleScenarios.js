import { journeyStages, received, finalStages } from '../functions/lib/applicationWorkflow.js'
import { actions, categories, internal, renderMessage } from '../functions/lib/catalog.js'
import { casRequired, visaRequired } from '../functions/lib/documents.js'
import { currentJobs, financeEvidence, teamFor } from '../functions/lib/postApplication.js'
import { checklistSource } from '../functions/lib/chat.js'

const mainPath = [
  'Draft',
  'Submitted',
  'Assessment',
  'Ready for decision',
  'Accepted',
  'Conditional offer',
  'Mock PCI 1',
  'Mock PCI 2',
  'Formal PCI',
  'Deposit due',
  'Financial and TB documents',
  'CAS issued',
  'Visa submitted',
  'Visa granted',
  'Travel',
  'Enrolled',
]
const branches = {
  'Awaiting documents': 'Assessment',
  Rejected: 'Ready for decision',
  'Offer received': 'Accepted',
  'Unconditional offer': 'Accepted',
  'Mock PCI': 'Conditional offer',
  'Mock PCI 3': 'Mock PCI 2',
  'University funds confirmed': 'Deposit due',
  'PCI resit': 'Formal PCI',
  'PCI failed': 'Formal PCI',
  'Retest approved': 'PCI failed',
  'PCI passed': 'Formal PCI',
  Payment: 'PCI passed',
  'Not proceeding': 'CAS issued',
  'Visa refused': 'Visa submitted',
  'Visa withdrawn': 'Visa submitted',
  Deferred: 'Travel',
  'Did not enrol': 'Travel',
}
const newStages = journeyStages.filter((s) => !mainPath.includes(s) && !Object.hasOwn(branches, s))
export const stageOrder = [
  'Assessment',
  'Submitted',
  'Conditional offer',
  'Awaiting documents',
  ...new Set(
    [...mainPath, ...Object.keys(branches), ...newStages].filter(
      (s) => !['Assessment', 'Submitted', 'Conditional offer', 'Awaiting documents'].includes(s),
    ),
  ),
]
function pathTo(stage) {
  if (newStages.includes(stage)) return stage === received ? [received] : [received, stage]
  return branches[stage]
    ? [...pathTo(branches[stage]), stage]
    : mainPath.slice(0, mainPath.indexOf(stage) + 1)
}
const closed = [
  'Rejected',
  'PCI failed',
  'Not proceeding',
  'Visa refused',
  'Visa withdrawn',
  'Did not enrol',
  'Enrolled',
]
const file = (id, label) => ({
  path: 'fixture/' + id + '/' + label,
  name: label + ' - practice.txt',
})
export function fixtureBlob(f) {
  if (f?.path?.startsWith('fixture/'))
    return new Blob(
      [
        'Hallbridge client practice workspace\n\n' +
          f.path.slice(8).split('/').join('\n') +
          '\n\nSynthetic evidence for workflow testing.',
      ],
      { type: 'text/plain' },
    )
}
export const retainedTables = [
  'courses',
  'members',
  'roles',
  'agencies',
  'controls',
  'offerTemplates',
  'policies',
]
export function populateScenarios(s, add, shift) {
  const day = (n) => shift(n).slice(0, 10)
  for (const c of s.courses)
    Object.assign(c, {
      university: 'York St John University',
      duration: c.level === 'PG' ? '1 year' : '3 years',
      studyMode: 'Full-time',
      programmeCode: 'DEMO-' + c.id,
      internationalFee: 'GBP 12,000 (practice fee)',
    })
  for (const [i, r] of s.cases.entries()) {
    const path = pathTo(r.stage),
      end = -Math.floor(i / 6),
      at = (j) => shift(end - path.length + j + 1)
    const doc = (label, status = 'Accepted') => ({
      status,
      versions: [
        { action: 'Upload', actor: 'Rohan Mehta', at: r.updated, file: file(r.id, label) },
      ],
    })
    Object.assign(r, {
      ...(newStages.includes(r.stage) ? { applicationWorkflow: true } : {}),
      created: at(0),
      updated: at(path.length - 1),
      stageSince: at(path.length - 1),
      closed:
        closed.includes(r.stage) || finalStages.includes(r.stage) ? at(path.length - 1) : null,
      university: s.courses[i % s.courses.length].university,
      tuitionPence: 1200000,
      team: teamFor(r.stage),
      casRequired: casRequired(r.level, []),
      history: path.map((stage, j) => ({
        stage,
        at: at(j),
        actor: 'Rohan Mehta',
        action:
          stage === 'Draft'
            ? 'Application created'
            : {
                Submitted: actions.submit.label,
                Rejected: actions.reject.label,
                'Awaiting documents': actions.query.label,
                'Deposit due': actions.pci.label,
              }[stage] ||
              Object.values(actions).find((a) => a.to === stage)?.label ||
              stage,
      })),
      leadId: 'enquiry-' + r.id,
      phone: '+91900000' + String(i).padStart(4, '0'),
    })
    if (path.includes('Submitted') || (newStages.includes(r.stage) && r.stage !== received))
      r.submitted = at(1)
    if (r.stage !== 'Draft') for (const label of r.required) r.docs[label] = doc(label)
    if (r.stage === 'Awaiting documents')
      Object.assign(r.docs.Passport, {
        status: 'Replacement requested',
        reason: 'Upload a legible copy of the identity page.',
      })
    const offer = path.find((x) =>
      ['Conditional offer', 'Unconditional offer', 'Offer received'].includes(x),
    )
    if (offer) {
      r.conditionsMet = offer === 'Unconditional offer' || path.includes('CAS issued')
      r.offerType = r.conditionsMet ? 'Unconditional' : 'Conditional'
      r.conditions = offer === 'Unconditional offer' ? '' : 'Final transcript'
      r.history.find((e) => e.stage === offer).file = file(r.id, 'University offer letter')
    }
    for (const e of r.history.filter((e) =>
      ['Mock PCI 1', 'Mock PCI 2', 'Formal PCI', 'PCI resit'].includes(e.stage),
    )) {
      e.appointment = e.at.slice(0, 10) + 'T10:30'
      e.owner = 'anika@example.test'
      e.feedback = 'Practice interview on programme choice and funding.'
    }
    if (path.includes('Financial and TB documents') || (r.stage === 'Deposit due' && i % 2 === 0)) {
      const index = path.indexOf('Deposit due')
      r.history.splice(index + 1, 0, {
        action: 'Record payment',
        actor: 'Maya Shah',
        at: at(index),
        reference: 'DEMO-' + r.id,
        amount: '6000',
        currency: 'GBP',
        verification: 'Verified',
        file: file(r.id, 'Deposit receipt'),
      })
    }
    if (path.includes('Financial and TB documents')) {
      const cleared = r.stage !== 'Financial and TB documents' || i >= stageOrder.length
      r.financeStatus = cleared ? 'Requirements met' : 'Outstanding'
      for (const k of [...financeEvidence, ...r.casRequired])
        r.docs[k] = cleared ? doc(k) : { status: 'Requested', versions: [] }
      if (cleared) r.conditionsMet = true
    }
    if (path.includes('CAS issued'))
      Object.assign(
        r.history.find((e) => e.stage === 'CAS issued'),
        { reference: 'DEMO-CAS-' + i, file: file(r.id, 'CAS letter') },
      )
    if (path.includes('Visa submitted')) {
      r.visaRequired = visaRequired([])
      for (const k of r.visaRequired) r.docs[k] = doc(k)
      Object.assign(
        r.history.find((e) => e.stage === 'Visa submitted'),
        { reference: 'DEMO-GWF-' + i },
      )
    }
    const owner =
      r.org === internal
        ? 'anika@example.test'
        : r.org === 'north'
          ? 'dev@example.test'
          : r.org === 'meridian'
            ? 'lee@example.test'
            : ''
    add('leads', r.leadId, {
      org: r.org,
      name: r.name,
      email: r.email,
      phone: r.phone,
      status: 'Applied',
      studentId: r.studentId,
      caseId: r.id,
      caseIds: [r.id],
      registeredAt: r.created,
      owner,
      interest: r.course,
      country: 'India',
      intake: r.intake,
      campus: r.campus,
      source: 'Practice open day',
      created: shift(end - path.length - 3),
      history: [{ action: 'Student registered', at: at(0), actor: 'Maya Shah' }],
    })
    const jobs = currentJobs(r)
    r.next = jobs[0]?.[0] || (r.closed ? 'Journey complete' : 'Review application')
    for (const [name, team, , days, operation] of jobs)
      add('tasks', r.id + '_job_' + name, {
        caseId: r.id,
        name,
        team,
        workflowJob: name,
        status: 'To do',
        operation: operation || '',
        due: day(end + days),
        owner: team === 'Sales' ? 'anika@example.test' : '',
      })
  }
  // One student has two programme decisions, one passport and two distinct statements.
  const first = s.cases[0]
  const sibling = s.cases.find(
    (c, i) =>
      i > 5 &&
      c.org === first.org &&
      c.courseId !== first.courseId &&
      c.docs.Passport?.status === 'Accepted',
  )
  if (sibling) {
    s.leads = s.leads.filter((l) => l.id !== sibling.leadId)
    const lead = s.leads.find((l) => l.id === first.leadId)
    lead.caseIds = [first.id, sibling.id]
    Object.assign(sibling, {
      studentId: first.studentId,
      name: first.name,
      email: first.email,
      phone: first.phone,
      leadId: lead.id,
    })
    for (const label of sibling.required)
      if (label !== 'Statement of purpose' && first.docs[label]?.versions.length)
        sibling.docs[label] = structuredClone(first.docs[label])
  }
  // Additional intakes keep existing programme identifiers stable for old practice records.
  for (const c of s.courses.slice(0, 3))
    add('courses', c.id + '-jan', { ...c, id: c.id + '-jan', intake: 'January 2028' })
  for (const [i, status] of [
    'Contacted',
    'Counselling in progress',
    'Ready to apply',
    'Closed',
  ].entries())
    add('leads', 'practice-lead-' + i, {
      name: ['Asha Roy', 'Janvi Rao', 'Tanvi Saha', 'Shaan Das'][i],
      email: 'practice-lead-' + i + '@example.test',
      org: internal,
      status,
      owner: 'anika@example.test',
      source: 'Campus visit',
      next: 'Confirm study plans',
      phone: '+91900000110' + i,
      interest: 'Data Science',
      due: day(1),
      history: [],
      ...(status === 'Closed' ? { closed: shift(-1) } : {}),
    })
  const r = s.cases.find((c) => c.org === 'meridian' && c.docs.Passport?.versions.length)
  const common = { org: r.org, sender: 'Practice adviser', created: shift(-1), updated: shift(-1) }
  add('chat', 'practice-chat', {
    ...common,
    text: 'Please check the application conversation for the latest passport.',
  })
  add('applicationChat', 'practice-share', {
    ...common,
    caseId: r.id,
    text: 'Passport for review',
    source: checklistSource('Passport', 0, r.docs.Passport.versions[0].file.path),
    tags: ['passport'],
  })
  add('chatBoards', 'case_' + r.id, { org: r.org, pins: ['practice-share'], revision: 'practice' })
  add('notes', 'practice-note', {
    reference: r.id,
    stage: r.stage,
    name: 'Check the transcript before the next handover.',
    actor: 'Rohan Mehta',
  })
  add('notes', 'practice-reply', {
    reference: r.id,
    stage: r.stage,
    parentId: 'practice-note',
    threadId: 'practice-note',
    name: 'I have contacted the student.',
    actor: 'Anika Rao',
  })
  add('audit', 'practice-audit', {
    reference: r.id,
    name: 'Student registered',
    actor: 'Maya Shah',
    email: 'maya@example.test',
  })
  for (const [i, category] of Object.keys(categories).entries())
    add('messages', 'practice-' + category, {
      org: r.org,
      name: r.name,
      destination: i % 2 ? r.phone : r.email,
      category,
      direction: 'Outgoing',
      actor: 'Maya Shah',
      channel: i % 2 ? 'WhatsApp' : 'Email',
      reference: r.id,
      ...renderMessage(category, r.name, r.id, 'Practice communication'),
      status: i % 2 ? 'Queued' : 'Sent',
    })
  for (const [key, linked] of [
    ['received', true],
    ['unmatched', false],
  ]) {
    add('messages', 'practice-incoming-' + key, {
      direction: 'Incoming',
      channel: 'Email',
      status: linked ? 'Received' : 'Unmatched',
      org: linked ? r.org : internal,
      destination: linked ? r.email : 'unmatched@example.test',
      subject: 'Request to discuss enrolment',
      text: 'Can we arrange a practice appointment?',
      receivedBy: 'maya@example.test',
      reference: linked ? r.id : '',
      actor: 'Maya Shah',
    })
  }
  for (const [key, hold] of [
    ['eligible', false],
    ['held', true],
  ]) {
    add('leads', 'archived-practice-' + key, {
      name: 'Archived practice enquiry (' + key + ')',
      status: 'Closed',
      created: shift(-1120),
      updated: shift(-1100),
      closed: shift(-1100),
      hold,
      holdReason: hold ? 'Practice follow-up review' : '',
      owner: 'anika@example.test',
      history: [],
    })
  }
  for (const status of ['Draft', 'Failed']) {
    add('messages', 'practice-outbox-' + status, {
      name: r.name,
      org: r.org,
      category: 'followup',
      channel: 'Email',
      direction: 'Outgoing',
      status,
      destination: r.email,
      reference: r.id,
      actor: 'Anika Rao',
      ...renderMessage('followup', r.name, r.id, 'Arrange a practice appointment'),
      ...(status === 'Failed' ? { error: 'Simulated delivery failure for retry practice' } : {}),
    })
  }
  add('policies', 'retention', {
    name: 'Closure-based retention',
    years: 2,
    reason: 'Practice retention review',
    approvedBy: 'Maya Shah',
  })
  add('controls', 'reject', {
    name: actions.reject.label,
    operation: 'reject',
    secondReview: 'Required',
    evidence: 'Optional',
  })
  const target = s.cases.find((c) => c.stage === 'Ready for decision')
  add('approvals', 'practice-approval', {
    name: actions.reject.label,
    reference: target.id,
    version: target.updated,
    requester: 'rohan@example.test',
    operation: 'reject',
    payload: { reason: 'Entry requirements not met', date: day(-1) },
    status: 'Pending',
  })
  add('flags', 'practice-duplicate', {
    reference: s.cases[0].id,
    name: 'Potential duplicate student',
    related: [s.cases[5].id],
    status: 'Open',
  })
  s.cases[5].phone = s.cases[0].phone
  s.leads.find((l) => l.id === s.cases[5].leadId).phone = s.cases[5].phone
  add('disposals', 'practice-disposal', {
    name: 'Anonymisation approved',
    reference: 'DEMO-ARCHIVED',
    reason: 'Practice record reached its retention date',
    actor: 'Maya Shah',
  })
  add('offerTemplates', 'practice-offer', {
    name: 'Practice conditional offer',
    signatory: 'Maya Shah',
    position: 'Admissions director',
    body: 'Please submit your final transcript to complete the offer conditions.',
    status: 'Active',
  })
  add('roles', 'practice-role', {
    org: 'north',
    name: 'Document adviser',
    grants: ['admissions', 'upload'],
    status: 'Active',
  })
  add('schedules', 'practice-schedule', {
    name: 'Weekly applications',
    report: 'Recruitment funnel',
    group: 'intake',
    recipient: 'Internal',
    email: 'maya@example.test',
    cadence: 'Weekly',
    nextRun: day(7),
    status: 'Active',
  })
  add('agencies', 'practice-review', {
    name: 'Willow Study Advisers',
    contact: 'Practice partner',
    email: 'willow@example.test',
    status: 'In review',
    city: 'Pune',
    state: 'Maharashtra',
  })
  add('agencies', 'practice-blocked', {
    name: 'Elm Practice Agency',
    contact: 'Practice partner',
    email: 'elm@example.test',
    status: 'Blocked',
    reason: 'Partnership review',
    city: 'Pune',
    state: 'Maharashtra',
  })
  s.employees.forEach((emp, i) => {
    const ref = {
      employee: emp.id,
      employeeName: emp.name,
      employeeEmail: emp.email,
      manager: i ? 'maya@example.test' : '',
    }
    emp.manager = ref.manager
    const month = day(0).slice(0, 7)
    add('attendance', emp.id + '_' + day(-1), {
      ...ref,
      date: day(-1),
      status: ['Present', 'Remote', 'Half day'][i],
    })
    add('payroll', emp.id + '_' + month, {
      ...ref,
      month,
      paidDays: 30,
      periodDays: 30,
      basic: 45000,
      hra: 18000,
      special: 4000,
      pf: 1800,
      tax: 200,
      tds: 0,
      gross: 67000,
      net: 65000,
      bonusIds: [],
      status: ['Draft', 'Approved', 'Paid'][i],
    })
    add('appraisals', 'practice-review-' + i, {
      ...ref,
      cycle: 'Annual practice review',
      goals: 'Complete student handovers on time.',
      status: ['Self review', 'Manager review', 'HR review'][i],
      history: ['Manager review', 'HR review'].slice(0, i).map((action, j) => ({
        action,
        actor: j ? 'Maya Shah' : emp.name,
        at: shift(j - 3),
        notes: 'Completed the practice handover goals.',
        delivery: 4,
        quality: 4,
        collaboration: 5,
        score: 4.2,
      })),
    })
  })
  const emp = s.employees[1],
    ref = {
      employee: emp.id,
      employeeName: emp.name,
      employeeEmail: emp.email,
      manager: emp.manager,
    }
  add('employeeDocs', 'practice-hr-file', {
    ...ref,
    name: 'Training agreement',
    visibility: 'Employee and HR',
    file: file(emp.id, 'Training agreement'),
    status: 'Recorded',
  })
  add('bonuses', 'practice-bonus', {
    ...ref,
    month: day(35).slice(0, 7),
    amount: 2000,
    reason: 'Student support',
    status: 'Proposed',
  })
  add('warnings', 'practice-warning', {
    ...ref,
    level: 'Verbal',
    reason: 'Review handover timeliness',
    expiry: day(30),
    status: 'Active',
  })
  emp.status = 'Onboarding'
  add('lifecycle', 'practice-onboarding', {
    ...ref,
    kind: 'Onboarding',
    date: day(0),
    items: 'Review handbook',
    checklist: [{ label: 'Review handbook', done: false }],
    status: 'Open',
  })
}
