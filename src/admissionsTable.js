import { currentUniversityId, passportKey } from '../functions/lib/student.js'
import { paymentSummary, paidPence } from '../functions/lib/postApplication.js'
import { strToU8, zipSync } from 'fflate'

export const applicationColumns = {
  studentId: 'CRM Student ID',
  universityStudentId: 'University Student ID',
  name: 'Student Name',
  channel: 'Agent/Direct',
  course: 'Course',
  campus: 'Campus',
  intake: 'Intake',
  due: 'Due Date',
  status: 'Status',
  owner: 'Assigned To',
}
export const applicationExportColumns = {
  ...applicationColumns,
  placeOfIssue: 'Place of Issue',
  conditions: 'Conditions',
  conditionComments: 'Conditions and comments',
  pciResult: 'Formal PCI result',
  paidAmount: 'Paid amount (GBP)',
  paymentStatus: 'Payment status',
}
export function conditionComments(app) {
  const comments = (app?.history || []).flatMap((e) => {
    const comment =
      e.conditions ||
      (([
        'Confirm offer conditions met',
        'Ready for decision',
        'Place assessment on hold',
        'Request outstanding information',
      ].includes(e.action) ||
        e.document === 'Offer condition documents') &&
        (e.notes || e.reason))
    return comment ? [comment] : []
  })
  return [
    ...new Set(
      [
        ...comments,
        ...(app?.outstandingInfo || []),
        app?.docs?.['Offer condition documents']?.reason,
        app?.conditions,
      ].filter(Boolean),
    ),
  ].join('\n')
}
export const enquiryColumns = {
  name: 'Student Name',
  interest: 'Interested Course',
  campus: 'Campus',
  intake: 'Intake',
  next: 'Action Required',
  due: 'Due Date',
  status: 'Status',
  owner: 'Assigned To',
}

export function admissionsRows(type, rows, data) {
  const leads = new Map(data.leads.map((l) => [l.id, l]))
  const cases = new Map(data.cases.map((a) => [a.id, a]))
  const agencies = new Map(data.agencies.map((a) => [a.id, a.name]))
  const members = new Map(data.members.map((m) => [m.email, m.name]))
  const nextTask = new Map()
  for (const task of data.tasks) {
    if (
      task.caseId &&
      task.status !== 'Done' &&
      task.due &&
      (!nextTask.has(task.caseId) || task.due < nextTask.get(task.caseId).due)
    )
      nextTask.set(task.caseId, task)
  }
  const memberOrgs = new Map(data.members.map((m) => [m.email, m.org]))
  return rows.map((row) => {
    const app = type === 'tasks' ? cases.get(row.caseId) || leads.get(row.leadId) : row
    const lead = leads.get(app?.leadId)
    const agent =
      app?.agentEmail ??
      [app?.createdBy, lead?.owner].find((email) => email && memberOrgs.get(email) === app?.org)
    const next = type === 'cases' && !row.closed ? nextTask.get(row.id) : null
    return {
      ...row,
      country: app?.country || lead?.country,
      name: app?.name || '',
      taskName: type === 'tasks' ? row.name : '',
      studentId: app?.studentId,
      placeOfIssue: app?.placeOfIssue || lead?.placeOfIssue,
      universityStudentId: app && currentUniversityId(app),
      passportKey: app?.passportKey || passportKey(app?.passportNumber),
      leadId: app?.leadId || row.leadId,
      conditions:
        app?.conditions ||
        (app?.docs?.['Offer condition documents']?.status === 'Requested'
          ? app.docs['Offer condition documents'].reason
          : ''),
      conditionComments: conditionComments(app),
      paidAmount: app ? (paidPence(app) / 100).toFixed(2) : '',
      paymentStatus: app ? paymentSummary(app) : '',

      agentKey: agent || app?.org,
      channel: app
        ? app.route === 'Direct' || app.org === 'hallbridge'
          ? 'Direct'
          : [agent && (members.get(agent) || agent), agencies.get(app.org) || app.org]
              .filter(Boolean)
              .join(' · ')
        : '',
      status: row.stage || row.status,
      ownerName: members.get(row.owner) || row.owner || '',
      course: app?.course || app?.interest,
      intake: app?.intake,
      campus: app?.campus,
      due: row.due || next?.due || '',
      owner: row.owner || '',
    }
  })
}

// A row can link an older passport-only record to a newer CRM student ID.
export function studentExportRows(rows, columns) {
  const parents = rows.map((_, i) => i)
  const known = new Map()
  function root(i) {
    while (parents[i] !== i) {
      parents[i] = parents[parents[i]]
      i = parents[i]
    }
    return i
  }
  rows.forEach((row, i) => {
    for (const [type, value] of [
      ['student', row.studentId],
      ['passport', row.passportKey || passportKey(row.passportNumber)],
      ['lead', row.leadId],
      ['application', row.caseId || row.id],
    ]) {
      if (!value) continue
      const key = type + ':' + value
      if (known.has(key)) parents[root(i)] = root(known.get(key))
      else known.set(key, i)
    }
  })
  const groups = new Map()
  rows.forEach((row, i) => {
    const key = root(i)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  })
  return [...groups.values()].map((group) =>
    Object.fromEntries(
      columns.map((column) => {
        const values = [
          ...new Set(group.map((row) => row[column]).filter((v) => v != null && v !== '')),
        ]
        return [column, values.join('\n')]
      }),
    ),
  )
}

export function workbook(columns, rows) {
  const escape = (value) =>
    String(value ?? '')
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
  const records = [
    Object.values(columns),
    ...studentExportRows(
      rows,
      Object.keys(columns).map((k) => (k === 'owner' ? 'ownerName' : k)),
    ).map((row) => Object.values(row)),
  ]
  const sheet = records
    .map(
      (cells, i) =>
        '<row r="' +
        (i + 1) +
        '">' +
        cells
          .map(
            (v, j) =>
              '<c r="' +
              String.fromCharCode(65 + j) +
              (i + 1) +
              '" t="inlineStr"><is><t xml:space="preserve">' +
              escape(v) +
              '</t></is></c>',
          )
          .join('') +
        '</row>',
    )
    .join('')
  const ns = 'http://schemas.openxmlformats.org/'
  const relationships = (kind, target) =>
    '<Relationships xmlns="' +
    ns +
    'package/2006/relationships"><Relationship Id="rId1" Type="' +
    ns +
    'officeDocument/2006/relationships/' +
    kind +
    '" Target="' +
    target +
    '"/></Relationships>'
  const files = {
    '[Content_Types].xml':
      '<Types xmlns="' +
      ns +
      'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels': relationships('officeDocument', 'xl/workbook.xml'),
    'xl/workbook.xml':
      '<workbook xmlns="' +
      ns +
      'spreadsheetml/2006/main" xmlns:r="' +
      ns +
      'officeDocument/2006/relationships"><sheets><sheet name="Records" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': relationships('worksheet', 'worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml':
      '<worksheet xmlns="' +
      ns +
      'spreadsheetml/2006/main"><sheetData>' +
      sheet +
      '</sheetData></worksheet>',
  }
  return new Blob(
    [zipSync(Object.fromEntries(Object.entries(files).map(([key, v]) => [key, strToU8(v)])))],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  )
}
export function exportWorkbook(title, columns, rows) {
  const blob = workbook(columns, rows)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = title + '.xlsx'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}
