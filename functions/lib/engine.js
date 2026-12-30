import {
  isMockDecision,
  journeyStages,
  received,
  legacyStageMap,
  pciResults,
  finalStages,
  workflowDestination,
} from './applicationWorkflow.js'
import {
  uidField,
  universityIds,
  uidCourseIds,
  studentFields,
  mandatoryDocuments,
  passportKey,
  currentUniversityId,
  programme,
} from './student.js'
import { isPartnerNotice } from './noticeActivity.js'
import { overrideFields } from './overrides.js'
import {
  catalogueTuition,
  paidPence,
  isPaymentReceipt,
  paidBand,
  studentDepositMet,
  financeEvidence,
  financeEvidenceMet,
  offerStages,
  availableDecision,
  teamFor,
  currentJobs,
  checks,
} from './postApplication.js'
import { appliedEnquiry } from './enquiries.js'
import { chatContext, checklistSource } from './chat.js'
import { courseChange, courseIndex, courseKey, importCourseId } from './courseImport.js'
import { reviewBands } from './admissions.js'
import {
  stageDocuments,
  applicationDocuments,
  documentFields,
  visaRequired,
  casRequired,
} from './documents.js'
import { reviewFields, finalReviewFields, hrCan, hrAccess } from './people.js'
import {
  autoTasks,
  planned,
  effectivePay,
  salaryFields,
  settlementFields,
  retentionDate,
  isStalled,
} from './operations.js'
import {
  actions,
  agencyRights,
  baseRoles,
  categories,
  internal,
  renderMessage,
  requiredDocs,
  rights,
} from './catalog.js'
import { forms, hrTypes } from './forms.js'
export const types = [
  ...Object.keys(forms),
  'staffNotices',
  'messages',
  'chat',
  'applicationChat',
  'chatBoards',
  'audit',
  'notes',
  'flags',
  'policies',
  'disposals',
  'approvals',
]
const fail = (m) => {
  throw Error(m)
}
export const must = (ok, m = 'Permission denied') => {
  if (!ok) fail(m)
}
export const norm = (s) =>
  String(s || '')
    .trim()
    .toLowerCase()
export const has = (a, p) => a.grants.includes(p)
const scope = (a, r) => a.org === internal || a.org === r.org
const need = (a, p) => must(has(a, p))
export const readRights = {
  schedules: 'scheduleReports',
  cases: 'admissions',
  leads: 'leads',
  tasks: 'tasks',
  agencies: 'agencies',
  roles: 'access',
  members: 'access',
  messages: 'messages',
  courses: 'admissions',
  notes: 'assess',
  controls: 'catalogue',
  offerTemplates: 'offer',
  approvals: 'approve',
  audit: 'audit',
  flags: 'assess',
  policies: 'retention',
  disposals: 'retention',
}
const createRights = {
  ...readRights,
  cases: 'intake',
  courses: 'catalogue',
  offerTemplates: 'catalogue',
}
export const chatAdmin = (a) => a.org === internal && a.roleId === 'administrator'
export const chatRoomAccess = (a, org) =>
  typeof org === 'string' &&
  !!org &&
  org !== internal &&
  !org.includes('/') &&
  (a.org === org || chatAdmin(a))
