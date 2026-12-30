import { forms } from './forms.js'
import { catalogueTuition, currentJobs } from './postApplication.js'

export const mandatoryDocuments = ['Passport', 'CV', 'Mark sheet/Transcript']
export const ugEvidence = 'UG verification supporting document'
const requiredProfile = ['name', 'passportNumber', 'placeOfIssue', 'country', 'email']
const labels = {
  source: 'Application source',
  enquiryNotes: 'Student notes',
  campus: 'Preferred campus',
  intake: 'Preferred intake',
}
const profileKey = (key) =>
  ({
    campus: 'preferredCampus',
    intake: 'preferredIntake',
    next: 'followUpAction',
    due: 'followUpDate',
    owner: 'adviser',
  })[key] || key
export const studentFields = [
  ...forms.leads.map((f) => ({
    ...f,
    key: profileKey(f.key),
    label: labels[f.key] || f.label,
    required: requiredProfile.includes(f.key),
  })),
]
export const uidField = {
  key: 'universityStudentId',
  label: 'University Student ID',
  type: 'text',
  required: true,
}
export function currentUniversityId(record) {
  return (
    record.universityStudentId ||
    record.history?.findLast((e) => e.action === 'Log YSJ submission' && e.reference)?.reference ||
    ''
  )
}
export function universityIds(record) {
  const entries = (record.history || []).filter((e) => e.action === 'University UID added')
  const legacy = entries.length ? entries[0].previousUid : currentUniversityId(record)
  return legacy ? [{ uid: legacy }, ...entries] : entries
}
export function uidCourseIds(record) {
  return [
    ...new Set(
      [
        record.courseId,
        ...(record.history || [])
          .filter((e) => e.action === 'Course changed')
          .flatMap((e) => [e.fromCourseId, e.toCourseId]),
      ].filter(Boolean),
    ),
  ]
}
export const passportKey = (v) =>
  String(v || '')
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[\s-]/g, '')
export function programme(course) {
  return {
    courseId: course?.id || '',
    course: course?.name || '',
    university: course?.university || '',
    campus: course?.campus || '',
    intake: course?.intake || '',
    level: course?.level || '',
    tuitionPence: catalogueTuition(course?.internationalFee),
  }
}
export function mergedApplication(existing, lead) {
  if (existing?.disposed || existing?.studentIntake || (!existing && lead?.disposed)) return null
  const profile = Object.fromEntries(
    forms.leads.filter((f) => lead?.[f.key] != null).map((f) => [profileKey(f.key), lead[f.key]]),
  )
  const r = existing || {
    ...programme(null),
    id: 'HB-L-' + lead.id,
    studentId: lead.studentId || 'ST-L-' + lead.id,
    leadId: lead.id,
    org: lead.org,
    route: lead.org === 'hallbridge' ? 'Direct' : 'Agency',
    created: lead.created,
    updated: lead.updated || lead.created,
    createdBy: lead.createdBy || '',
    closed: lead.closed || null,
    hold: !!lead.hold,
    stage: lead.closed ? 'Not proceeding' : 'Draft',
    stageSince: lead.updated || lead.created,
    next: lead.next || 'Complete student details',
    owner: lead.owner || '',
    due: lead.due || '',
    history: lead.history || [],
    docs: {},
  }
  const docs = { ...r.docs }
  if (!docs[mandatoryDocuments[2]]) {
    const previous = [
      'UG transcript',
      'Class 12 marksheet',
      'Class 10 marksheet',
      'Interim undergraduate transcript',
      'PG transcript',
    ].map((k) => docs[k])
    const supplied =
      previous.find((d) => d?.status === 'Accepted' && d.versions?.length) ||
      previous.find((d) => d?.status === 'Uploaded' && d.versions?.length)
    if (supplied) docs[mandatoryDocuments[2]] = supplied
  }
  const seen = new Set((r.history || []).map((e) => JSON.stringify(e)))
  const prior = (lead?.history || []).filter((e) => !seen.has(JSON.stringify(e)))
  return {
    ...profile,
    ...r,
    history: prior.length
      ? [...prior, ...(r.history || [])].sort((a, b) =>
          String(a.at || '').localeCompare(String(b.at || '')),
        )
      : r.history || [],
    ...(r.stage === 'PCI failed' &&
    (r.history || []).filter((e) => e.action === 'Record formal PCI' && e.result === 'Failed')
      .length === 1
      ? { pciAttempts: 1, finalPciFailure: false }
      : {}),
    studentIntake: true,
    passportKey: passportKey(r.passportNumber || profile.passportNumber),
    passportNumber: r.passportNumber || profile.passportNumber || '',
    required: mandatoryDocuments,
    casRequired: [],
    docs,
  }
}
// Keep task IDs, owners and due dates when an existing step has an equivalent in the new journey.
export function reconcileStudentTasks(app, tasks, now) {
  if (!app.studentIntake || app.disposed) return []
  const open = tasks.filter((t) => t.workflowJob && t.status !== 'Done')
  const edits = []
  const jobs = currentJobs(app)
  for (const [name, team, , days, operation] of jobs) {
    if (open.some((t) => t.workflowJob === name && t.operation === operation)) continue
    const match = open.find((t) => t.operation === operation)
    const id = app.id + '_job_' + name
    const previous = tasks.find((t) => t.id === id)
    edits.push({
      ...previous,
      id,
      org: 'hallbridge',
      caseId: app.id,
      workflowJob: name,
      name,
      team,
      operation,
      owner: match?.owner || '',
      due: match?.due || new Date(Date.parse(now) + days * 86400000).toISOString().slice(0, 10),
      status: 'To do',
      created: previous?.created || now,
      updated: now,
      createdBy: previous?.createdBy || 'Hallbridge',
    })
  }
  for (const t of open) {
    if (
      !jobs.some(([name, , , , op]) => t.workflowJob === name && t.operation === op) &&
      !edits.some((e) => e.id === t.id)
    ) {
      edits.push({
        ...t,
        status: 'Done',
        updated: now,
        completionReason: 'Superseded by the updated student journey',
      })
    }
  }
  return edits
}
export function migrateSample(data) {
  const linked = new Set(data.cases.map((c) => c.leadId))
  const leads = new Map(data.leads.map((l) => [l.id, l]))
  data.cases = data.cases.map((c) => mergedApplication(c, leads.get(c.leadId)) || c)
  for (const l of data.leads)
    if (!linked.has(l.id) && !l.caseId) {
      const draft = mergedApplication(null, l)
      if (draft) data.cases.push(draft)
    }
  const cases = new Map(data.cases.filter((c) => c.leadId).map((c) => [c.leadId, c.id]))
  for (const task of data.tasks)
    if (!task.caseId && cases.has(task.leadId)) task.caseId = cases.get(task.leadId)
  const taskMap = new Map(data.tasks.map((t) => [t.id, t]))
  const now = new Date().toISOString()
  for (const app of data.cases)
    for (const t of reconcileStudentTasks(
      app,
      data.tasks.filter((t) => t.caseId === app.id),
      now,
    ))
      taskMap.set(t.id, t)
  data.tasks = [...taskMap.values()]
  data.studentMigration = true
}