export function readable(a, t) {
  if (t === 'staffNotices') return a.org === internal
  if (['chat', 'applicationChat', 'chatBoards'].includes(t)) return false // Loaded one room at a time through chatPage.
  if (t === 'agencies' && a.org !== internal) return true
  if (t === 'offerTemplates') return has(a, 'catalogue') || has(a, 'offer')
  if (t === 'controls')
    return a.org === internal && ['catalogue', 'assess', 'progress', 'offer'].some((p) => has(a, p))
  if (t === 'notes') return a.org === internal && (has(a, 'admissions') || has(a, 'assess'))
  if (t === 'leads' && has(a, 'intake')) return true
  if (t === 'courses') return ['intake', 'admissions', 'catalogue'].some((p) => has(a, p))
  if (t === 'members' && has(a, 'tasks')) return true
  if (hrTypes.includes(t))
    return (
      a.org === internal && (hrCan(a, t) || (t === 'employees' && hrAccess(a)) || has(a, 'self'))
    )
  return has(a, readRights[t])
}
export function visible(a, t, r) {
  if (t === 'staffNotices') return a.org === internal && (chatAdmin(a) || r.recipient === a.email)
  if (t === 'applicationChat' || t === 'chatBoards') return false
  if (t === 'chat') return chatRoomAccess(a, r.org)
  if (t === 'agencies' && a.org !== internal) return r.id === a.org
  if (!scope(a, r) && t !== 'courses') return false
  if (t === 'leads' && !has(a, 'leads')) return has(a, 'intake') && appliedEnquiry(r)
  if (t === 'notes') return readable(a, t)
  if (t === 'controls' || t === 'offerTemplates') return readable(a, t)
  if (t === 'messages' && r.category === 'report')
    return a.org === internal && has(a, 'scheduleReports')
  if (t === 'messages' && a.org !== internal)
    return (
      has(a, 'messages') &&
      (r.shared === true ||
        r.actorOrg === a.org ||
        (r.category === 'invitation' && r.destination === a.email))
    )
  if (t === 'courses') return has(a, 'admissions') || has(a, 'catalogue') || has(a, 'intake')
  if (hrTypes.includes(t))
    return (
      a.org === internal &&
      (hrCan(a, t) ||
        (t === 'employees' && hrAccess(a)) ||
        (has(a, 'self') &&
          (t === 'employees'
            ? r.email === a.email || r.manager === a.email
            : r.employeeEmail === a.email ||
              (r.manager === a.email &&
                ['attendance', 'appraisals', 'warnings', 'bonuses', 'lifecycle'].includes(t))) &&
          !(
            t === 'bonuses' &&
            r.employeeEmail === a.email &&
            ['Proposed', 'Declined'].includes(r.status)
          ) &&
          !(t === 'employeeDocs' && r.visibility === 'HR only') &&
          !(t === 'payroll' && r.status === 'Draft')))
    )
  if (t === 'agencies' && a.org !== internal) return r.id === a.org
  if (t === 'members' && a.org === r.org && has(a, 'tasks')) return true
  return has(a, readRights[t])
}
export function validate(fields, input) {
  const data = {}
  for (const f of fields) {
    if (f.hideOnFailedMock && input.mockResult === 'Failed') continue
    const v = input[f.key]
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) {
      must(!f.required, 'Enter ' + f.label.toLowerCase())
      continue
    }
    if (f.type === 'file') {
      must(
        typeof v === 'object' && typeof v.path === 'string' && typeof v.name === 'string',
        'Upload a file',
      )
      data[f.key] = { path: v.path, name: v.name.slice(0, 250) }
      continue
    }
    if (f.type === 'permissions' || f.type === 'multi') {
      must(
        Array.isArray(v) &&
          v.every((x) => typeof x === 'string' && (!f.options || f.options.includes(x))),
        'Invalid selection',
      )
      data[f.key] = [...new Set(v)]
      continue
    }
    must(typeof v === 'string' || typeof v === 'number', 'Invalid ' + f.label)
    const s = String(v).trim()
    must(s.length <= 8000 && (!f.required || s.length), 'Invalid ' + f.label)
    if (f.type === 'email')
      must(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s), 'Enter a valid email address')
    if (f.type === 'url')
      must(/^https:\/\/[^\s/]+\/.+$/i.test(s), 'Enter an HTTPS university course URL')
    if (f.type === 'tel') must(/^\+[\d ()-]{7,20}$/.test(s), 'Include the phone country code')
    if (f.type === 'number') must(Number.isFinite(+s) && +s >= 0, 'Enter a positive amount or zero')
    if (f.type === 'date')
      must(
        /^\d{4}-\d\d-\d\d$/.test(s) &&
          Number.isFinite(Date.parse(s)) &&
          new Date(s).toISOString().slice(0, 10) === s,
        'Invalid date',
      )
    if (f.type === 'select') must(f.options.includes(s), 'Invalid ' + f.label)
    data[f.key] = f.type === 'email' ? norm(s) : s
  }
  return data
}
export async function identity(repo, email, ownerEmail = 'hallbridgedevelopment@gmail.com') {
  const a = await repo.get('members', norm(email))
  must(a && a.status === 'Active', 'Your account needs an active workspace invitation.')
  let ceiling = agencyRights
  if (a.org !== internal) {
    const g = await repo.get('agencies', a.org)
    must(g?.status === 'Active', 'Agency access is suspended.')
    ceiling = g.allowedRights || agencyRights
  }
  const role =
    (await repo.get('roles', a.roleId)) ||
    (await repo.get('roles', 'builtin_' + a.org + '_' + a.roleId))
  const builtin = baseRoles.find((x) => x[0] === a.roleId)
  must(role ? role.org === a.org : builtin, 'Invalid role assignment')
  const grants = role?.grants || builtin[2]
  const effective =
    a.org === internal
      ? grants
      : grants.filter((p) => agencyRights.includes(p) && ceiling.includes(p))
  return {
    ...a,
    // Compare underlying role permissions when delegating inside the same capped agency.
    // Both people are subject to the same ceiling, even if it changes later.
    ...(a.org !== internal && effective.includes('access')
      ? { delegableGrants: grants.filter((p) => agencyRights.includes(p)) }
      : {}),
    superAdmin: a.org === internal && norm(email) === ownerEmail && a.roleId === 'administrator',
    grants: effective,
  }
}
export async function previewIdentity(db, admin, email) {
  must(chatAdmin(admin), 'Administrator access required')
  const agent = await identity(db, email)
  must(agent.org !== internal, 'Select an agency member')
  return agent
}
export function agentViewAudit(admin, agent, name, reference, now, id) {
  return {
    id,
    org: agent.org,
    actor: admin.name,
    email: admin.email,
    preview: agent.email,
    agentName: agent.name,
    name: 'Agent view · ' + name,
    reference,
    created: now,
    updated: now,
  }
}
export async function workspaceCommand(db, admin, preview, c, now, id) {
  must(c.type !== 'leads', 'Enquiries have moved to Applications')
  if (c.type === 'cases' && c.op === 'create')
    must(!c.data?.leadId && !c.data?.courseIds, 'Create one application from Student details')
  if (!preview) return command(db, admin, c, now, id)
  const agent = await previewIdentity(db, admin, preview)
  const result = await command(db, { ...agent, actingAdmin: admin }, c, now, id)
  const action = [
    c.type,
    actions[c.op]?.label || c.op,
    c.data?.status,
    c.op === 'caseAction' ? c.data?.action : '',
  ]
    .filter(Boolean)
    .join(' · ')
  db.put(
    'audit',
    agentViewAudit(
      admin,
      agent,
      action,
      c.id || (typeof result === 'string' ? result : c.type),
      now,
      id(),
    ),
  )
  return result
}
const legacyMockTaskNames = {
  'Mock PCI': ['Book second Delhi mock', 'Mock PCI 1 feedback and booking'],
  'Mock PCI 1': [
    'Book second Delhi mock',
    'Record Mock PCI 1 feedback',
    'Mock PCI 1 feedback and booking',
  ],
  'Mock PCI 2': [
    'Book online pre-CAS interview',
    'Record mock feedback and book Formal PCI',
    'Mock PCI 2 feedback and booking',
  ],
  'Mock PCI 3': ['Book online pre-CAS interview', 'Record mock feedback and book Formal PCI'],
}
export async function command(db, a, c, now, id, approved = false) {
  const date = now.slice(0, 10),
    input = c.data || {},
    org = a.org,
    actor = (a.actingAdmin || a).name
  must(typeof c.type === 'string' && types.includes(c.type), 'Unknown record')
  const type = c.type
  const make = (t, p, key = id()) => {
    const row = { ...p, id: key, org: p.org || org, createdBy: a.email, created: now, updated: now }
    db.put(t, row)
    return row
  }
  const update = (t, r, p) => {
    const row = { ...r, ...p, updated: now }
    db.put(t, row)
    return row
  }
  const audit = (event, ref) =>
    make('audit', { name: event, reference: ref, actor, email: (a.actingAdmin || a).email })
  const event = (action, data) => ({
    action,
    at: now,
    actor,
    actorEmail: (a.actingAdmin || a).email,
    ...data,
  })
  function uidEvent(record, value, course) {
    const uid = validate([uidField], { universityStudentId: value }).universityStudentId
    const entries = universityIds(record)
    must(
      !entries.some((e) => e.uid.trim().toLowerCase() === uid.toLowerCase()),
      'This UID is already recorded on this application',
    )
    return event('University UID added', {
      uid,
      courseId: course.courseId || '',
      course: [course.course, course.university, course.campus, course.intake]
        .filter(Boolean)
        .join(' · '),
      ...(entries.length === 1 && !entries[0].at ? { previousUid: entries[0].uid } : {}),
    })
  }
  if (type === 'applicationChat' || type === 'chatBoards') fail('Use the agency chat workflow')
  if (type === 'chat') {
    must(org !== internal && input.org === org, 'Select your agency chat')
    const ctx = await chatContext(db, a, org, input.caseId)
    if (c.op === 'organize') {
      const m = await db.get(ctx.type, c.id)
      must(
        m &&
          m.org === org &&
          (m.caseId || '') === (input.caseId || '') &&
          (m.file || ctx.files.has(m.source)),
        'Document unavailable',
      )
      const board = (await db.get('chatBoards', ctx.key)) || { id: ctx.key, org, pins: [] }
      let pins = board.pins
      if (typeof input.pin === 'boolean') {
        pins = pins.filter((key) => key !== m.id)
        if (input.pin) pins.push(m.id)
        must(pins.length <= 40, 'A conversation can pin up to 40 documents')
      }
      if (input.tags !== undefined) {
        must(
          Array.isArray(input.tags) &&
            input.tags.length <= 8 &&
            input.tags.every((t) => typeof t === 'string' && t.trim() && t.length <= 32),
          'Use up to eight tags of 32 characters each',
        )
        update(ctx.type, m, { tags: [...new Set(input.tags.map((t) => t.trim()))] })
      }
      db.put('chatBoards', { ...board, pins, revision: id() })
      return m.id
    }
    const text = typeof input.text === 'string' ? input.text.trim() : ''
    must(text.length <= 4000, 'Use up to 4,000 characters')
    let payload = { text }
    if (c.op === 'caseAction') {
      must(ctx.app && ['upload', 'submit', 'editDraft'].includes(input.action), 'Form unavailable')
      const result = await command(
        db,
        a,
        {
          type: 'cases',
          op:
            ctx.app.studentIntake && input.action === 'editDraft' ? 'studentDetails' : input.action,
          id: ctx.app.id,
          version: input.version,
          data: input.values || {},
        },
        now,
        id,
      )
      const description =
        result !== ctx.app.id
          ? 'Requested independent approval'
          : input.action === 'editDraft'
            ? 'Updated application details'
            : actions[input.action].label
      payload = {
        text: description,
        ...(input.action === 'upload' && result === ctx.app.id
          ? {
              source: checklistSource(
                input.values.document,
                ctx.app.docs?.[input.values.document]?.versions?.length || 0,
                input.values.file.path,
              ),
            }
          : {}),
      }
    } else {
      must(
        c.op === 'send' && (text || input.file || input.source || input.form),
        'Enter a message or select a document',
      )
      if (ctx.app) {
        must(
          !input.file && (!input.source || ctx.files.has(input.source)),
          'Select a document from this application',
        )
        if (input.source) payload.source = input.source
        if (input.form) {
          must(
            ['upload', 'submit', 'editDraft'].includes(input.form) &&
              has(a, input.form === 'upload' ? 'upload' : 'intake') &&
              (input.form === 'upload' || ['Draft', received].includes(ctx.app.stage)),
            'Form unavailable',
          )
          payload.form = input.form
        }
      } else {
        must(!input.source && !input.form)
        Object.assign(
          payload,
          validate([{ key: 'file', type: 'file', label: 'Attachment', required: false }], input),
        )
      }
    }
    return make(
      ctx.type,
      { ...payload, sender: actor, ...(ctx.app ? { caseId: ctx.app.id } : {}) },
      now + '_' + id(),
    ).id
  }
  const read = async (t, key) => {
    must(typeof key === 'string' && key.length <= 320 && !key.includes('/'), 'Invalid reference')
    const r = await db.get(t, key)
    must(r && (scope(a, r) || (t === 'agencies' && r.id === a.org)), 'Record unavailable')
    return r
  }
  const checkCourse = async (d, exclude) => {
    const existing = await db.find('courses', 'org', internal)
    must(
      !existing.some(
        (x) => x.id !== exclude && x.status === 'Active' && courseKey(x) === courseKey(d),
      ),
      'This programme combination is already active',
    )
  }
  const availableCourseId = async (d) => {
    const base = await importCourseId(d)
    let key = base,
      suffix = 0
    while (await db.get('courses', key)) key = base + '_' + ++suffix
    return key
  }
  const siblings = async (studentId, agency) =>
    (await db.find('cases', 'studentId', studentId)).filter(
      (row) => row.org === agency && !row.disposed,
    )
  const shareVersions = (docs, label, versions) => {
    if (applicationDocuments.includes(label)) return
    const previous = docs[label]?.versions || []
    const paths = new Set(previous.map((v) => v.file.path))
    const added = versions.filter((v) => !paths.has(v.file.path))
    if (added.length)
      docs[label] = { status: 'Uploaded', reason: '', versions: [...previous, ...added] }
  }
  async function reservePassport(number, reference) {
    const key = passportKey(number)
    must(/^[A-Z0-9]{1,64}$/.test(key), 'Enter a valid passport number')
    const previous = await db.get('passportClaims', key)
    const matches = await db.find('cases', 'passportKey', key)
    must(
      (!previous || previous.reference === reference) &&
        !matches.some((r) => !r.disposed && r.id !== reference),
      'An application already exists for this passport. Contact Hallbridge to update the existing application.',
    )
    db.put('passportClaims', { id: key, reference })
    return key
  }
  async function selectedCourse(key) {
    const course = await db.get('courses', key)
    must(course?.status === 'Active', 'Select an active course and intake')
    return programme(course)
  }
  const newCase = async (d, source, agency, lead) => {
    const course = await db.get('courses', d.courseId)
    must(course?.status === 'Active', 'Select an available programme')
    let studentId = d.studentId
    if (studentId) {
      const previous = await db.find('cases', 'studentId', studentId)
      must(
        previous.some(
          (r) =>
            !r.disposed &&
            (r.org === agency || (lead && r.leadId === lead.id)) &&
            norm(r.email) === d.email,
        ),
        'Student ID and email must match a previous application',
      )
    } else {
      const previous = await db.find('cases', 'email', d.email)
      studentId =
        previous.find((r) => r.org === agency && norm(r.name) === norm(d.name))?.studentId ||
        'ST-' + id().replaceAll('-', '').toUpperCase()
    }
    const docs = {}
    for (const sibling of await siblings(studentId, agency))
      for (const [label, evidence] of Object.entries(sibling.docs || {}))
        shareVersions(docs, label, evidence.versions || [])
    let ref
    do {
      ref = 'HB-' + id().replaceAll('-', '').slice(0, 12).toUpperCase()
    } while (await db.get('cases', ref))
    const matches = [
      ...new Map(
        [
          ...(await db.find('cases', 'email', d.email)),
          ...(await db.find('cases', 'phone', d.phone)),
        ].map((r) => [r.id, r]),
      ).values(),
    ]
    if (matches.some((r) => r.studentId !== studentId))
      make('flags', {
        name: 'Potential duplicate student',
        org: internal,
        reference: ref,
        related: matches.map((r) => r.id),
        status: 'Open',
      })
    return make(
      'cases',
      {
        ...d,
        studentId,
        org: agency,
        agentEmail: org === agency && agency !== internal ? a.email : '',
        route: source,
        leadId: lead?.id || '',
        source: lead?.source || source,
        owner: lead?.owner || '',
        counsellor: lead?.owner || '',
        university: course.university || '',
        tuitionPence: catalogueTuition(course.internationalFee),
        course: course.name,
        campus: course.campus,
        level: course.level,
        intake: course.intake,
        required: requiredDocs(course, d.admissionsCircumstances),
        casRequired: casRequired(course.level, d.admissionsCircumstances),
        admissionsCircumstances: d.admissionsCircumstances || [],
        stage: received,
        next: 'Complete application',
        docs,
        closed: null,
        stageSince: now,
        history: [...(lead?.history || []), event('Application created', { stage: received })],
      },
      ref,
    )
  }
  const calculateSlip = async (d, emp) => {
    must(+d.periodDays > 0 && +d.paidDays <= +d.periodDays, 'Check payable days')
    const bonus = (await db.find('bonuses', 'employee', emp.id)).filter(
      (b) => b.month === d.month && b.status === 'Approved',
    )
    const pay = effectivePay(emp, d.month)
    d.basic = pay.basic
    d.hra = pay.hra
    d.special = pay.special
    const gross =
      Math.round(((+pay.basic + +pay.hra + +pay.special) * d.paidDays) / d.periodDays) +
      bonus.reduce((v, b) => v + +b.amount, 0)
    d.gross = gross
    d.net = gross - d.pf - d.tax - d.tds
    must(d.net >= 0, 'Deductions exceed gross pay')
    d.bonusIds = bonus.map((b) => b.id)
  }
  let result
  if (type === 'staffNotices') {
    must(org === internal)
    if (c.op === 'publish') {
      must(chatAdmin(a))
      const { title, text } = validate(
        [
          { key: 'title', label: 'headline', required: true },
          { key: 'text', label: 'message', required: true },
        ],
        input,
      )
      must(Array.isArray(input.recipients), 'Select staff recipients')
      const recipients = [...new Set(input.recipients)]
      must(recipients.length > 0, 'Select at least one recipient')
      for (const email of recipients) {
        const member = await read('members', email)
        must(member.org === internal && member.status === 'Active', 'Recipient is no longer active')
        result = make(type, {
          name: title,
          text,
          recipient: email,
          sender: actor,
          delivered: now,
          readAt: null,
        })
      }
    } else {
      const notice = await read(type, c.id)
      must(c.op === 'read' && notice.recipient === a.email)
      result = update(type, notice, { readAt: notice.readAt || now })
    }
  } else if (['cases', 'tasks'].includes(type) && c.op === 'bulkAssign') {
    must(org === internal && has(a, 'assign') && readable(a, type))
    must(
      Array.isArray(input.records) && input.records.length && input.records.length <= 50,
      'Select up to 50 records',
    )
    for (const { id: key, version } of input.records) {
      const row = await read(type, key)
      must(version && row.updated === version, 'A selected record changed. Refresh and try again.')
      await command(
        db,
        a,
        {
          type,
          id: key,
          version,
          op: type === 'cases' ? 'assign' : 'schedule',
          data: input.assignment,
        },
        now,
        id,
      )
    }
    result = { id: type }
  } else if (type === 'courses' && c.op === 'bulkImport') {
    must(org === internal && has(a, 'catalogue'), 'Catalogue permission required')
    must(
      Array.isArray(input.rows) && input.rows.length > 0 && input.rows.length <= 25,
      'Import up to 25 rows per batch',
    )
    const index = courseIndex(await db.find('courses', 'org', internal))
    const seen = new Set(),
      outcomes = []
    for (const item of input.rows) {
      const d = validate(forms.courses, item.values)
      must(d.university, 'Enter awarding university')
      const key = courseKey(d)
      if (seen.has(key)) {
        outcomes.push({ status: 'Skipped', reason: 'Duplicate row in batch.' })
        continue
      }
      seen.add(key)
      const change = courseChange(d, index)
      if (change.status === 'Skipped') {
        outcomes.push(change)
        continue
      }
      if (
        (change.id || '') !== (item.id || '') ||
        (change.version || '') !== (item.version || '')
      ) {
        outcomes.push({
          status: 'Skipped',
          reason: 'Catalogue changed after preview. Re-upload to review.',
        })
        continue
      }
      let saved
      if (change.status === 'Create') {
        saved = make(type, { ...d, status: 'Active' }, await availableCourseId(d))
      } else saved = update(type, index.get(key)[0], change.changes)
      audit('Course import · ' + change.status, saved.id)
      outcomes.push({ status: change.status === 'Create' ? 'Created' : 'Updated' })
    }
    return outcomes
  } else if (type === 'cases' && c.op === 'create' && !input.leadId) {
    need(a, 'intake')
    must(!input.courseIds, 'Select one course per application')
    const d = validate(studentFields, input)
    const ref = 'HB-' + id().replaceAll('-', '').toUpperCase()
    const key = await reservePassport(d.passportNumber, ref)
    const course = input.courseId ? await selectedCourse(input.courseId) : programme(null)
    const firstUid = input.universityStudentId?.trim()
      ? uidEvent({}, input.universityStudentId, course)
      : null
    result = make(
      type,
      {
        ...d,
        ...course,
        studentIntake: true,
        passportKey: key,
        studentId: 'ST-' + id().replaceAll('-', '').toUpperCase(),
        agentEmail: org === internal ? '' : a.email,
        route: org === internal ? 'Direct' : 'Agency',
        owner: org === internal ? d.adviser || '' : '',
        stage: received,
        stageSince: now,
        next: 'Complete application',
        required: mandatoryDocuments,
        casRequired: [],
        docs: {},
        closed: null,
        ...(firstUid ? { universityStudentId: firstUid.uid } : {}),
        history: [
          event('Application created', { stage: received }),
          ...(firstUid ? [firstUid] : []),
        ],
      },
      ref,
    )
  } else if (c.op === 'create') {
    if (hrTypes.includes(type)) {
      must(a.org === internal)
      if (!['attendance', 'appraisals', 'bonuses', 'warnings'].includes(type)) must(hrCan(a, type))
    } else need(a, createRights[type])
    must(forms[type], 'Unsupported record')
    if (type === 'cases') {
      must(typeof input.leadId === 'string' && input.leadId, 'Select an Applied enquiry')
      return command(db, a, { type: 'leads', op: 'apply', id: input.leadId, data: input }, now, id)
    }
    const d = validate(forms[type], input)
    if (type === 'roles') {
      const targetOrg = org === internal && input.org ? input.org : org
      const targetAgency = targetOrg === internal ? null : await db.get('agencies', targetOrg)
      if (targetOrg !== internal) must(targetAgency?.status === 'Active', 'Select an active agency')
      if (input.alsoInternal === 'Yes')
        must(
          org === internal && targetOrg !== internal,
          'Choose a partner agency to create both roles',
        )
      must(
        d.grants.every(
          (p) =>
            rights[p] &&
            a.grants.includes(p) &&
            (targetOrg === internal ||
              (agencyRights.includes(p) &&
                (targetAgency.allowedRights || agencyRights).includes(p))),
        ),
        'Role exceeds your permissions',
      )
      if (input.alsoInternal === 'Yes') {
        const staffRole = make(type, { ...d, org: internal })
        audit('Created Hallbridge role', staffRole.id)
      }
      result = make(type, { ...d, org: targetOrg })
    } else if (type === 'members') {
      const targetOrg = org === internal && input.org ? input.org : org
      const agency = targetOrg === internal ? null : await db.get('agencies', targetOrg)
      if (targetOrg !== internal) must(agency?.status === 'Active', 'Approve the agency first')
      const role =
          (await db.get('roles', d.roleId)) ||
          (await db.get('roles', 'builtin_' + targetOrg + '_' + d.roleId)),
        base = baseRoles.find((x) => x[0] === d.roleId)
      must(
        role
          ? role.org === targetOrg
          : base && ['partner', 'agent'].includes(base[0]) === (targetOrg !== internal),
        'Choose a role from this workspace',
      )
      must(
        (role?.grants || base[2]).every((p) => (a.delegableGrants || a.grants).includes(p)),
        'Role exceeds your permissions',
      )
      must(!(await db.get(type, d.email)), 'This email already has a workspace account')
      result = make(type, { ...d, org: targetOrg, status: 'Active' }, d.email)
      make('messages', {
        org: targetOrg,
        name: d.name,
        destination: d.email,
        channel: 'Email',
        category: 'invitation',
        reference: '',
        ...renderMessage(
          'invitation',
          d.name,
          '',
          'Workspace: ' +
            (agency?.name || (agency ? 'Partner agency' : 'Hallbridge')) +
            '\nRole: ' +
            (role?.name || base[1]),
          d.email,
        ),
        status: 'Queued',
        actor,
        direction: 'Outgoing',
      })
    } else if (type === 'schedules') {
      must(org === internal && has(a, 'export') && has(a, 'reports'))
      result = make(type, { ...d, status: 'Active' })
    } else if (type === 'controls') {
      must(org === internal)
      result = make(type, { ...d, name: actions[d.operation].label }, d.operation)
    } else if (type === 'offerTemplates') {
      must(org === internal)
      result = make(type, d)
    } else if (type === 'agencies') {
      must(org === internal)
      result = make(type, { ...d, status: 'In review' })
    } else if (type === 'leads') {
      if (!d.owner) {
        const eligible = []
        for (const member of await db.find('members', 'org', org)) {
          if (member.status === 'Active' && has(await identity(db, member.id), 'leads'))
            eligible.push(member)
        }
        const load = new Map()
        for (const lead of await db.find('leads', 'org', org))
          if (!lead.closed && !lead.caseId) load.set(lead.owner, (load.get(lead.owner) || 0) + 1)
        eligible.sort(
          (a, b) =>
            Number(b.roleId === 'counsellor') - Number(a.roleId === 'counsellor') ||
            (load.get(a.id) || 0) - (load.get(b.id) || 0) ||
            a.id.localeCompare(b.id),
        )
        d.owner = eligible[0]?.id
      }
      must(d.owner, 'Add an active adviser with enquiry access first')
      const officer = await db.get('members', d.owner)
      must(
        officer?.org === org &&
          officer.status === 'Active' &&
          has(await identity(db, d.owner), 'leads'),
        'Choose an active adviser with enquiry access',
      )
      result = make(type, { ...d, status: 'New', history: [event('Enquiry captured', {})] })
      make('tasks', {
        name: 'Follow up: ' + d.name,
        owner: d.owner,
        due: d.due,
        leadId: result.id,
        status: 'To do',
      })
    } else if (type === 'courses') {
      must(org === internal)
      await checkCourse(d)
      result = make(type, { ...d, status: 'Active' }, await availableCourseId(d))
    } else if (type === 'tasks') {
      const user = await read('members', d.owner)
      must(user.org === org, 'Assign to a workspace colleague')
      if (d.caseId) await read('cases', d.caseId)
      result = make(type, { ...d, status: 'To do' })
    } else if (hrTypes.includes(type)) {
      const emp = type === 'employees' ? null : await read('employees', d.employee)
      if (!hrCan(a, type) && type !== 'attendance') {
        need(a, 'self')
        must(emp.manager === a.email, 'Only the line manager can create this record')
      }
      if (type === 'attendance' && !hrCan(a, type)) {
        need(a, 'self')
        must(
          emp.manager === a.email || (emp.email === a.email && d.date === date),
          'Self check-in is available for today',
        )
      }
      const key =
        type === 'attendance'
          ? emp.id + '_' + d.date
          : type === 'payroll'
            ? emp.id + '_' + d.month
            : id()
      if (type === 'payroll') {
        must(!(await db.get(type, key)), 'Payroll already exists for this employee and month')
        await calculateSlip(d, emp)
      }
      if (type === 'employees') {
        must(!(await db.find(type, 'email', d.email)).length, 'Employee already exists')
        d.payHistory = [
          {
            effective: d.date,
            basic: d.basic,
            hra: d.hra,
            special: d.special,
            reason: 'Starting salary',
          },
        ]
      }
      if (type === 'bonuses') {
        must(
          !(await db.get('payroll', emp.id + '_' + d.month)),
          'Payroll already exists for this month',
        )
      }
      if (type === 'lifecycle') {
        must(
          !(await db.find(type, 'employee', emp.id)).some(
            (l) => l.kind === d.kind && l.status !== 'Completed',
          ),
          'Checklist is already open',
        )
        update('employees', emp, {
          status: d.kind === 'Exit' ? 'Serving notice' : 'Onboarding',
          ...(d.kind === 'Exit' ? { exitDate: d.date } : {}),
        })
      }
      if (type === 'lifecycle')
        d.checklist = d.items
          .split('\n')
          .filter(Boolean)
          .map((label) => ({ label, done: false }))
      result = make(
        type,
        {
          ...d,
          employeeEmail: emp?.email || d.email,
          employeeName: emp?.name || d.name,
          manager: emp?.manager || d.manager || '',
          status:
            d.status ||
            {
              employees: 'Active',
              payroll: 'Draft',
              bonuses: 'Proposed',
              warnings: 'Active',
              appraisals: 'Self review',
              lifecycle: 'Open',
            }[type] ||
            'Recorded',
        },
        key,
      )
    }
  } else if (type === 'roles' && c.op === 'preset') {
    need(a, 'access')
    const target = org === internal ? input.org : org,
      base = baseRoles.find((r) => r[0] === input.preset)
    must(
      base &&
        base[0] !== 'administrator' &&
        ['partner', 'agent'].includes(base[0]) === (target !== internal),
      'This system role cannot be changed here',
    )
    const d = validate(forms.roles, input)
    must(
      base[2].every((p) => has(a, p)) &&
        d.grants.every((p) => has(a, p) && (target === internal || agencyRights.includes(p))),
      'Role exceeds your permissions',
    )
    if (target !== internal) must(await db.get('agencies', target), 'Unknown agency')
    result = make(type, { ...d, org: target, preset: base[0] }, 'builtin_' + target + '_' + base[0])
  } else if (type === 'payroll' && c.op === 'payrun') {
    must(hrCan(a, 'payroll'))
    must(
      Array.isArray(input.rows) && input.rows.length > 0 && input.rows.length <= 100,
      'Choose between one and 100 employees',
    )
    for (const row of input.rows)
      await command(
        db,
        a,
        { type: 'payroll', op: 'create', data: { ...row, month: input.month } },
        now,
        id,
      )
    result = { id: 'Payroll ' + input.month }
  } else if (type === 'policies' && c.op === 'configure') {
    need(a, 'retention')
    const years = Number(input.years)
    must(
      Number.isInteger(years) && years >= 2 && years <= 100 && input.reason,
      'Confirm a retention period of at least two years and record approval',
    )
    result = make(
      type,
      { years, name: 'Closure-based retention', reason: String(input.reason), approvedBy: actor },
      'retention',
    )
  } else if (type === 'tasks' && c.op === 'stalled') {
    need(a, 'assign')
    const cases = await db.find('cases', 'closed', null)
    let n = 0
    for (const row of cases.filter((r) => isStalled(r))) {
      const k = 'stall_' + row.id + '_' + row.stageSince?.slice(0, 10)
      if (!(await db.get('tasks', k))) {
        make(
          'tasks',
          {
            name: 'Review stalled application',
            org: internal,
            caseId: row.id,
            owner: row.owner || '',
            due: date,
            status: 'To do',
          },
          k,
        )
        n++
        if (n >= 100) break
      }
    }
    result = { id: String(n) + ' follow-ups' }
  } else if (type === 'messages' && c.op === 'postNotice') {
    need(a, 'access')
    need(a, 'messages')
    must(org === internal && ['agency', 'concern', 'appreciation'].includes(input.category))
    const title = String(input.title || '').trim(),
      text = String(input.text || '').trim()
    must(
      title && title.length <= 90 && text && text.length <= 8000,
      'Enter a headline (up to 90 characters) and message (up to 8,000 characters)',
    )
    const ids = [...new Set(Array.isArray(input.recipients) ? input.recipients : [])]
    must(ids.length && ids.length <= 100, 'Select between one and 100 agencies')
    const recipients = await Promise.all(ids.map((id) => db.get('agencies', id)))
    must(
      recipients.every((g) => g?.status === 'Active' && g.announcements === 'Opted in'),
      'Select active agencies that accept announcements',
    )
    const noticeGroup = id()
    const attachment = validate([{ key: 'file', type: 'file', label: 'Attachment' }], input)
    for (const g of recipients)
      result = make(type, {
        org: g.id,
        actorOrg: internal,
        actor,
        name: g.name,
        subject: title,
        noticeGroup,
        ...attachment,
        text,
        channel: 'Portal',
        direction: 'Outgoing',
        status: 'Published',
        category: input.category,
        shared: true,
        recipientType: 'agencies',
        recipientId: g.id,
        destination: g.name,
        readBy: [],
        resolution: input.category === 'concern' ? 'Open' : '',
      })
  } else if (c.op === 'compose') {
    need(a, 'messages')
    must(
      type === 'messages' && Object.hasOwn(categories, input.category),
      'Choose a message category',
    )
    const ref = input.caseId ? await read('cases', input.caseId) : null
    const lead = input.leadId ? await read('leads', input.leadId) : null
    const channels = input.channels || []
    must(
      channels.length && channels.every((x) => ['Email', 'WhatsApp'].includes(x)),
      'Choose a channel',
    )
    const recipients = []
    if (input.student && ref) recipients.push(ref)
    if (lead) {
      need(a, 'leads')
      recipients.push(lead)
    }
    for (const key of new Set(input.agencies || [])) {
      const g = await db.get('agencies', key)
      must(
        g?.status === 'Active' && (ref ? ref.org === g.id : a.org === internal || a.org === g.id),
        'Invalid recipient agency',
      )
      if (!ref) must(g.announcements === 'Opted in', 'Agency has opted out of announcements')
      recipients.push({ ...g, org: g.id, agencyRecipient: true })
    }
    must(recipients.length && recipients.length <= 100, 'Select up to 100 recipients')
    for (const r of recipients)
      for (const channel of channels) {
        must((r.preference || '').includes(channel), 'Recipient has not enabled ' + channel)
        const destination = channel === 'Email' ? r.email : r.whatsapp || r.phone
        must(destination, 'Missing recipient contact')
        result = make(type, {
          org: r.org,
          name: r.name,
          shared: !!r.agencyRecipient || a.org !== internal,
          actorOrg: a.org,
          destination,
          recipientType: r.agencyRecipient ? 'agencies' : r === lead ? 'leads' : 'cases',
          recipientId: r.id,
          channel,
          category: input.category,
          reference: ref?.id || lead?.caseId || lead?.id || '',
          ...renderMessage(
            input.category,
            r.name,
            ref?.id || lead?.caseId || lead?.id || '',
            String(input.detail || '').slice(0, 8000),
          ),
          status: 'Queued',
          actor,
          direction: 'Outgoing',
          followUp: input.followUp || '',
          resolution: input.category === 'concern' ? 'Open' : '',
          ...(input.file
            ? {
                file: validate(
                  [{ key: 'file', type: 'file', label: 'Attachment', required: true }],
                  input,
                ).file,
              }
            : {}),
        })
      }
  } else if (c.op === 'incoming') {
    need(a, 'messages')
    must(org === internal && type === 'messages')
    const d = validate(
      [
        { key: 'name', label: 'Sender', required: true },
        { key: 'text', label: 'Message', required: true },
        {
          key: 'channel',
          label: 'Channel',
          type: 'select',
          options: ['Email', 'WhatsApp'],
          required: true,
        },
      ],
      input,
    )
    const sender = String(input.destination || '').trim(),
      matches = sender
        ? [
            ...(await db.find(
              'cases',
              d.channel === 'Email' ? 'email' : 'phone',
              d.channel === 'Email' ? norm(sender) : sender,
            )),
            ...(d.channel === 'WhatsApp' ? await db.find('cases', 'whatsapp', sender) : []),
          ]
        : []
    const matchesById = [...new Map(matches.map((r) => [r.id, r])).values()]
    const linked = matchesById.length === 1 ? matchesById[0] : null
    result = make(type, {
      ...d,
      org: linked?.org || internal,
      destination: sender,
      receivedBy: String(input.receivedBy || a.email),
      actor,
      status: linked ? 'Received' : 'Unmatched',
      direction: 'Incoming',
      reference: linked?.id || '',
      ...(input.file
        ? {
            file: validate(
              [{ key: 'file', type: 'file', label: 'Attachment', required: true }],
              input,
            ).file,
          }
        : {}),
    })
  } else if (type === 'cases' && c.op === 'draftLetter') {
    need(a, 'offer')
    const row = await read(type, c.id)
    result = { id: row.id }
  } else if (type === 'payroll' && c.op === 'bankExport') {
    must(hrCan(a, 'payroll'))
    result = { id: 'bank transfer export' }
  } else if (c.op === 'exportTable') {
    need(a, 'export')
    must(['cases', 'tasks', 'leads'].includes(type) && readable(a, type))
    result = { id: type === 'cases' && input.pipeline ? 'Agent pipeline' : type }
  } else if (c.op === 'export') {
    need(a, 'export')
    need(a, 'reports')
    result = { id: 'report' }
  } else {
    const r = await read(type, c.id)
    must(visible(a, type, r))
    must(!r.disposed, 'This record has been anonymised')
    if (c.version) must(c.version === r.updated, 'This record changed. Refresh and try again.')
    const override = c.op === 'override'
    if (override) {
      must(a.org === internal && a.superAdmin === true, 'Super admin authority required')
      must(['cases', 'leads'].includes(type), 'Unsupported override')
      must(c.version && c.version === r.updated, 'Refresh the record before overriding')
      const { target, reason } = validate(overrideFields(type), input)
      const before = r.stage || r.status
      must(target !== before, 'Select a different stage or status')
      make('audit', {
        org: internal,
        name: 'Super admin override',
        recordType: type,
        reference: r.id,
        before,
        after: target,
        reason,
        actor,
        email: a.email,
      })
    }
    if (type === 'cases' && c.op === 'transfer') {
      must(chatAdmin(a) && c.version === r.updated)
      const { reason, file } = validate(
        [
          { key: 'reason', label: 'reason', required: true },
          { key: 'file', label: 'supporting evidence', type: 'file', required: true },
        ],
        input,
      )
      must(file.path.trim() && file.name.trim(), 'Upload supporting evidence')
      const agent = input.target?.startsWith('member:')
        ? await read('members', input.target.slice(7))
        : null
      if (agent)
        must(agent.org !== internal && agent.status === 'Active', 'Select an active agency member')
      const target = agent?.org || input.target
      must(
        (target !== r.org || (agent && agent.email !== r.agentEmail)) &&
          (target === internal || (await read('agencies', target)).status === 'Active'),
        'Select a different active agency or Direct',
      )
      const routeChange = {
        from: r.org,
        to: target,
        fromAgent: r.agentEmail || '',
        toAgent: agent?.email || '',
      }
      const change = { ...routeChange, reason, file }
      make('audit', {
        name: 'Application route transferred',
        reference: r.id,
        actor,
        email: a.email,
        ...change,
      })
      const route = target === internal ? 'Direct' : 'Agency'
      const owner =
        r.owner && (await db.get('members', r.owner))?.org === r.org && r.org !== internal
          ? agent?.email || ''
          : r.owner || ''
      const after = { org: target, route, owner, agentEmail: agent?.email || '' }
      const beforeJobs = new Set(currentJobs(r).map(([name]) => name))
      const afterJobs = new Map(currentJobs({ ...r, ...after }).map((job) => [job[0], job]))
      for (const task of await db.find('tasks', 'caseId', r.id)) {
        if (task.status === 'Done') continue
        if (
          task.workflowJob &&
          beforeJobs.has(task.workflowJob) &&
          !afterJobs.has(task.workflowJob)
        )
          update('tasks', task, { status: 'Done' })
        else if (target !== r.org && task.org === r.org && r.org !== internal)
          update('tasks', task, { org: target, owner: agent?.email || '' })
      }
      for (const [name, [, team, , days, operation]] of afterJobs) {
        if (!beforeJobs.has(name))
          make(
            'tasks',
            {
              org: internal,
              caseId: r.id,
              name,
              team,
              owner: owner && (await db.get('members', owner))?.org === internal ? owner : '',
              due: planned(now, days),
              status: 'To do',
              workflowJob: name,
              operation: operation || '',
            },
            r.id + '_job_' + name,
          )
      }
      if (target !== r.org) {
        for (const message of await db.find('messages', 'reference', r.id)) {
          if (message.org !== r.org || !['Queued', 'Draft', 'Failed'].includes(message.status))
            continue
          if (message.agencyRecipient || message.recipientType === 'agencies')
            update('messages', message, { status: 'Suppressed', smtpPending: false })
          else if (r.org !== internal) update('messages', message, { org: internal, shared: false })
        }
      }
      result = update(type, r, {
        ...after,
        history: [...(r.history || []), event('Application route transferred', routeChange)],
      })
    } else if (override && type === 'leads') {
      const { target, reason } = validate(overrideFields(type), input)
      result = update(type, r, {
        status: target,
        closed: target === 'Closed' ? now : null,
        history: [
          ...(r.history || []),
          event('Super admin override', { from: r.status, status: target, reason }),
        ],
      })
      for (const task of await db.find('tasks', 'leadId', r.id)) {
        if (task.name?.startsWith('Follow up:'))
          update('tasks', task, {
            status: ['Closed', 'Applied'].includes(target) ? 'Done' : 'To do',
          })
      }
    } else if (['cases', 'leads'].includes(type) && ['hold', 'release', 'dispose'].includes(c.op)) {
      need(a, 'retention')
      must(r.closed && input.reason, 'A closed record and decision reason are required')
      if (c.op === 'dispose') {
        const p = await db.get('policies', 'retention')
        must(
          p && !r.hold && retentionDate(r.closed, p.years) <= date,
          'Record is held or outside the approved disposal window',
        )
        must(!r.disposed, 'Already anonymised')
        let related = type === 'cases' && r.leadId ? await db.get('leads', r.leadId) : null
        if (type === 'leads' && r.caseId) must(false, 'Review the linked application as one case')
        if (related) must(!related.hold, 'Linked lead is held')
        if (related) {
          const remaining = (await db.find('cases', 'leadId', related.id)).filter(
            (app) => app.id !== r.id && !app.disposed,
          )
          if (remaining.length) {
            update('leads', related, {
              caseIds: remaining.map((app) => app.id),
              caseId: remaining[0].id,
            })
            related = null
          }
        }
        if (type === 'cases') {
          for (const collection of ['applicationChat', 'staffNotices'])
            for (const item of await db.find(collection, 'caseId', r.id))
              db.remove(collection, item.id)
          db.remove('chatBoards', 'case_' + r.id)
        }
        const refs = [r.id, ...(related ? [related.id] : [])]
        for (const reference of refs)
          for (const t of ['messages', 'notes', 'tasks', 'flags', 'approvals'])
            for (const item of await db.find(t, t === 'tasks' ? 'caseId' : 'reference', reference))
              db.remove(t, item.id)
        for (const task of await db.find('tasks', 'leadId', related?.id || r.id))
          db.remove('tasks', task.id)
        if (related) db.remove('leads', related.id)
        make('disposals', {
          name: 'Anonymisation approved',
          reference: r.id,
          reason: input.reason,
          actor,
        })
        result = {
          id: r.id,
          org: r.org,
          created: r.created,
          updated: now,
          name: 'Anonymised record',
          closed: r.closed,
          disposed: now,
          history: [],
          docs: {},
          required: [],
        }
        for (const k of [
          'stage',
          'status',
          'course',
          'intake',
          'campus',
          'level',
          'route',
          'submitted',
        ])
          if (r[k]) result[k] = r[k]
        if (r.passportKey && (await db.get('passportClaims', r.passportKey))?.reference === r.id)
          db.remove('passportClaims', r.passportKey)
        db.put(type, result)
      } else
        result = update(type, r, {
          hold: c.op === 'hold',
          holdReason: String(input.reason),
          holdOfficer: actor,
        })
    } else if (type === 'flags') {
      need(a, 'assess')
      must(r.status === 'Open')
      const target = await read('cases', r.reference)
      if (c.op === 'match') {
        must(r.related.includes(input.related), 'Choose a suggested record')
        const prior = await read('cases', input.related)
        update('cases', target, { studentId: prior.studentId })
      } else must(c.op === 'dismiss')
      result = update(type, r, { status: 'Resolved', decision: c.op, actor })
    } else if (type === 'approvals') {
      need(a, 'approve')
      must(
        r.status === 'Pending' && r.requester !== a.email,
        'A different officer must review this request',
      )
      must(['approve', 'decline'].includes(c.op) && input.notes, 'Enter the review decision')
      if (c.op === 'approve')
        await command(
          db,
          a,
          { type: 'cases', op: r.operation, data: r.payload, id: r.reference, version: r.version },
          now,
          id,
          true,
        )
      result = update(type, r, {
        status: c.op === 'approve' ? 'Approved' : 'Declined',
        notes: input.notes,
        reviewer: actor,
      })
    } else if (type === 'cases' && c.op === 'addUniversityUid') {
      need(a, 'intake')
      const courseId = input.courseId || r.courseId || ''
      must(!courseId || uidCourseIds(r).includes(courseId), 'Select a course from this application')
      const course = courseId && courseId !== r.courseId ? await db.get('courses', courseId) : null
      const entry = uidEvent(
        r,
        input.universityStudentId,
        courseId === (r.courseId || '') ? r : { ...programme(course), courseId },
      )
      result = update(type, r, {
        universityStudentId: entry.uid,
        history: [...(r.history || []), entry],
      })
    } else if (type === 'cases' && c.op === 'studentDetails') {
      need(a, 'intake')
      const d = validate(studentFields, input)
      const key = passportKey(d.passportNumber)
      if (!r.passportKey || key !== r.passportKey) {
        await reservePassport(d.passportNumber, r.id)
        if (r.passportKey && (await db.get('passportClaims', r.passportKey))?.reference === r.id)
          db.remove('passportClaims', r.passportKey)
      }
      const changed = studentFields
        .filter((f) => String(r[f.key] || '') !== String(d[f.key] || ''))
        .map((f) => f.label)
      const cleared = Object.fromEntries(
        studentFields.filter((f) => !f.required && r[f.key] && !d[f.key]).map((f) => [f.key, '']),
      )
      // Older clients send the scalar UID when editing a profile. Preserve previous IDs on change.
      const submittedUid = input.universityStudentId?.trim()
      const entry =
        submittedUid && submittedUid !== r.universityStudentId ? uidEvent(r, submittedUid, r) : null
      result = update(type, r, {
        ...cleared,
        ...d,
        passportKey: key,
        ...(entry ? { universityStudentId: entry.uid } : {}),
        history: [
          ...r.history,
          event('Student details updated', { notes: changed.join(', ') }),
          ...(entry ? [entry] : []),
        ],
      })
    } else if (type === 'cases' && c.op === 'changeCourse') {
      need(a, 'intake')
      must(
        !r.closed && !input.courseIds && input.courseId !== r.courseId,
        'Choose a different course for an open application',
      )
      const course = await selectedCourse(input.courseId)
      result = update(type, r, {
        ...course,
        history: [
          ...r.history,
          event('Course changed', {
            fromCourseId: r.courseId || '',
            toCourseId: course.courseId,
            notes:
              [r.course || 'No course selected', r.campus, r.intake].filter(Boolean).join(' · ') +
              ' → ' +
              [course.course, course.campus, course.intake].filter(Boolean).join(' · '),
            stage: r.stage,
          }),
        ],
      })
    } else if (type === 'cases' && c.op === 'editDraft') {
      need(a, 'intake')
      must(
        !r.studentIntake && ['Draft', received].includes(r.stage),
        'Use Student details or Change course',
      )
      const d = validate(
          forms.cases.filter((f) => f.key !== 'studentId'),
          input,
        ),
        course = await read('courses', d.courseId).catch(() => db.get('courses', d.courseId))
      must(course?.status === 'Active', 'Choose an available programme')
      if (course.id !== r.courseId) {
        must(
          !r.docs?.['Statement of purpose']?.versions?.length,
          'Create a separate application after uploading a programme-specific SOP',
        )
        if (r.leadId)
          must(
            !(await db.find('cases', 'leadId', r.leadId)).some(
              (app) => !app.disposed && app.id !== r.id && app.courseId === course.id,
            ),
            'This programme already has an application',
          )
      }
      result = update(type, r, {
        ...d,
        tuitionPence: catalogueTuition(course.internationalFee),
        university: course.university || '',
        course: course.name,
        intake: course.intake,
        campus: course.campus,
        level: course.level,
        required: requiredDocs(course, d.admissionsCircumstances),
        casRequired: casRequired(course.level, d.admissionsCircumstances),
        admissionsCircumstances: d.admissionsCircumstances || [],
      })
    } else if (type === 'cases' && c.op === 'entryProfile') {
      must(org === internal && has(a, 'admissions') && reviewBands.includes(input.entryProfile))
      must(
        ['Draft', received].includes(r.stage) ||
          [
            'Application Assigned for Assessment',
            'On Hold',
            'Submitted',
            'Assessment',
            'Awaiting documents',
            'Ready for decision',
          ].includes(r.stage),
        'Entry review is closed after a decision',
      )
      result = update(type, r, { entryProfile: input.entryProfile })
    } else if (type === 'cases') {
      const act = override
        ? { label: 'Super admin override', right: 'admissions', fields: overrideFields(type) }
        : actions[c.op]
      must(act, 'Unknown workflow action')
      need(a, act.right)
      must(availableDecision(r, c.op), 'This action is unavailable for this offer or decision')
      if (act.from) must(act.from.includes(r.stage), 'Action unavailable at this stage')
      const values =
        c.op === 'ysj'
          ? {
              ...input,
              universityStudentId:
                input.universityStudentId || input.reference || currentUniversityId(r),
            }
          : input
      const d = validate(documentFields(act.fields, r, c.op), values),
        p = {}
      if (c.op === 'note') {
        must(org === internal, 'Staff access required')
        if (input.parentId) {
          const parent = await read('notes', input.parentId)
          must(parent.reference === r.id, 'Choose a thread on this application')
          d.parentId = parent.id
          d.threadId = parent.threadId || parent.id
          d.threadStage = parent.stage || r.stage
        }
      } else if (org === internal && input.handoff) {
        d.handoff = validate(
          [{ key: 'handoff', label: 'Stage handover note', type: 'textarea' }],
          input,
        ).handoff
      }
      if (input.handoffOwner) {
        must(
          org === internal && has(a, 'assign') && act.from,
          'Stage assignment permission required',
        )
        const next = await db.get('members', input.handoffOwner)
        must(
          next?.org === internal && next.status === 'Active',
          'Select an active Hallbridge officer',
        )
        d.handoffOwner = next.email
        p.owner = next.email
      }
      const payment = ['payment', 'paymentStatus'].includes(c.op)
      const control = override ? null : await db.get('controls', payment ? 'payment' : c.op)
      if (control?.evidence === 'Required' && !d.file)
        d.file = validate(
          [{ key: 'file', label: 'Supporting evidence', type: 'file', required: true }],
          input,
        ).file
      if (control?.secondReview === 'Required' && !approved) {
        const pending = await db.find('approvals', 'reference', r.id)
        must(
          !pending.some(
            (x) => x.operation === c.op && x.version === r.updated && x.status === 'Pending',
          ),
          'This action is already awaiting review',
        )
        const request = make('approvals', {
          org: internal,
          name: act.label,
          reference: r.id,
          version: r.updated,
          requester: a.email,
          operation: c.op,
          payload: d,
          status: 'Pending',
        })
        audit('Independent approval requested', r.id)
        return request.id
      }
      if (c.op === 'assign') Object.assign(p, { owner: d.owner, next: d.next, due: d.due })
      if (d.owner) {
        const owner = await db.get('members', d.owner)
        must(
          owner?.org === internal && owner.status === 'Active',
          'Select an active Hallbridge officer',
        )
      }
      if (c.op === 'submit') {
        p.applicationWorkflow = true
        must(
          (await db.get('courses', r.courseId))?.status === 'Active',
          'The programme is no longer available. Edit the draft and choose a current programme.',
        )
        must(
          r.required.every((k) =>
            ['Uploaded', 'Accepted', 'Not applicable'].includes(r.docs[k]?.status),
          ),
          'Complete the required document checklist',
        )
        if (r.studentIntake) {
          validate(studentFields, r)
          await reservePassport(r.passportNumber, r.id)
          must(
            mandatoryDocuments.every(
              (k) =>
                ['Uploaded', 'Accepted'].includes(r.docs[k]?.status) && r.docs[k]?.versions?.length,
            ),
            'Upload Passport, CV and Mark sheet/Transcript',
          )
        }
        p.submitted = now
        p.next = 'Record the university decision'
        if (r.leadId && !r.studentIntake) {
          const l = await read('leads', r.leadId)
          if (!l.submitted) update('leads', l, { status: 'Applied', submitted: now })
        }
      }
      if (c.op === 'outstanding') p.outstandingInfo = [...(r.outstandingInfo || []), d.notes]
      if (
        ['assess', 'ready', 'informationReceived'].includes(c.op) &&
        r.stage === 'Awaiting documents'
      ) {
        must(
          !Object.values(r.docs || {}).some((x) => x.status === 'Replacement requested'),
          'Supply the requested evidence first',
        )
        must(
          c.op === 'informationReceived' || !r.outstandingInfo?.length,
          'Record the outstanding information received first',
        )
        if (c.op === 'informationReceived') p.outstandingInfo = []
      }
      if (['upload', 'query', 'requestEvidence', 'review'].includes(c.op)) {
        const prev = r.docs[d.document] || { versions: [] }
        if (r.studentIntake && c.op === 'review' && mandatoryDocuments.includes(d.document))
          must(d.status !== 'Not applicable', 'This document is mandatory')
        if (c.op === 'review' && d.status === 'Accepted')
          must(prev.versions.length, 'Upload evidence before accepting')
        const status = {
          upload: 'Uploaded',
          query: 'Replacement requested',
          requestEvidence: 'Replacement requested',
          review: d.status,
        }[c.op]
        p.docs = {
          ...r.docs,
          [d.document]: {
            ...prev,
            status,
            reason: d.reason || '',
            versions:
              c.op === 'upload'
                ? [...prev.versions, event('Upload', { file: d.file })]
                : prev.versions,
          },
        }
        if (!r.studentIntake && financeEvidence.includes(d.document) && r.financeStatus)
          p.financeStatus = 'Outstanding'
        if (c.op === 'upload' && !applicationDocuments.includes(d.document) && r.studentId)
          for (const sibling of await siblings(r.studentId, r.org)) {
            if (sibling.id === r.id) continue
            const docs = { ...sibling.docs }
            shareVersions(docs, d.document, p.docs[d.document].versions.slice(-1))
            if (docs[d.document] !== sibling.docs?.[d.document])
              update('cases', sibling, {
                docs,
                ...(financeEvidence.includes(d.document) && sibling.financeStatus
                  ? { financeStatus: 'Outstanding' }
                  : {}),
                history: [
                  ...sibling.history,
                  event('Student document shared', { document: d.document }),
                ],
              })
          }
        if (
          c.op === 'upload' &&
          r.stage === 'Awaiting documents' &&
          !r.outstandingInfo?.length &&
          !Object.values(p.docs).some((x) => x.status === 'Replacement requested')
        )
          p.stage = 'Assessment'
      }
      if (c.op === 'ready' || (c.op === 'sendForSubmission' && !r.studentIntake))
        must(
          r.required.every((k) => ['Accepted', 'Not applicable'].includes(r.docs[k]?.status)),
          'Review each required document first',
        )
      if (c.op === 'visaChecklist') {
        p.visaCircumstances = d.visaCircumstances || []
        p.visaRequired = visaRequired(p.visaCircumstances)
      }
      if (c.op === 'visa' && !r.studentIntake) {
        must(Array.isArray(r.visaRequired), 'Review the visa document requirements first')
        const missing = ['Passport', ...r.visaRequired].filter(
          (k) => r.docs[k]?.status !== 'Accepted',
        )
        must(!missing.length, 'Review and accept visa evidence: ' + missing.join(', '))
      }
      if (c.op === 'accept') p.next = 'Upload university offer letter'
      if (payment) {
        if (d.tuition) {
          const pence = Math.round(Number(d.tuition) * 100)
          must(
            /^\d+(?:\.\d{1,2})?$/.test(d.tuition) && Number.isSafeInteger(pence) && pence > 0,
            'Enter a positive tuition fee to the nearest penny',
          )
          p.tuitionPence = pence
        }
        must(
          d.currency.toUpperCase() === 'GBP' &&
            /^\d+(?:\.\d{1,2})?$/.test(d.amount) &&
            Number.isSafeInteger(Math.round(+d.amount * 100)) &&
            +d.amount > 0,
          'Enter a positive GBP payment to the nearest penny',
        )
        const previous = r.history
          .filter(
            (x) =>
              isPaymentReceipt(x) &&
              x.reference?.trim().toLowerCase() === d.reference.toLowerCase(),
          )
          .at(-1)
        must(
          c.op === 'paymentStatus' ||
            !previous ||
            (['Pending', 'Rejected'].includes(previous.verification) &&
              +previous.amount === +d.amount),
          'This payment reference has already been used. Choose Update payment status to correct its amount.',
        )
      }
      if (c.op === 'depositReview') {
        must(
          /^\d+(?:\.\d{1,2})?$/.test(d.tuition),
          'Enter a GBP tuition amount to the nearest penny',
        )
        p.tuitionPence = Math.round(+d.tuition * 100)
        must(
          Number.isSafeInteger(p.tuitionPence) &&
            p.tuitionPence > 0 &&
            (!r.tuitionPence || r.tuitionPence === p.tuitionPence),
          'Use the tuition fee on this application',
        )
        must(
          paidPence(r) >= Math.ceil(p.tuitionPence / 2),
          'GBP receipts must cover at least 50% of tuition',
        )
        p.financeStatus = 'Outstanding'
      }
      if (c.op === 'financeReview') {
        must(
          d.status !== 'Requirements met' || financeEvidenceMet(r),
          'Review the financial evidence and record the TB certificate decision first',
        )
        p.financeStatus = d.status
      }
      if (c.op === 'retest') must(!r.finalPciFailure, 'The formal PCI decision is final')
      if (c.op === 'checkpoint') {
        must(checks[d.checkpoint]?.includes(r.stage), 'Milestone unavailable at this stage')
        p.checkpoints = { ...r.checkpoints, [d.checkpoint]: d.date }
      }
      if (['offer', 'revise', 'universityOffer'].includes(c.op)) {
        p.offerType = r.studentIntake || d.conditions ? 'Conditional' : 'Unconditional'
        p.conditionsMet = !d.conditions
      }
      if (c.op === 'conditions' && (!r.applicationWorkflow || r.offerType)) {
        p.conditionsMet = false
        p.offerType = 'Conditional'
      }
      if (['clearConditions', 'unconditional'].includes(c.op)) {
        if (c.op === 'clearConditions')
          must(r.conditions && !r.conditionsMet, 'No outstanding offer conditions')
        p.conditionsMet = true
        p.offerType = 'Unconditional'
        if (
          ['Submitted', 'Assessment', 'Ready for decision', 'Accepted', ...offerStages].includes(
            r.stage,
          )
        )
          p.stage = 'Unconditional offer'
      }
      if (c.op === 'cas' && !r.studentIntake)
        must(
          (r.casRequired || []).every((k) => r.docs[k]?.status === 'Accepted'),
          'Review the final qualification evidence before recording CAS',
        )
      if (c.op === 'cas' && !r.studentIntake) {
        if (!d.file)
          d.file = r.history
            .filter((e) => e.action === 'Upload CAS letter' && e.reference === d.reference)
            .at(-1)?.file
        must(d.file, 'Upload the CAS letter or enter the reference from a saved CAS letter')
        must(
          r.financeStatus === 'Requirements met' && financeEvidenceMet(r),
          'Complete the financial and TB review first',
        )
        must(!r.conditions || r.conditionsMet, 'Clear outstanding offer conditions first')
        must(
          r.tuitionPence > 0 && paidPence(r) >= Math.ceil(r.tuitionPence / 2),
          'Verify the minimum deposit first',
        )
      }
      if (r.studentIntake && c.op === 'cas')
        must(
          r.stage === 'University funds confirmed' || studentDepositMet(r),
          'Record tuition and payments covering at least 50% before issuing CAS',
        )
      if (r.studentIntake && c.op === 'universityOffer') {
        p.offerType = 'Conditional'
        p.conditionsMet = false
      }
      if (['conditions', 'sendForSubmission'].includes(c.op) && d.conditions)
        p.conditions = d.conditions
      if (['offer', 'revise', 'universityOffer'].includes(c.op)) p.conditions = d.conditions || ''
      const requestedDocuments = []
      if (p.offerType === 'Conditional' && d.conditions)
        requestedDocuments.push(['Offer condition documents', d.conditions])
      if (c.op === 'depositReview')
        for (const label of financeEvidence) {
          if (!['Accepted', 'Uploaded', 'Not applicable'].includes(r.docs?.[label]?.status))
            requestedDocuments.push([
              label,
              label === financeEvidence[0]
                ? 'Provide the requested bank statements or education loan letter.'
                : 'Supply the certificate or ask Compliance to review applicability.',
            ])
        }
      for (const [label, reason] of requestedDocuments) {
        p.docs = {
          ...(p.docs || r.docs),
          [label]: { versions: r.docs?.[label]?.versions || [], status: 'Requested', reason },
        }
        if (r.org !== internal)
          make(
            'tasks',
            {
              org: r.org,
              caseId: r.id,
              name: 'Supply ' + label,
              owner: '',
              due: planned(now, 5),
              status: 'To do',
            },
            r.id + '_request_' + label,
          )
      }
      if (
        p.conditionsMet &&
        r.conditions &&
        r.docs?.['Offer condition documents']?.status === 'Requested'
      ) {
        const label = 'Offer condition documents',
          item = r.docs[label]
        p.docs = {
          ...r.docs,
          [label]: {
            ...item,
            status: item.versions.length ? 'Accepted' : 'Not applicable',
            reason: d.notes || 'University offer conditions cleared',
          },
        }
        const task = await db.get('tasks', r.id + '_request_' + label)
        if (task) update('tasks', task, { status: 'Done' })
      }
      if (c.op === 'note') {
        result = make('notes', {
          name: d.notes,
          reference: r.id,
          stage: d.threadStage || r.stage,
          parentId: d.parentId || '',
          threadId: d.threadId || '',
          actor,
          org: internal,
        })
      } else {
        p.stage = isMockDecision(c.op)
          ? workflowDestination(c.op, d, act.to, r.stage)
          : act.to || p.stage || r.stage
        if (override) {
          p.stage = d.target
          p.closed = null
          p.finalPciFailure = ['PCI failed', pciResults[3]].includes(d.target)
          if (finalStages.includes(d.target)) p.closed = now
          p.next = 'Review application'
          p.due = null
          if (!['Draft', received].includes(d.target) && !r.submitted) p.submitted = now
          if (['Unconditional offer', 'UCO Issued'].includes(d.target)) {
            p.offerType = 'Unconditional'
            p.conditionsMet = true
          }
          if (['Conditional offer', 'Conditional Offer Issued'].includes(d.target)) {
            p.offerType = 'Conditional'
            p.conditionsMet = false
          }
          for (const request of await db.find('approvals', 'reference', r.id)) {
            if (request.status === 'Pending')
              update('approvals', request, {
                status: 'Superseded',
                reviewer: actor,
                notes: 'Application stage overridden',
              })
          }
          d.from = r.stage
        }
        if (r.applicationWorkflow && !override) {
          p.stage = workflowDestination(c.op, d, act.to, r.stage)
          if (c.op === 'pci') {
            p.pciResult = d.result
            p.pciAttempts = r.stage === 'PCI resit' ? 2 : 1
            p.finalPciFailure = d.result === pciResults[3]
          }
          if (c.op === 'universityOffer') {
            p.offerType = 'Conditional'
            p.conditions = d.conditions || r.conditions || ''
            p.conditionsMet = !p.conditions
          }
          if (finalStages.includes(p.stage) && p.stage !== r.stage) p.closed = now
        } else if (!override) {
          if (c.op === 'pci')
            p.stage =
              d.result === 'Pending'
                ? r.stage
                : d.result === 'Passed'
                  ? 'Deposit due'
                  : 'PCI failed'
          if (c.op === 'pci' && d.result === 'Failed') p.finalPciFailure = true
          if (c.op === 'revise' && offerStages.includes(r.stage)) p.stage = 'Conditional offer'
          if (c.op === 'universityOffer')
            p.stage = d.conditions ? 'Conditional offer' : 'Unconditional offer'
          if (r.studentIntake) {
            if (c.op === 'universityOffer') p.stage = 'Conditional offer'
            if (c.op === 'unconditional') p.stage = 'Unconditional offer'
            if (c.op === 'pci' && d.result !== 'Pending') {
              const attempts =
                r.pciAttempts || (['PCI resit', 'Retest approved'].includes(r.stage) ? 1 : 0)
              must(attempts < 2, 'Both online pre-CAS attempts have been used')
              p.pciAttempts = attempts + 1
              p.stage = d.result === 'Passed' ? 'PCI passed' : 'PCI failed'
              p.finalPciFailure = d.result === 'Failed' && p.pciAttempts === 2
            }
          }
          if (c.op === 'outcome') p.stage = 'Visa ' + d.result.toLowerCase()
          if (c.op === 'enrol') p.stage = d.result === 'Expected' ? r.stage : d.result
        }
        if (c.op === 'updateJourney') {
          p.stage = legacyStageMap[r.stage]
          p.applicationWorkflow = true
        }
        if (override)
          p.applicationWorkflow =
            journeyStages.includes(d.target) &&
            (!Object.hasOwn(legacyStageMap, d.target) || !!r.applicationWorkflow)
        if (d.paymentStatus) p.paymentStatus = d.paymentStatus
        const uid =
          c.op === 'ysj' &&
          d.universityStudentId &&
          d.universityStudentId !== currentUniversityId(r)
            ? uidEvent(r, d.universityStudentId, r)
            : null
        if (c.op === 'ysj') p.universityStudentId = d.universityStudentId
        const { handoff, handoffOwner, ...publicUpdate } = d
        if (handoff || handoffOwner || p.stage !== r.stage)
          make('notes', {
            name: handoff || d.notes || d.reason || act.label,
            reference: r.id,
            stage: p.stage,
            fromStage: r.stage,
            nextOwner: handoffOwner || r.owner || '',
            actor,
            org: internal,
          })
        p.history = [
          ...r.history,
          ...(uid ? [uid] : []),
          event(isMockDecision(c.op) ? r.stage + ' outcome' : act.label, {
            ...publicUpdate,
            stage: p.stage,
          }),
        ]
        if (payment) {
          const band = paidBand({ ...r, ...p })
          if (band) p.paymentStatus = band
        }
        if (p.stage !== r.stage) p.stageSince = now
        if (c.op === 'assign')
          for (const task of await db.find('tasks', 'caseId', r.id))
            if (task.org === internal && !task.workflowJob && !task.owner && task.status !== 'Done')
              update('tasks', task, { owner: d.owner })
        if (
          p.stage !== r.stage &&
          [
            'Rejected',
            'Not proceeding',
            'PCI failed',
            'Visa refused',
            'Visa withdrawn',
            'Enrolled',
            'Did not enrol',
          ].includes(p.stage)
        )
          p.closed = r.studentIntake && p.stage === 'PCI failed' && !p.finalPciFailure ? null : now
        if (p.stage !== r.stage && autoTasks[c.op]) {
          const [name, days] = autoTasks[c.op]
          p.next = name
          p.due = planned(now, days)
        }
        if (c.op === 'retest' || (c.op === 'resit' && r.studentIntake)) p.closed = null
        const jobs = currentJobs({ ...r, ...p })
        if (
          jobs.length &&
          (p.stage !== r.stage ||
            ((r.studentIntake || r.applicationWorkflow || p.applicationWorkflow) &&
              jobs[0][0] !== r.next &&
              [
                'paymentStatus',
                'financeReview',
                'depositReview',
                'visaChecklist',
                'payment',
                'updateJourney',
              ].includes(c.op)))
        ) {
          p.next = jobs[0][0]
          p.due = planned(now, jobs[0][3])
        }
        if (!r.applicationWorkflow && p.financeStatus === 'Requirements met')
          p.next = r.conditions && !r.conditionsMet ? 'Confirm offer conditions met' : 'Record CAS'
        if (
          !r.applicationWorkflow &&
          p.conditionsMet &&
          r.financeStatus === 'Requirements met' &&
          !p.closed
        )
          p.next = 'Record CAS'
        if (p.closed) p.next = 'Review outcome history'
        if (c.op === 'enrol' && p.closed) p.due = null
        result = update(type, r, p)
        if (
          p.stage !== r.stage ||
          [
            'clearConditions',
            'unconditional',
            'conditions',
            'revise',
            'financeReview',
            'updateJourney',
            'visaChecklist',
            'paymentStatus',
            'depositReview',
            'payment',
            'review',
            'requestEvidence',
            'upload',
          ].includes(c.op)
        ) {
          const existing = await db.find('tasks', 'caseId', r.id)
          for (const task of existing.filter(
            (t) =>
              t.workflowJob &&
              t.status !== 'Done' &&
              !jobs.some(([name]) => name === t.workflowJob),
          ))
            update('tasks', task, { status: 'Done' })
          for (const [name, team, , days, operation] of jobs) {
            const key = r.id + '_job_' + name
            const prior = existing.find((t) => t.id === key)
            if (prior?.status !== 'Done' && prior) continue
            const due =
              team === 'Conversion' && d.appointment
                ? d.appointment.slice(0, 10)
                : planned(now, days)
            const owner =
              team === 'Sales'
                ? r.counsellor || ''
                : team === teamFor(p.stage)
                  ? d.handoffOwner || (team === 'Conversion' ? d.owner : '') || ''
                  : ''
            make(
              'tasks',
              {
                org: internal,
                name,
                team,
                caseId: r.id,
                owner,
                due,
                status: 'To do',
                workflowJob: name,
                operation: operation || '',
                appointment:
                  team === 'Conversion' && operation && d.appointment ? d.appointment : '',
              },
              key,
            )
          }
        }
        if (['query', 'requestEvidence'].includes(c.op) && r.org !== internal)
          make(
            'tasks',
            {
              org: r.org,
              name: 'Replace ' + d.document,
              caseId: r.id,
              owner: '',
              due: planned(now, 5),
              status: 'To do',
            },
            r.id + '_request_' + d.document,
          )
        if (c.op === 'upload' && r.org !== internal) {
          const task = await db.get('tasks', r.id + '_request_' + d.document)
          if (task) update('tasks', task, { status: 'Done' })
        }
        const notification = isMockDecision(c.op)
          ? d.appointment && (p.stage === 'Formal PCI' ? 'interviewBooking' : 'mock')
          : {
              outstanding: 'documents',
              requestEvidence: 'documents',
              unconditional: 'universityOffer',
              resit: 'interviewBooking',
              depositReview: 'financeRequest',
              notProceeding: 'decision',
              withdrawOffer: 'decision',
              query: 'documents',
              offer: 'offer',
              universityOffer: 'universityOffer',
              revise: 'offer',
              mock: 'mock',
              pci: !r.studentIntake && d.result === 'Passed' ? 'depositReminder' : 'pci',
              payment: 'payment',
              cas: 'cas',
              outcome: 'visa',
              travel: 'travel',
              enrol: ['Enrolled', 'Enrolment Done'].includes(p.stage) ? 'enrolled' : 'travel',
              reject: 'decision',
            }[c.op]
        const agentUpdate =
          org !== internal &&
          (['mock', 'requestMock', 'interviewRecorded'].includes(c.op) ||
            (c.op === 'upload' && stageDocuments.includes(d.document)))
        if (agentUpdate) {
          const title = c.op === 'upload' ? 'Uploaded ' + d.document : act.label
          for (const member of await db.find('members', 'org', internal)) {
            if (member.status === 'Active' && has(await identity(db, member.email), 'admissions'))
              make('staffNotices', {
                org: internal,
                recipient: member.email,
                sender: actor,
                name: title + ' · ' + r.name,
                text: [r.id, actor, d.appointment, d.timezone, d.notes, d.file?.name]
                  .filter(Boolean)
                  .join(' · '),
                delivered: now,
                readAt: null,
                caseId: r.id,
              })
          }
        }
        if (notification) {
          const detail = [
            c.op === 'outstanding' ? d.notes : '',
            d.document,
            d.reason,
            d.appointment,
            d.timezone,
            d.conditions,
            d.mockResult,
            d.result,
          ]
            .filter(Boolean)
            .join(' · ')
          for (const recipient of [
            r,
            ...(r.org !== internal ? [await db.get('agencies', r.org)] : []),
          ].filter(Boolean)) {
            const agencyRecipient = recipient.id !== r.id
            if (agencyRecipient && recipient.status !== 'Active') continue
            for (const channel of ['Email', 'WhatsApp'].filter(
              (ch) =>
                recipient.preference?.includes(ch) &&
                (ch === 'Email' ? recipient.email : recipient.whatsapp || recipient.phone),
            ))
              make('messages', {
                org: r.org,
                actor,
                name: recipient.name,
                category: notification,
                reference: r.id,
                channel,
                destination:
                  channel === 'Email' ? recipient.email : recipient.whatsapp || recipient.phone,
                recipientType: agencyRecipient ? 'agencies' : 'cases',
                recipientId: recipient.id,
                agencyRecipient,
                shared: false,
                direction: 'Outgoing',
                status: 'Draft',
                ...renderMessage(notification, recipient.name, r.id, detail),
              })
          }
        }
        if (['upload', 'query'].includes(c.op) && autoTasks[c.op] && !p.closed) {
          const [name, days] = autoTasks[c.op],
            key = r.id + '_' + c.op
          const existing = await db.get('tasks', key)
          if (!existing || existing.status === 'Done')
            make(
              'tasks',
              {
                name,
                org: internal,
                owner: p.owner || r.owner || '',
                caseId: r.id,
                due: planned(now, days),
                status: 'To do',
              },
              key,
            )
        }

        if (c.op === 'submit') {
          const recipients = [{ ...r, shared: false }]
          if (r.org !== internal) {
            const agency = await db.get('agencies', r.org)
            if (agency) recipients.push({ ...agency, shared: true })
          }
          for (const recipient of recipients) {
            const channel = recipient.preference?.includes('Email') ? 'Email' : 'WhatsApp'
            make('messages', {
              org: r.org,
              name: recipient.name,
              destination:
                channel === 'Email' ? recipient.email : recipient.whatsapp || recipient.phone || '',
              channel,
              recipientType: recipient.shared ? 'agencies' : 'cases',
              recipientId: recipient.id,
              category: 'acknowledgement',
              reference: r.id,
              ...renderMessage('acknowledgement', recipient.name, r.id),
              status: recipient.preference?.includes(channel) ? 'Queued' : 'Suppressed',
              actor,
              shared: recipient.shared,
              direction: 'Outgoing',
            })
          }
        }
      }
    } else if (type === 'leads') {
      if (['apply', 'convert', 'register', 'addUniversity'].includes(c.op)) {
        need(a, 'intake')
        must(appliedEnquiry(r), 'Select an enquiry with Applied status')
        const circumstances = validate(
          forms.cases.filter((f) => f.key === 'admissionsCircumstances'),
          input,
        )
        const ids = input.courseIds || (input.courseId ? [input.courseId] : [])
        must(
          Array.isArray(ids) &&
            ids.length &&
            ids.every((id) => typeof id === 'string' && id && !id.includes('/')) &&
            new Set(ids).size === ids.length,
          'Choose one or more distinct programmes',
        )
        let studentId = r.studentId || (r.caseId ? (await read('cases', r.caseId)).studentId : '')
        const linked = await db.find('cases', 'leadId', r.id)
        must(
          !linked.some((app) => !app.disposed && ids.includes(app.courseId)),
          'This programme already has an application',
        )
        const profile = Object.fromEntries(
          forms.leads
            .filter((f) => f.key in r && !['next', 'due'].includes(f.key))
            .map((f) => [f.key, r[f.key]]),
        )
        const caseIds = linked.filter((app) => !app.disposed).map((app) => app.id)
        for (const courseId of ids) {
          const application = await newCase(
            { ...profile, ...circumstances, courseId, studentId },
            r.org === internal ? 'Direct' : 'Agency',
            r.org,
            r,
          )
          result ||= application
          studentId = application.studentId
          caseIds.push(application.id)
        }
        update(type, r, {
          studentId,
          caseIds,
          caseId: r.caseId || result.id,
          registeredAt: r.registeredAt || now,
          status: 'Applied',
          history: [
            ...r.history,
            event('Applications added', {
              programmes: ids,
            }),
          ],
        })
        for (const task of await db.find('tasks', 'leadId', r.id))
          if (task.status !== 'Done' && task.name.startsWith('Follow up:'))
            update('tasks', task, { status: 'Done' })
      } else {
        need(a, 'leads')
        must(
          c.op === 'status' &&
            (!r.caseId || (r.status === 'Application drafted' && input.status === 'Applied')) &&
            !r.closed,
          'Enquiry is closed or linked',
        )
        must(
          ['Contacted', 'Counselling in progress', 'Ready to apply', 'Applied', 'Closed'].includes(
            input.status,
          ),
          'Invalid lead stage',
        )
        must(input.status !== 'Closed' || input.reason, 'Enter a closure reason')
        for (const task of await db.find('tasks', 'leadId', r.id)) {
          if (task.status !== 'Done' && task.name.startsWith('Follow up:'))
            update('tasks', task, {
              due: input.due || r.due,
              status: ['Closed', 'Applied'].includes(input.status) ? 'Done' : task.status,
            })
        }
        result = update(type, r, {
          status: input.status,
          next: input.next || r.next,
          due: input.due || r.due,
          reason: input.reason || '',
          ...(input.status === 'Closed' ? { closed: now } : {}),
          history: [...r.history, event(input.status, { notes: input.reason || input.next || '' })],
        })
      }
    } else if (type === 'messages') {
      need(a, 'messages')
      if (c.op === 'archiveNotice') {
        must(
          org === internal &&
            has(a, 'access') &&
            r.channel === 'Portal' &&
            r.status === 'Published',
        )
        result = update(type, r, { status: 'Archived' })
      } else if (c.op === 'queueDraft') {
        must(org === internal && r.status === 'Draft')
        const app = await read('cases', r.reference),
          recipient = r.agencyRecipient ? await db.get('agencies', app.org) : app
        must(
          recipient &&
            (!r.agencyRecipient || recipient.status === 'Active') &&
            recipient.preference?.includes(r.channel),
          'Recipient has opted out or is blocked',
        )
        const destination =
          r.channel === 'Email' ? recipient.email : recipient.whatsapp || recipient.phone
        must(
          destination === r.destination,
          'Contact changed. Compose a new message with the current destination',
        )
        result = update(type, r, {
          status: 'Queued',
          shared: !!r.agencyRecipient,
          queuedBy: a.email,
        })
      } else if (c.op === 'noticeOpened') {
        must(isPartnerNotice(r))
        result =
          org === internal || a.actingAdmin || r.readBy?.includes(a.email)
            ? r
            : update(type, r, { readBy: [...(r.readBy || []), a.email] })
      } else if (c.op === 'read') {
        must(org !== internal && r.shared)
        result = update(type, r, { readBy: [...new Set([...(r.readBy || []), a.email])] })
      } else if (c.op === 'reply') {
        must(org !== internal && r.shared && input.text, 'Enter a reply')
        result = make(type, {
          org,
          actor,
          actorOrg: org,
          name: a.name,
          subject: 'Re: ' + (r.subject || 'Agency communication'),
          text: String(input.text).slice(0, 8000),
          category: r.category || 'agency',
          channel: 'Portal',
          direction: 'Incoming',
          status: 'Received',
          reference: r.reference || '',
          parent: r.id,
          shared: true,
          destination: 'Hallbridge',
        })
      } else if (c.op === 'resolve') {
        must(org === internal && r.category === 'concern' && input.notes)
        result = update(type, r, {
          resolution: 'Resolved',
          resolutionNotes: input.notes,
          resolvedBy: actor,
        })
      } else if (c.op === 'link') {
        must(org === internal && r.status === 'Unmatched')
        const ref = await read('cases', input.caseId)
        result = update(type, r, { reference: ref.id, org: ref.org, status: 'Received' })
      } else {
        must(c.op === 'retry' && r.status === 'Failed')
        must(visible(a, type, r), 'Message unavailable')
        const destination = input.destination || r.destination
        if (r.channel === 'Email')
          must(destination === r.destination, 'Compose a new message to change the email recipient')
        validate(
          [
            {
              key: 'destination',
              label: 'Destination',
              type: r.channel === 'Email' ? 'email' : 'tel',
              required: true,
            },
          ],
          { destination },
        )
        result = update(type, r, {
          status: 'Queued',
          destination,
          attempts: [...(r.attempts || []), event('Retry requested', { destination })],
        })
      }
    } else if (type === 'roles') {
      need(a, 'access')
      must((r.org === org || org === internal) && !r.preset && r.grants.every((p) => has(a, p)))
      const d = validate(forms.roles, input)
      must(d.grants.every((p) => has(a, p) && (r.org === internal || agencyRights.includes(p))))
      result = update(type, r, d)
    } else if (type === 'members') {
      need(a, 'access')
      must(a.email !== r.email, 'Use another administrator to change your access')
      const prior =
          (await db.get('roles', r.roleId)) ||
          (await db.get('roles', 'builtin_' + r.org + '_' + r.roleId)),
        priorGrants = prior?.grants || baseRoles.find((x) => x[0] === r.roleId)?.[2] || []
      must(
        priorGrants.every((p) => (a.delegableGrants || a.grants).includes(p)),
        'Account has permissions outside your authority',
      )
      if (c.op === 'resetCredential') {
        result = r
      } else if (c.op === 'changeRole') {
        const role =
            (await db.get('roles', input.roleId)) ||
            (await db.get('roles', 'builtin_' + r.org + '_' + input.roleId)),
          base = baseRoles.find((x) => x[0] === input.roleId)
        must(
          role
            ? role.org === r.org
            : base && ['agent', 'partner'].includes(base[0]) === (r.org !== internal),
        )
        must((role?.grants || base[2]).every((p) => (a.delegableGrants || a.grants).includes(p)))
        result = update(type, r, { roleId: input.roleId })
      } else {
        must(['Active', 'Disabled'].includes(input.status))
        result = update(type, r, { status: input.status })
      }
    } else if (type === 'agencies') {
      if (c.op === 'inviteAdministrator') {
        must(org === internal && has(a, 'agencies') && has(a, 'access'))
        must(
          ['In review', 'Active'].includes(r.status),
          'Review this agency’s status before inviting a contact',
        )
        const email = norm(r.email)
        must(email && r.contact, 'Add a named contact and invitation email first')
        must(
          !(await db.get('members', email)),
          'This contact already has a workspace account. Review Team members.',
        )
        const reason = validate(
          [{ key: 'reason', label: 'Decision reason', type: 'textarea', required: true }],
          input,
        ).reason
        result = update(type, r, { status: 'Active', reason, authorisedBy: actor, effective: now })
        await command(
          db,
          a,
          {
            type: 'members',
            op: 'create',
            data: { org: r.id, email, name: r.contact, roleId: 'partner' },
          },
          now,
          id,
        )
      } else if (c.op === 'editProfile') {
        need(a, 'agencies')
        must(org === internal)
        const d = validate(forms.agencies, input)
        result = update(type, r, {
          ...d,
          history: [...(r.history || []), event('Profile updated', d.file ? { file: d.file } : {})],
        })
      } else if (c.op === 'permissions') {
        need(a, 'agencies')
        must(
          org === internal &&
            Array.isArray(input.grants) &&
            input.grants.every((p) => agencyRights.includes(p)),
        )
        result = update(type, r, { allowedRights: input.grants })
      } else {
        need(a, 'agencies')
        must(
          org === internal &&
            ['Active', 'Blocked', 'Declined'].includes(input.status) &&
            input.reason,
          'Enter the decision and reason',
        )
        result = update(type, r, {
          status: input.status,
          reason: input.reason,
          authorisedBy: actor,
          effective: now,
        })
      }
    } else if (type === 'tasks' && c.op === 'perform') {
      need(a, 'tasks')
      must(
        org === internal &&
          r.org === internal &&
          r.operation &&
          r.workflowJob &&
          r.status !== 'Done',
        'Select an active workflow task',
      )
      must(
        !r.owner || r.owner === a.email || has(a, 'assign'),
        'This task belongs to another officer',
      )
      const app = await read('cases', r.caseId)
      must(
        input.caseVersion && input.caseVersion === app.updated,
        'The application changed. Refresh and try again.',
      )
      must(
        currentJobs(app).some(
          ([name, , , , op]) =>
            op === r.operation &&
            (name === r.workflowJob || legacyMockTaskNames[app.stage]?.includes(r.workflowJob)),
        ),
        'The application has moved on',
      )
      await command(
        db,
        a,
        {
          type: 'cases',
          op: r.operation,
          id: app.id,
          version: input.caseVersion,
          data: input.values,
        },
        now,
        id,
      )
      return r.id
    } else if (type === 'tasks' && c.op === 'schedule') {
      need(a, 'tasks')
      const owner = await read('members', input.owner)
      must(owner.org === r.org && owner.status === 'Active')
      must(
        org !== internal || has(a, 'assign') || owner.email === a.email,
        'Assignment permission required',
      )
      must(/^\d{4}-\d{2}-\d{2}$/.test(input.due), 'Choose a due date')
      result = update(type, r, {
        owner: owner.email,
        due: input.due,
        notes: input.notes || r.notes || '',
      })
    } else if (type === 'tasks') {
      need(a, 'tasks')
      must(['To do', 'In progress', 'Done'].includes(input.status))
      if (r.workflowJob && r.operation)
        must(
          input.status !== 'Done' && r.status !== 'Done',
          'Complete this step on the linked application',
        )
      result = update(type, r, { status: input.status })
    } else if (type === 'schedules') {
      need(a, 'scheduleReports')
      must(org === internal && ['Active', 'Paused'].includes(input.status))
      result = update(type, r, { status: input.status })
    } else if (type === 'offerTemplates') {
      need(a, 'catalogue')
      result = update(type, r, validate(forms.offerTemplates, input))
    } else if (type === 'courses') {
      need(a, 'catalogue')
      if (c.op === 'edit') {
        const d = validate(forms.courses, input)
        if (r.status === 'Active') await checkCourse(d, r.id)
        const optional = Object.fromEntries(
          forms.courses
            .filter((f) => !f.required)
            .map((f) => [f.key, f.type === 'multi' ? [] : '']),
        )
        result = update(type, r, { ...optional, ...d })
      } else {
        must(['Active', 'Archived'].includes(input.status))
        if (input.status === 'Active') await checkCourse(r, r.id)
        result = update(type, r, { status: input.status })
      }
    } else if (hrTypes.includes(type)) {
      const self = r.employeeEmail === a.email,
        manager = r.manager === a.email,
        hr = hrCan(a, type),
        s = input.status
      if (type === 'payroll' && c.op === 'recalculate') {
        must(hr && r.status === 'Draft')
        const d = validate(forms.payroll, { ...input, employee: r.employee, month: r.month })
        await calculateSlip(d, await read('employees', r.employee))
        result = update(type, r, d)
      } else if (type === 'employees' && c.op === 'staffProfile') {
        must(hr)
        const fields = forms.employees.filter((f) =>
          ['department', 'country', 'team', 'location'].includes(f.key),
        )
        result = update(type, r, {
          country: '',
          team: '',
          location: '',
          ...validate(fields, input),
        })
      } else if (type === 'employees' && c.op === 'salary') {
        must(hr)
        const d = validate(salaryFields, input)
        result = update(type, r, { payHistory: [...(r.payHistory || []), d] })
      } else if (type === 'lifecycle' && c.op === 'settle') {
        must(
          hr && r.kind === 'Exit' && r.checklist.every((x) => x.done) && r.status !== 'Completed',
          'Complete all exit items first',
        )
        const d = validate(settlementFields, input)
        const emp = await read('employees', r.employee)
        const bonus = (await db.find('bonuses', 'employee', emp.id)).filter(
          (x) => x.status === 'Approved',
        )
        let bonusPay = 0
        for (const b of bonus) {
          const slip = await db.get('payroll', emp.id + '_' + b.month)
          if (!slip) {
            bonusPay += Number(b.amount)
            update('bonuses', b, { status: 'Paid in settlement' })
          }
        }
        result = update(type, r, {
          ...d,
          bonusPay,
          net: +d.salaryDue + +d.leave + bonusPay - d.recovery,
          status: 'Completed',
        })
        update('employees', emp, { status: 'Exited' })
        const member = await db.get('members', emp.email)
        if (member) update('members', member, { status: 'Disabled' })
      } else if (type === 'lifecycle' && c.op === 'check') {
        must((hr || self || manager) && r.status !== 'Completed')
        const list = r.checklist.map((x, i) =>
          i === Number(input.index) ? { ...x, done: !x.done } : x,
        )
        result = update(type, r, {
          checklist: list,
          status: list.every((x) => x.done)
            ? r.kind === 'Exit'
              ? 'Settlement due'
              : 'Completed'
            : 'Open',
        })
        if (result.status === 'Completed' && r.kind === 'Onboarding') {
          const emp = await read('employees', r.employee)
          update('employees', emp, { status: 'Active' })
        }
        if (result.status === 'Completed' && r.kind === 'Exit') {
          const emp = await read('employees', r.employee)
          update('employees', emp, { status: 'Exited' })
          const m = await db.get('members', emp.email)
          if (m) update('members', m, { status: 'Disabled' })
        }
      } else {
        const ok =
          type === 'payroll'
            ? hr &&
              ((r.status === 'Draft' && s === 'Approved') ||
                (r.status === 'Approved' && s === 'Paid'))
            : type === 'bonuses'
              ? hr && r.status === 'Proposed' && ['Approved', 'Declined'].includes(s)
              : type === 'warnings'
                ? (self && r.status === 'Active' && s === 'Acknowledged') ||
                  (hr && s === 'Withdrawn')
                : type === 'appraisals'
                  ? ((hr || self) && r.status === 'Self review' && s === 'Manager review') ||
                    ((hr || manager) && r.status === 'Manager review' && s === 'HR review') ||
                    (hr && r.status === 'HR review' && s === 'Completed')
                  : false
        must(ok, 'Action unavailable')
        if (type === 'bonuses' && s === 'Approved')
          must(
            !(await db.get('payroll', r.employee + '_' + r.month)),
            'Payroll is already calculated',
          )
        let review = { notes: String(input.notes || '') }
        if (type === 'appraisals') {
          review = validate(s === 'Completed' ? finalReviewFields : reviewFields, input)
          must(
            ['delivery', 'quality', 'collaboration'].every(
              (k) => Number.isInteger(+review[k]) && +review[k] >= 1 && +review[k] <= 5,
            ),
            'Ratings must be between one and five',
          )
          review.score =
            Math.round(
              (+review.delivery * 0.5 + +review.quality * 0.3 + +review.collaboration * 0.2) * 100,
            ) / 100
          if (s === 'Completed' && +review.increment > 0) {
            const emp = await read('employees', r.employee),
              pay = effectivePay(emp, review.effective.slice(0, 7)),
              factor = 1 + review.increment / 100
            update('employees', emp, {
              payHistory: [
                ...(emp.payHistory || []),
                {
                  effective: review.effective,
                  reason: 'Appraisal ' + r.cycle,
                  basic: Math.round(pay.basic * factor),
                  hra: Math.round(pay.hra * factor),
                  special: Math.round(pay.special * factor),
                },
              ],
            })
          }
        }
        result = update(type, r, { status: s, history: [...(r.history || []), event(s, review)] })
        if (type === 'payroll' && s === 'Paid')
          for (const k of r.bonusIds) {
            const b = await read('bonuses', k)
            update('bonuses', b, { status: 'Paid' })
          }
      }
    } else fail('Unsupported action')
  }
  must(result, 'Action unavailable')
  if (!a.actingAdmin)
    audit(
      type + ' · ' + (actions[c.op]?.label || c.op) + (input.status ? ' · ' + input.status : ''),
      result.id,
    )
  return result.id
}
