import {
  currentUniversityId,
  studentFields,
  ugEvidence,
  uidField,
  uidCourseIds,
  universityIds,
} from '../functions/lib/student.js'
import {
  applicationColumns,
  applicationExportColumns,
  enquiryColumns,
  admissionsRows,
  exportWorkbook,
} from './admissionsTable'
import { interviewStages } from '../functions/lib/postApplication'
import { isPartnerNotice } from '../functions/lib/noticeActivity.js'
import DocumentIntake from './DocumentIntake'
import { ApplicationPath, InterviewHandoff, StageMap } from './ApplicationPath'
import { overrideFields } from '../functions/lib/overrides.js'
import {
  hasOffer,
  availableDecision,
  money,
  paidPence,
  isPaymentReceipt,
  paidBand,
  paymentSummary,
  financeEvidence,
  teamFor,
} from '../functions/lib/postApplication.js'
import { appliedEnquiry } from '../functions/lib/enquiries.js'
import { Room as ApplicationChatRoom } from './AgencyChat'
import { chatAdmin } from '../functions/lib/engine.js'
import { nextStep, afterAction } from './nextStep'
import { studentHistory } from './studentHistory'
import CourseImport from './CourseImport'
import { ysjComputerScience } from './universityCourses'
import { JourneyBoard, AdmissionEstimate, StageThreads, transitionFields } from './Journey'
import {
  applicationDocuments,
  guidance,
  admissionsDocuments,
  visaDocuments,
  documentFields,
  sources,
} from '../functions/lib/documents'
import PayrollRun from './PayrollRun'
import { saveLetter } from './letters'
import { reviewFields, finalReviewFields, hrCan } from '../functions/lib/people.js'
import { sendPasswordResetEmail } from 'firebase/auth'
import { auth, demoMode, downloadApplicationFiles, upload, run, previewEmail } from './service'
import {
  salaryFields,
  settlementFields,
  holdFields,
  retentionDate,
  isStalled,
} from '../functions/lib/operations.js'
import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  CircleAlert,
  Plus,
  Search,
  FileText,
  Download,
  Send,
  ChevronRight,
  GraduationCap,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react'
import {
  stages,
  actions,
  agencyRights,
  baseRoles,
  field,
  categories,
  renderMessage,
  renderVerificationEmail,
  internal,
  rights,
} from '../functions/lib/catalog'
import { forms, hrTypes, titles } from '../functions/lib/forms'
import { useCRM, Avatar, Badge, CancelButton, Due, Empty, Modal, Tabs, date, human } from './ui'
import { present, today } from './context'
import { CaseTable, milestone } from './Dashboard'
import { download } from './service'
import { csv } from './Reports'
const f = field,
  sel = (k, n, opts) => f(k, n, 'select', opts)
export const singular = {
  schedules: 'report schedule',
  controls: 'stage control',
  offerTemplates: 'offer template',
  cases: 'application',
  leads: 'enquiry',
  tasks: 'task',
  agencies: 'agency',
  members: 'member',
  roles: 'role',
  courses: 'programme',
  employees: 'employee',
  attendance: 'attendance record',
  payroll: 'payslip',
  appraisals: 'appraisal',
  bonuses: 'bonus',
  warnings: 'warning',
  lifecycle: 'checklist',
  employeeDocs: 'employee document',
}
export const modulePages = {
  access: ['members', 'roles'],
  hr: hrTypes,
  config: ['courses', 'audit', 'retention'],
}
const columns = {
  schedules: ['name', 'report', 'email', 'cadence', 'nextRun', 'status'],
  controls: ['name', 'secondReview', 'evidence'],
  approvals: ['name', 'reference', 'requester', 'status'],
  offerTemplates: ['name', 'signatory', 'position'],
  flags: ['name', 'reference', 'status'],
  leads: ['name', 'interest', 'status', 'next', 'due'],
  tasks: ['name', 'owner', 'caseId', 'due', 'status'],
  agencies: ['name', 'city', 'contact', 'status'],
  members: ['name', 'email', 'org', 'roleId', 'status'],
  roles: ['name', 'org', 'grants'],
  courses: ['name', 'university', 'campus', 'level', 'intake', 'status'],
  messages: ['subject', 'name', 'channel', 'status', 'created'],
  audit: ['name', 'actor', 'preview', 'org', 'reference', 'created'],
  employees: ['name', 'position', 'department', 'status'],
  attendance: ['employeeName', 'date', 'status'],
  payroll: ['employeeName', 'month', 'gross', 'net', 'status'],
  appraisals: ['employeeName', 'cycle', 'status'],
  bonuses: ['employeeName', 'month', 'amount', 'status'],
  warnings: ['employeeName', 'level', 'reason', 'status'],
  lifecycle: ['employeeName', 'kind', 'date', 'status'],
  employeeDocs: ['name', 'employeeName', 'visibility', 'created'],
}
const heading = {
  preview: 'Acting as agent',
  caseId: 'Application',
  due: 'Due',
  roleId: 'Role',
  org: 'Workspace',
  employeeName: 'Employee',
  grants: 'Access',
  org: 'Workspace',
  next: 'Next action',
  nextRun: 'Next report',
  secondReview: 'Independent approval',
}
const descriptions = {
  employees: 'Everyone on the team, with their position and status.',
  attendance: 'Daily attendance and self check-ins.',
  payroll: 'Draft, approve and record monthly payslips.',
  appraisals: 'Self, manager and HR reviews by cycle.',
  bonuses: 'Proposed and approved bonus payments.',
  warnings: 'Formal warnings and acknowledgements.',
  lifecycle: 'Checklists for joiners and leavers.',
  employeeDocs: 'Private employee files and who can see them.',
  schedules: 'Reports emailed automatically to named recipients.',
  controls: 'Choose which steps need evidence or a second approval.',
  approvals: 'Requests waiting for an independent decision.',
  offerTemplates: 'Approved wording for draft offer letters.',
  flags: 'Possible duplicate students to confirm or dismiss.',
  cases: 'Track each application from submission through enrolment.',
  leads: 'Counselling, follow-ups and conversion for direct students.',
  tasks: 'Assignments and upcoming deadlines across your workspace.',
  agencies: 'Manage partner onboarding, access and relationships.',
  messages: 'Prepare email and WhatsApp communications and review the outbox.',
  courses: 'Available programmes, intakes and required evidence.',
  audit: 'A chronological record of actions across the workspace.',
  members: 'Manage accounts, invitations and workspace roles.',
  roles: 'Define what each team member can see and do.',
}
const pageSize = 50
export function RecordList({ type, initial = '', interviews = false }) {
  const { data, actor, allowed, create, open, form, command, compose, notify, listMemory } =
      useCRM(),
    memoryKey = interviews ? 'interviews' : type,
    saved = listMemory.current[memoryKey] || {},
    [courseImport, setCourseImport] = useState(false),
    [board, setBoard] = useState(saved.board || false),
    [query, Q] = useState(saved.query || ''),
    [filter, F] = useState(saved.filter ?? initial),
    [tab, T] = useState('Messages'),
    [facets, FAC] = useState(saved.facets || {}),
    [more, setMore] = useState(Object.values(saved.facets || {}).some(Boolean)),
    [limit, setLimit] = useState(saved.limit || pageSize),
    [template, K] = useState('acknowledgement'),
    [payRun, PR] = useState(false)
  useEffect(() => {
    listMemory.current[memoryKey] = { board, query, filter, facets, limit }
  }, [type, board, query, filter, facets, limit])
  const [sort, setSort] = useState(''),
    [descending, reverse] = useState(false),
    [selected, select] = useState([])
  const admissions = ['cases', 'tasks', 'leads'].includes(type)
  const headers = type === 'leads' ? enquiryColumns : applicationColumns
  const now = today(),
    special = {
      'Agent view': (r) => type === 'audit' && !!r.preview,
      Direct: (r) => r.route === 'Direct',
      Agent: (r) => r.route === 'Agency',
      Pending: (r) => r.status !== 'Done',
      Completed: (r) => r.status === 'Done',
      Stalled: (r) => isStalled(r),
      Offered: (r) => hasOffer(r),
      Unassigned: (r) => !r.owner && r.status !== 'Done',
      Overdue: (r) => r.status !== 'Done' && r.due && r.due < now,
      'Due today': (r) => r.status !== 'Done' && r.due === now,
      'My work': (r) => r.owner === actor.email && r.status !== 'Done',
    }
  const preview =
    type === 'messages' &&
    tab === 'Templates' &&
    (template === 'verifyEmail'
      ? renderVerificationEmail('Alex', 'Example agency', '#preview')
      : renderMessage(
          template,
          template === 'invitation' ? 'Alex' : 'Student',
          template === 'invitation' ? '' : 'HB-XXXXX',
          template === 'invitation' ? 'Workspace: Example agency\nRole: Agency adviser' : '',
        ))
  const source = interviews
    ? data.cases.filter((a) => interviewStages.includes(a.stage))
    : data[type] || []
  const raw = admissions ? admissionsRows(type, source, data) : source,
    rows = raw
      .filter((r) => {
        const search = [
          r.id,
          r.name,
          r.actor,
          r.preview,
          r.agentName,
          r.employeeName,
          r.email,
          r.course,
          r.university,
          r.programmeCode,
          r.subject,
          r.reference,
          r.owner,
          r.city,
          r.studentId,
          r.passportNumber,
          ...(type === 'cases' ? universityIds(r).map((entry) => entry.uid) : []),
          r.channel,
          r.campus,
          r.intake,
          r.interest,
          r.taskName,
          r.ownerName,
          r.next,
          r.status,
          r.country,
          r.due,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase())
        return (
          search &&
          Object.entries(facets).every(([k, v]) => !v || r[k] === v) &&
          (!filter ||
            (Object.hasOwn(special, filter) && special[filter](r)) ||
            r.stage === filter ||
            r.status === filter)
        )
      })
      .sort((a, b) =>
        sort
          ? (descending ? -1 : 1) *
            String(a[sort] || '').localeCompare(String(b[sort] || ''), undefined, { numeric: true })
          : type === 'tasks'
            ? (a.status === 'Done') - (b.status === 'Done') ||
              String(a.due || '9').localeCompare(String(b.due || '9'))
            : (b.updated || b.created).localeCompare(a.updated || a.created),
      )
  const canCreate =
    allowed(
      {
        schedules: 'scheduleReports',
        cases: 'intake',
        leads: 'leads',
        tasks: 'tasks',
        agencies: 'agencies',
        members: 'access',
        roles: 'access',
        courses: 'catalogue',
        controls: 'catalogue',
        offerTemplates: 'catalogue',
      }[type] || 'hr',
    ) ||
    (hrTypes.includes(type) && hrCan(actor, type)) ||
    (type === 'attendance' && allowed('self')) ||
    (['appraisals', 'bonuses', 'warnings'].includes(type) &&
      data.employees.some((e) => e.manager === actor.email))
  const opts = [...new Set(raw.map((r) => r.stage || r.status).filter(Boolean))]
  if (type === 'cases') opts.push('Direct', 'Agent', 'Unassigned', 'Offered', 'Stalled')
  if (type === 'tasks')
    opts.push('Pending', 'Completed', 'My work', 'Overdue', 'Due today', 'Unassigned')
  const views =
    type === 'cases'
      ? ['Direct', 'Agent', 'Unassigned', 'Stalled', 'Offered']
      : type === 'tasks'
        ? ['My work', 'Overdue', 'Due today', 'Unassigned']
        : type === 'leads'
          ? ['New', 'Ready to apply', 'Applied']
          : type === 'audit'
            ? ['Agent view']
            : []
  const tally = (view) =>
    raw.filter((r) => (special[view] ? special[view](r) : r.status === view)).length
  const facetKeys =
    {
      cases: ['course', 'intake', 'campus', 'route', 'channel', 'owner'],
      tasks: ['owner', 'due', 'campus', 'intake', 'channel', 'course'],
      leads: ['campus', 'intake', 'owner', 'interest'],
      attendance: ['employeeName', 'date'],
      payroll: ['month', 'employeeName'],
    }[type] || []
  const active = Object.entries(facets).filter(([, v]) => v),
    narrowed = !!(query || filter || active.length)
  const clear = () => {
    Q('')
    F('')
    FAC({})
  }
  const shown = rows.slice(0, limit)
  async function bankExport() {
    try {
      await run({ type: 'payroll', op: 'bankExport' })
      const eligible = rows.filter((r) => ['Approved', 'Paid'].includes(r.status))
      csv('payroll-bank-transfer', [
        ['Employee', 'Month', 'Account', 'IFSC', 'Net INR'],
        ...eligible.map((r) => {
          const emp = data.employees.find((e) => e.id === r.employee)
          return [r.employeeName, r.month, emp?.bank, emp?.ifsc, r.net]
        }),
      ])
      notify('Bank transfer file exported')
    } catch (e) {
      notify(e)
    }
  }
  const display = (k, v, r) =>
    k === 'grants' ? (
      v?.length + ' permissions'
    ) : k === 'status' ? (
      <Badge value={v} />
    ) : k === 'due' ? (
      <Due value={v} done={r?.status === 'Done' || (type === 'leads' && !!r?.closed)} />
    ) : k === 'org' ? (
      v === internal ? (
        'Hallbridge'
      ) : (
        data.agencies.find((g) => g.id === v)?.name || v
      )
    ) : k === 'owner' ? (
      data.members.find((m) => m.id === v)?.name || v
    ) : k === 'roleId' ? (
      baseRoles.find((x) => x[0] === v)?.[1] || data.roles.find((r) => r.id === v)?.name || v
    ) : type === 'audit' && k === 'created' ? (
      new Date(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'long' })
    ) : type === 'audit' && k === 'actor' && r.preview ? (
      <>
        {v}
        <small>{r.email}</small>
      </>
    ) : ['created', 'updated', 'date', 'nextRun'].includes(k) ? (
      date(v)
    ) : (
      v
    )
  return (
    <>
      <div className="pagehead">
        <div>
          <div className="eyebrow">
            {hrTypes.includes(type)
              ? 'People operations'
              : type === 'members' || type === 'roles'
                ? 'Administration'
                : 'Workspace'}
          </div>
          <h1>
            {interviews
              ? 'Pre-CAS Interview'
              : type === 'agencies' && actor.org !== internal
                ? 'My agency'
                : titles[type]}
            <span>.</span>
          </h1>
          <p>
            {type === 'agencies' && actor.org !== internal
              ? 'View your agency profile and manage its team.'
              : descriptions[type] ||
                'Manage ' + titles[type].toLowerCase() + ' in your workspace.'}
          </p>
        </div>
        <div className="headact">
          {canCreate && forms[type] && (
            <button className="primary" onClick={() => create(type)}>
              <Plus size={17} />
              {type === 'members' ? 'Invite member' : 'New ' + singular[type]}
            </button>
          )}
          {type === 'courses' && allowed('catalogue') && (
            <button className="secondary" onClick={() => setCourseImport(true)}>
              Bulk upload courses
            </button>
          )}
          {type === 'courses' && allowed('catalogue') && (
            <button
              className="secondary"
              onClick={() =>
                form({
                  title: 'Add York St John course',
                  kicker: 'University catalogue',
                  fields: forms.courses,
                  initial: {
                    ...ysjComputerScience,
                    intake: 'February 2027',
                    internationalFee: 'GBP 11,800 for February 2027 entry, without placement',
                  },
                  save: async (d) => {
                    const id = await command('courses', 'create', d)
                    open('courses', id)
                  },
                })
              }
            >
              Use YSJ Computer Science MSc
            </button>
          )}
          {type === 'payroll' && hrCan(actor, type) && (
            <button className="secondary" onClick={() => PR(true)}>
              Prepare payroll run
            </button>
          )}
          {type === 'payroll' && hrCan(actor, type) && (
            <button className="secondary" onClick={bankExport}>
              <Download size={15} />
              Bank transfer CSV
            </button>
          )}
          {type === 'messages' && (
            <button className="primary" onClick={() => compose()}>
              <Send size={16} />
              Compose message
            </button>
          )}
        </div>
      </div>
      {courseImport && <CourseImport close={() => setCourseImport(false)} />}
      {payRun && <PayrollRun close={() => PR(false)} />}
      {type === 'messages' && (
        <div className="tabs">
          {['Messages', 'Templates'].map((t) => (
            <button
              className={t === tab ? 'on' : ''}
              aria-pressed={t === tab}
              key={t}
              onClick={() => T(t)}
            >
              {t}
            </button>
          ))}
          {actor.org === internal && (
            <button
              className="tabaction"
              onClick={() =>
                form({
                  title: 'Log incoming message',
                  fields: [
                    f('name', 'Sender'),
                    f('destination', 'Sender email or WhatsApp number'),
                    f('receivedBy', 'Receiving inbox or WhatsApp number'),
                    f('file', 'Attachment', 'file', null, false),
                    sel('channel', 'Channel', ['Email', 'WhatsApp']),
                    f('text', 'Message', 'textarea'),
                  ],
                  save: (d) => command(type, 'incoming', d),
                })
              }
            >
              Log incoming message
            </button>
          )}
        </div>
      )}
      {type === 'members' && (
        <details className="card pad helpcard">
          <summary>How to invite a colleague</summary>
          <ol>
            <li>
              {actor.org === internal
                ? 'From Partner agencies, open the agency and approve and invite its administrator. For additional colleagues, choose Invite agency member on the agency record. You can also choose a workspace here.'
                : 'Select Invite member. Your agency is selected automatically.'}
            </li>
            <li>
              Enter their name and individual work email, choose a role, then create the invitation.
              To define a custom role first, open Roles and select New role.
            </li>
            <li>
              Your colleague opens Activate my invitation, chooses a password, then opens Verify my
              email address in the second email. They can return here and select Check verification.
            </li>
          </ol>
          <p>
            Agency colleagues share their agency’s applications according to their role permissions.
            Each agency has a separate workspace.
          </p>
        </details>
      )}
      {type === 'messages' && tab === 'Templates' ? (
        <section className="card">
          <div className="cardhead">
            <h2>Communication templates</h2>
            <select value={template} onChange={(e) => K(e.target.value)}>
              <option value="verifyEmail">Verify your Hallbridge email</option>
              {Object.entries(categories).map(([k, [s]]) => (
                <option key={k} value={k}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <iframe
            className="preview"
            title="HTML email template"
            sandbox=""
            srcDoc={preview.html}
          />
          <div className="pad">
            <h3>
              {template === 'verifyEmail' ? 'Plain-text verification email' : 'WhatsApp message'}
            </h3>
            <p className="pre">{preview.text}</p>
          </div>
        </section>
      ) : (
        <section className="card listcard">
          {views.length > 0 && (
            <div className="viewchips" role="group" aria-label="Quick views">
              <button aria-pressed={!filter} onClick={() => F('')}>
                All <em>{raw.length}</em>
              </button>
              {views.map((view) => (
                <button
                  key={view}
                  className={view === 'Overdue' && tally(view) ? 'urgent' : ''}
                  aria-pressed={filter === view}
                  onClick={() => F(filter === view ? '' : view)}
                >
                  {view} <em>{tally(view)}</em>
                </button>
              ))}
            </div>
          )}
          <div className="toolbar">
            <label className="search">
              <Search size={17} />
              <input
                type="search"
                aria-label="Search records"
                placeholder={'Search ' + titles[type].toLowerCase() + '…'}
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
            </label>
            {admissions && (
              <>
                <select
                  aria-label="Sort records"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="">Default order</option>
                  {Object.entries(headers).map(([key, label]) => (
                    <option key={key} value={key === 'owner' ? 'ownerName' : key}>
                      Sort by {label}
                    </option>
                  ))}
                </select>
                {sort && (
                  <button onClick={() => reverse(!descending)}>
                    {descending ? 'Descending' : 'Ascending'}
                  </button>
                )}
                {allowed('export') && (
                  <button
                    className="secondary"
                    onClick={async () => {
                      try {
                        if (previewEmail) await run({ type, op: 'exportTable' })
                        exportWorkbook(
                          interviews ? 'Pre-CAS interviews' : titles[type],
                          type === 'leads' ? headers : applicationExportColumns,
                          rows,
                        )
                      } catch (e) {
                        notify(e)
                      }
                    }}
                  >
                    Export Excel
                  </button>
                )}
                {['tasks', 'cases'].includes(type) &&
                  actor.org === internal &&
                  allowed('assign') && (
                    <button
                      className="secondary"
                      disabled={!rows.some((r) => selected.includes(r.id))}
                      onClick={() => {
                        const chosen = rows.filter((r) => selected.includes(r.id))
                        if (type === 'tasks' && new Set(chosen.map((t) => t.org)).size > 1)
                          return notify(
                            new Error(
                              'Select tasks from one workspace to assign them to the same person.',
                            ),
                          )
                        const records = chosen.map(({ id, updated }) => ({ id, version: updated }))
                        form({
                          title: 'Assign ' + records.length + ' selected records',
                          fields:
                            type === 'cases'
                              ? actions.assign.fields
                              : [
                                  sel(
                                    'owner',
                                    'Assigned to',
                                    data.members
                                      .filter(
                                        (m) => m.org === chosen[0].org && m.status === 'Active',
                                      )
                                      .map((m) => [m.email, m.name]),
                                  ),
                                  f('due', 'Due date', 'date'),
                                ],
                          save: async (assignment) => {
                            await command(type, 'bulkAssign', { records, assignment })
                            select([])
                          },
                        })
                      }}
                    >
                      Assign selected
                    </button>
                  )}
              </>
            )}
            {opts.length > 0 && (
              <select
                aria-label="Filter records"
                value={filter}
                onChange={(e) => F(e.target.value)}
              >
                <option value="">All {type === 'cases' ? 'stages' : 'statuses'}</option>
                {[...new Set(opts)].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            )}
            {facetKeys.length > 0 && (
              <button
                className={'secondary filtertoggle' + (active.length ? ' on' : '')}
                aria-expanded={more}
                onClick={() => setMore(!more)}
              >
                <SlidersHorizontal size={15} />
                Filters{active.length > 0 && <em>{active.length}</em>}
              </button>
            )}
            {type === 'cases' && (
              <div className="segmented" role="group" aria-label="Layout">
                <button aria-pressed={!board} onClick={() => setBoard(false)}>
                  List
                </button>
                <button aria-pressed={board} onClick={() => setBoard(true)}>
                  Stage board
                </button>
              </div>
            )}
            <small role="status">
              {rows.length === raw.length
                ? rows.length + ' records'
                : rows.length + ' of ' + raw.length}
            </small>
          </div>
          {facetKeys.length > 0 && more && (
            <div className="facetbar">
              {facetKeys.map((k) => (
                <label key={k}>
                  {human(k)}
                  <select
                    aria-label={'Filter by ' + k}
                    value={facets[k] || ''}
                    onChange={(e) => FAC({ ...facets, [k]: e.target.value })}
                  >
                    <option value="">All</option>
                    {[...new Set(raw.map((r) => r[k]).filter(Boolean))].sort().map((v) => (
                      <option key={v} value={v}>
                        {present(k, v, data.members)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
          {narrowed && (
            <div className="filterstate">
              {[
                query && ['“' + query + '”', () => Q('')],
                filter && [filter, () => F('')],
                ...active.map(([k, v]) => [
                  human(k) + ' · ' + present(k, v, data.members),
                  () => FAC({ ...facets, [k]: '' }),
                ]),
              ]
                .filter(Boolean)
                .map(([name, remove]) => (
                  <button key={name} title="Remove this filter" onClick={remove}>
                    {name} <span aria-hidden="true">×</span>
                  </button>
                ))}
              <button className="link" onClick={clear}>
                Clear filters
              </button>
            </div>
          )}
          {admissions ? (
            type === 'cases' && board ? (
              <JourneyBoard rows={rows} />
            ) : (
              <CaseTable
                rows={shown}
                type={type}
                prepared
                selected={
                  ['cases', 'tasks'].includes(type) && actor.org === internal && allowed('assign')
                    ? selected
                    : null
                }
                toggle={(id) =>
                  select((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
                }
              />
            )
          ) : (
            <div className="tablewrap">
              <table className="recordtable">
                <thead>
                  <tr>
                    {columns[type].map((k) => (
                      <th key={k}>{heading[k] || human(k)}</th>
                    ))}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} onClick={() => open(type, r.id)}>
                      {columns[type].map((k, i) => (
                        <td key={k} data-label={heading[k] || human(k)} data-col={k}>
                          {i === 0 ? (
                            <button
                              className="rowbtn"
                              onClick={(e) => {
                                e.stopPropagation()
                                open(type, r.id)
                              }}
                            >
                              {display(k, r[k] || r.text || 'Record', r)}
                            </button>
                          ) : (
                            display(k, r[k], r) || '—'
                          )}
                        </td>
                      ))}
                      <td>
                        <ChevronRight size={15} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length === 0 && (
                <Empty text={narrowed ? undefined : 'Nothing here yet.'}>
                  {narrowed && (
                    <button className="secondary" onClick={clear}>
                      Show all records
                    </button>
                  )}
                </Empty>
              )}
            </div>
          )}
          {!board && rows.length > limit && (
            <div className="loadmore">
              <small>
                Showing {limit} of {rows.length}
              </small>
              <button className="secondary" onClick={() => setLimit(limit + pageSize)}>
                Show {Math.min(pageSize, rows.length - limit)} more
              </button>
            </div>
          )}
        </section>
      )}
    </>
  )
}
function Values({ r, omit = [] }) {
  const { data } = useCRM()
  return (
    <dl className="details">
      {Object.entries(r)
        .filter(
          ([k, v]) =>
            !omit.includes(k) &&
            !['org', 'id', 'updated', 'created', 'html', 'history'].includes(k) &&
            typeof v !== 'object' &&
            v != null &&
            v !== '',
        )
        .map(([k, v]) => (
          <div key={k}>
            <dt>{heading[k] || human(k)}</dt>
            <dd>{present(k, v, data.members)}</dd>
          </div>
        ))}
    </dl>
  )
}
// Shows what is known and names what is still missing, so gaps are easy to act on.
function StudentDetails({ r, edit }) {
  const keys = [
    'studentId',
    'email',
    'phone',
    'whatsapp',
    'nationality',
    'birthDate',
    'passportNumber',
    'placeOfIssue',
    'married',
    'currentEducation',
    'destination',
    'visaRefusal',
    'preference',
    'address',
    'city',
    'state',
    'country',
    'zipCode',
    'enquiryNotes',
  ]
  const missing = keys.filter((k) => !r[k])
  const editable = ['email', 'phone', 'whatsapp', 'city', 'state', 'preference']
  return (
    <section className="panel">
      <div className="panelhead">
        <h3>Student details</h3>
        <small>
          {keys.length - missing.length} of {keys.length} recorded
        </small>
      </div>
      <Values r={Object.fromEntries(keys.map((k) => [k, r[k]]))} />
      {missing.length > 0 && (
        <div className="missingline">
          <CircleAlert size={16} />
          <p>
            <b>Not recorded</b> {missing.map(human).join(', ')}
          </p>
          {edit && missing.some((k) => editable.includes(k)) && (
            <button className="link" onClick={edit}>
              Add details
            </button>
          )}
        </div>
      )}
    </section>
  )
}
export function Record({ type, id, close, initialTab = 'Overview' }) {
  const { data, actor, allowed, form, command, compose, notify, open, refresh, create } = useCRM(),
    [tab, T] = useState(initialTab),
    [packing, setPacking] = useState(false)
  const r = data[type]?.find((x) => x.id === id)
  const openedNotice = useRef('')
  const noticeId = type === 'messages' && isPartnerNotice(r) ? id : ''
  useEffect(() => {
    if (!noticeId || openedNotice.current === noticeId) return
    openedNotice.current = noticeId
    run({ type: 'messages', op: 'noticeOpened', id: noticeId }).then(refresh).catch(notify)
  }, [noticeId, refresh, notify])
  if (!r) return null
  const agencyTeam =
    type === 'agencies' && allowed('access') ? data.members.filter((m) => m.org === r.id) : []
  const contactAccount =
    type === 'agencies' && allowed('access') ? data.members.find((m) => m.email === r.email) : null
  const act = (op, fields = [], label = human(op), initial = {}, submit) =>
    form({
      title: label,
      groups:
        type === 'leads' && op === 'status' && fields.length
          ? [
              ['Enquiry update', ['status', 'reason']],
              ['Next follow-up', ['next', 'due']],
            ]
          : type === 'cases' && op === 'editDraft'
            ? [
                [
                  'Student details',
                  ['name', 'email', 'phone', 'whatsapp', 'state', 'city', 'preference'],
                ],
                ['Programme and requirements', ['courseId', 'admissionsCircumstances']],
              ]
            : undefined,
      kicker: r.name || id,
      fields,
      initial,
      submit,
      nextHint:
        type === 'cases' && actions[op]
          ? (v) =>
              data.controls.some((c) => c.operation === op && c.secondReview === 'Required')
                ? 'A different authorised officer reviews the request before the stage changes.'
                : afterAction(op, r, v)
          : type === 'leads' && op === 'status'
            ? (values) =>
                values.status === 'Ready to apply'
                  ? 'Once the student registers, open Applications → New application and select Process a ready enquiry.'
                  : values.status === 'Applied'
                    ? 'After saving, choose Start application here to select a programme and upload documents.'
                    : 'Record the conversation and the next follow-up.'
            : undefined,
      save: (d) => command(type, op, d, r),
    })
  const status = (s, fields = []) => act('status', fields, s, { status: s }, s)
  const btn = (label, fn) => (
    <button className="secondary" key={label} onClick={fn}>
      {label}
    </button>
  )
  const operations = new Map()
  const choices = []
  let leadAction
  function add(label, fn, op = '') {
    if (
      type === 'leads' &&
      [
        'Update enquiry',
        'Mark as Applied',
        'Start application',
        'Add university application',
      ].includes(label)
    ) {
      if (!leadAction || label !== 'Update enquiry') {
        if (leadAction) choices.push(leadAction)
        leadAction = { label, fn, op }
        return
      }
    }
    choices.push({ label, fn, op })
  }
  if (chatAdmin(actor) && type === 'cases' && !r.disposed) {
    add('Transfer application', () =>
      act(
        'transfer',
        [
          sel(
            'target',
            'Assign application to',
            [
              [internal, 'Direct'],
              ...data.agencies
                .filter((g) => g.status === 'Active')
                .flatMap((g) => [
                  [g.id, g.name],
                  ...data.members
                    .filter(
                      (m) => m.status === 'Active' && m.org === g.id && m.email !== r.agentEmail,
                    )
                    .map((m) => ['member:' + m.email, m.name + ' · ' + g.name]),
                ]),
            ].filter(([id]) => id !== r.org),
          ),
          f('reason', 'Reason', 'textarea'),
          f('file', 'Supporting evidence', 'file'),
        ],
        'Transfer application',
      ),
    )
  }
  if (chatAdmin(actor) && ['members', 'agencies'].includes(type)) {
    const agents = data.members.filter(
      (m) => m.org !== internal && (type === 'members' ? m.id === r.id : m.org === r.id),
    )
    for (const agent of agents)
      add('View as Agent · ' + agent.name, () => {
        const url = new URL(location.href)
        url.searchParams.set('preview', agent.email)
        url.hash = 'home'
        location.assign(url)
      })
  }
  if (actor.superAdmin && !r.disposed && ['cases', 'leads'].includes(type)) {
    const label = type === 'cases' ? 'Override application stage' : 'Override enquiry status'
    add(
      label,
      () =>
        act(
          'override',
          overrideFields(type).map((field) =>
            field.key === 'target'
              ? {
                  ...field,
                  options: field.options.filter((option) => option !== (r.stage || r.status)),
                }
              : field,
          ),
          label,
          {},
          'Apply override',
        ),
      'override',
    )
  }
  const files = new Map()
  if (type === 'cases' && tab === 'Documents') {
    for (const entry of [
      ...Object.values(r.docs || {}).flatMap((doc) => doc.versions || []),
      ...(r.history || []),
    ]) {
      if (entry.file?.path) files.set(entry.file.path, entry.file)
    }
  }
  async function downloadAll() {
    setPacking(true)
    try {
      await downloadApplicationFiles(r, [...files.values()])
    } catch (error) {
      notify(error)
    } finally {
      setPacking(false)
    }
  }
  function dl(file) {
    download(type, id, file).catch((e) => notify(e))
  }
  if (type === 'cases' && allowed('offer') && data.offerTemplates.length)
    add('Prepare offer draft', () =>
      form({
        title: 'Prepare offer draft',
        fields: [
          sel(
            'template',
            'Letter template',
            data.offerTemplates.map((t) => [t.id, t.name]),
          ),
          f('conditions', 'Conditions', 'textarea'),
        ],
        submit: 'Download draft',
        save: async (d) => {
          await command(type, 'draftLetter', {}, r)
          saveLetter(
            data.offerTemplates.find((t) => t.id === d.template),
            r,
            d.conditions,
          )
        },
      }),
    )
  if (
    type === 'cases' &&
    !r.studentIntake &&
    ['Draft', 'Application Received'].includes(r.stage) &&
    allowed('intake')
  )
    add(
      'Edit draft',
      () =>
        act(
          'editDraft',
          forms.cases.filter((f) => f.key !== 'studentId'),
          'Edit draft',
          r,
        ),
      'editDraft',
    )
  if (['leads', 'cases'].includes(type) && r.closed && !r.disposed && allowed('retention')) {
    add(r.hold ? 'Release hold' : 'Place on hold', () =>
      act(r.hold ? 'release' : 'hold', holdFields, r.hold ? 'Release hold' : 'Place on hold'),
    )
    const policy = data.policies[0]
    if (
      policy &&
      !r.hold &&
      retentionDate(r.closed, policy.years) <= new Date().toISOString().slice(0, 10)
    )
      add('Anonymise permanently', () =>
        act(
          'dispose',
          holdFields,
          'Permanently anonymise record and remove evidence',
          {},
          'Confirm permanent disposal',
        ),
      )
  }
  if (type === 'flags' && r.status === 'Open') {
    add('Link student identity', () =>
      act('match', [sel('related', 'Previous application', r.related)], 'Confirm student identity'),
    )
    add('Dismiss match', () => act('dismiss', [], 'Dismiss match'))
  }
  if (type === 'cases' && !r.disposed)
    for (const [op, a] of Object.entries(actions)) {
      if (
        (op !== 'note' || actor.org === internal) &&
        allowed(a.right) &&
        availableDecision(r, op) &&
        (!a.from || a.from.includes(r.stage))
      ) {
        const ctrl = data.controls.find(
            (x) => x.operation === (op === 'paymentStatus' ? 'payment' : op),
          ),
          fields =
            ctrl?.evidence === 'Required' && !a.fields.some((f) => f.key === 'file')
              ? [...a.fields, f('file', 'Supporting evidence', 'file')]
              : a.fields,
          label = ctrl?.secondReview === 'Required' ? 'Request approval · ' + a.label : a.label
        const receipt = op === 'paymentStatus' && r.history?.findLast(isPaymentReceipt)
        const perform = () =>
          act(
            op,
            transitionFields(
              documentFields(fields, r, op),
              actor.org === internal && op !== 'note' && !!a.from,
              allowed('assign'),
            ),
            label,
            {
              ...(op === 'ysj' ? { universityStudentId: currentUniversityId(r) } : {}),
              ...(receipt
                ? {
                    reference: receipt.reference,
                    amount: receipt.amount,
                    date: receipt.date,
                    paymentStatus: paidBand(r) || r.paymentStatus,
                  }
                : {}),
              timezone: 'Asia/Kolkata',
              currency: 'GBP',
              tuition: r.tuitionPence ? r.tuitionPence / 100 : '',
              visaCircumstances: r.visaCircumstances || [],
            },
            label,
          )
        operations.set(op, perform)
        add(label, perform, op)
      }
    }
  if (type === 'leads' && allowed('leads') && !r.caseId && r.status !== 'Closed') {
    add('Update enquiry', () =>
      act(
        'status',
        [
          sel('status', 'Enquiry stage', [
            'Contacted',
            'Counselling in progress',
            'Ready to apply',
            'Applied',
            'Closed',
          ]),
          f('next', 'Next action'),
          f('due', 'Follow-up', 'date'),
          f('reason', 'Notes or closure reason', 'textarea'),
        ],
        'Update enquiry',
        { status: r.status, next: r.next, due: r.due },
      ),
    )
  }
  if (
    type === 'leads' &&
    allowed('leads') &&
    r.status === 'Application drafted' &&
    !r.closed &&
    !r.disposed
  )
    add('Mark as Applied', () =>
      act('status', [], 'Mark enquiry as Applied', { status: 'Applied' }, 'Mark as Applied'),
    )
  const applicationLead =
    type === 'leads' ? r : type === 'cases' ? data.leads.find((l) => l.id === r.leadId) : null
  if (type === 'leads' && allowed('intake') && appliedEnquiry(applicationLead) && !r.disposed)
    add(
      applicationLead.caseId ? 'Add university application' : 'Start application',
      () => create('cases', applicationLead.id),
      'another',
    )
  if (['cases', 'leads', 'agencies'].includes(type) && allowed('messages'))
    add('Compose message', () => compose(type, r), 'message')
  if (
    type === 'agencies' &&
    actor.org === internal &&
    allowed('agencies') &&
    allowed('access') &&
    ['In review', 'Active'].includes(r.status) &&
    !contactAccount
  ) {
    const label =
      r.status === 'Active' ? 'Invite agency administrator' : 'Approve and invite administrator'
    add(label, () =>
      form({
        title: label,
        kicker: r.name,
        fields: [f('reason', 'Decision reason', 'textarea')],
        nextHint:
          'Send an activation email to ' +
          r.email +
          ' for ' +
          r.contact +
          ' to manage this agency.',
        submit: label,
        save: (d) => command(type, 'inviteAdministrator', d, r),
      }),
    )
  }
  if (type === 'agencies' && allowed('agencies'))
    for (const s of ['Active', 'Blocked', 'Declined'].filter((x) => x !== r.status))
      add(s === 'Active' ? 'Approve or reinstate' : s, () =>
        status(s, [f('reason', 'Decision reason', 'textarea')]),
      )
  if (type === 'agencies' && allowed('agencies'))
    add('Edit agency profile', () => act('editProfile', forms.agencies, 'Edit agency profile', r))
  if (type === 'agencies' && allowed('agencies'))
    add('Agency permissions', () =>
      act(
        'permissions',
        [f('grants', 'Enabled agency permissions', 'multi', agencyRights)],
        'Agency permissions',
        { grants: r.allowedRights || agencyRights },
      ),
    )
  if (
    type === 'approvals' &&
    allowed('approve') &&
    r.status === 'Pending' &&
    r.requester !== actor.email
  ) {
    for (const op of ['approve', 'decline'])
      add(human(op) + ' request', () =>
        act(op, [f('notes', 'Review notes', 'textarea')], human(op) + ' request'),
      )
  }
  if (type === 'schedules' && allowed('scheduleReports'))
    add(r.status === 'Active' ? 'Pause schedule' : 'Resume schedule', () =>
      status(r.status === 'Active' ? 'Paused' : 'Active'),
    )
  if (type === 'offerTemplates' && allowed('catalogue'))
    add('Edit template', () => act('edit', forms.offerTemplates, 'Edit offer template', r))
  if (type === 'employees' && hrCan(actor, type))
    add('Edit staff profile', () =>
      act(
        'staffProfile',
        forms.employees.filter((f) =>
          ['department', 'country', 'team', 'location'].includes(f.key),
        ),
        'Edit staff profile',
        r,
      ),
    )
  if (type === 'employees' && hrCan(actor, type))
    add('Revise salary', () => act('salary', salaryFields, 'Salary revision'))
  if (
    type === 'lifecycle' &&
    hrCan(actor, type) &&
    r.kind === 'Exit' &&
    r.status === 'Settlement due'
  )
    add('Complete settlement', () =>
      act('settle', settlementFields, 'Approve final settlement and end access'),
    )
  if (
    type === 'roles' &&
    allowed('access') &&
    r.preset !== 'administrator' &&
    (r.org === actor.org || actor.org === internal) &&
    r.grants.every((p) => allowed(p))
  )
    add('Edit permissions', () => act(r.preset ? 'preset' : 'edit', forms.roles, 'Edit role', r))
  if (type === 'members' && allowed('access') && r.email !== actor.email) {
    add('Request password reset', () =>
      form({
        title: 'Request password reset',
        kicker: r.email,
        fields: [],
        submit: demoMode() ? 'Record sample reset' : 'Send reset email',
        save: async () => {
          await command(type, 'resetCredential', {}, r)
          if (!demoMode()) await sendPasswordResetEmail(auth, r.email)
          notify(demoMode() ? 'Sample reset recorded' : 'Password reset email requested')
        },
      }),
    )
    add('Change role', () =>
      act('changeRole', [f('roleId', 'Role', 'role')], 'Change role', { org: r.org }),
    )
    add(r.status === 'Active' ? 'Disable account' : 'Activate account', () =>
      status(r.status === 'Active' ? 'Disabled' : 'Active'),
    )
  }
  if (type === 'courses' && allowed('catalogue'))
    add('Create another intake', () =>
      form({
        title: 'Create another intake',
        kicker: r.name,
        fields: forms.courses,
        initial: { ...r, intake: '', deadline: '', internationalFee: '', lastReviewed: '' },
        save: async (d) => {
          const id = await command('courses', 'create', d)
          open('courses', id)
        },
      }),
    )
  if (type === 'courses' && allowed('catalogue'))
    add('Edit programme and intake', () =>
      act('edit', forms.courses, 'Edit programme and intake', r),
    )
  if (type === 'courses' && allowed('catalogue'))
    add(r.status === 'Active' ? 'Archive programme' : 'Activate programme', () =>
      status(r.status === 'Active' ? 'Archived' : 'Active'),
    )
  if (
    type === 'tasks' &&
    r.operation &&
    r.status !== 'Done' &&
    (!r.owner || actor.email === r.owner || allowed('assign'))
  ) {
    const app = data.cases.find((x) => x.id === r.caseId),
      action = actions[r.operation]
    if (
      app &&
      action &&
      allowed(action.right) &&
      (!action.from || action.from.includes(app.stage)) &&
      availableDecision(app, r.operation)
    ) {
      const fields = documentFields(action.fields, app, r.operation),
        control = data.controls.find((c) => c.operation === r.operation)
      if (control?.evidence === 'Required' && !fields.some((x) => x.key === 'file'))
        fields.push(f('file', 'Supporting evidence', 'file'))
      add(action.label, () =>
        form({
          title: action.label,
          kicker: app.name,
          fields,
          initial: {
            timezone: 'Asia/Kolkata',
            currency: 'GBP',
            universityStudentId: currentUniversityId(app),
            tuition: app.tuitionPence ? app.tuitionPence / 100 : '',
          },
          save: (values) => command('tasks', 'perform', { caseVersion: app.updated, values }, r),
        }),
      )
    }
  }
  if (type === 'tasks')
    add('Assign or reschedule', () =>
      act(
        'schedule',
        [
          f('owner', 'Task owner', 'staff'),
          f('due', 'Due date', 'date'),
          f('notes', 'Notes', 'textarea', null, false),
        ],
        'Assign or reschedule',
        { ...r, owner: r.owner || actor.email },
      ),
    )
  if (type === 'tasks')
    for (const s of ['To do', 'In progress', 'Done'].filter(
      (x) =>
        x !== r.status && !(r.workflowJob && r.operation && (x === 'Done' || r.status === 'Done')),
    ))
      add(s, () => status(s))
  if (
    type === 'messages' &&
    actor.org === internal &&
    allowed('access') &&
    r.channel === 'Portal' &&
    r.status === 'Published'
  )
    add('Archive notice', () => act('archiveNotice', [], 'Archive notice'))
  if (type === 'messages' && actor.org !== internal && r.shared) {
    if (!isPartnerNotice(r) && !(r.readBy || []).includes(actor.email))
      add('Mark as read', () => act('read', [], 'Mark as read'))
    add('Reply to Hallbridge', () =>
      act('reply', [f('text', 'Reply', 'textarea')], 'Reply to Hallbridge'),
    )
  }
  if (type === 'messages' && r.status === 'Unmatched')
    add('Link to application', () =>
      act(
        'link',
        [
          sel(
            'caseId',
            'Application',
            data.cases.map((a) => a.id),
          ),
        ],
        'Link reply',
      ),
    )
  if (
    type === 'messages' &&
    actor.org === internal &&
    r.category === 'concern' &&
    r.resolution !== 'Resolved'
  )
    add('Resolve concern', () =>
      act('resolve', [f('notes', 'Resolution and follow-up', 'textarea')], 'Resolve concern'),
    )
  if (type === 'messages' && r.status === 'Draft' && actor.org === internal)
    add('Queue for delivery', () =>
      act(
        'queueDraft',
        [],
        'Queue ' + r.channel + ' to ' + r.destination,
        {},
        'Queue for delivery',
      ),
    )
  if (type === 'messages' && r.status === 'Failed')
    add('Retry delivery', () =>
      act(
        'retry',
        [f('destination', 'Delivery destination', r.channel === 'Email' ? 'email' : 'tel')],
        'Queue retry',
        { destination: r.destination },
      ),
    )
  if (type === 'payroll') {
    if (hrCan(actor, type) && r.status !== 'Paid')
      add(r.status === 'Draft' ? 'Approve payslip' : 'Mark paid', () =>
        status(r.status === 'Draft' ? 'Approved' : 'Paid'),
      )
    if (r.status === 'Draft' && hrCan(actor, type))
      add('Recalculate draft', () =>
        act(
          'recalculate',
          forms.payroll.filter((f) => !['employee', 'month'].includes(f.key)),
          'Recalculate draft',
          r,
        ),
      )
    if (r.status !== 'Draft') add('Print payslip', () => window.print())
  }
  if (type === 'bonuses' && hrCan(actor, type) && r.status === 'Proposed')
    for (const s of ['Approved', 'Declined']) add(s, () => status(s))
  if (type === 'warnings') {
    if (hrCan(actor, type) && r.status !== 'Withdrawn')
      add('Withdraw warning', () => status('Withdrawn'))
    if (r.employeeEmail === actor.email && r.status === 'Active')
      add('Acknowledge', () => status('Acknowledged'))
  }
  if (type === 'appraisals') {
    const next = {
      'Self review': 'Manager review',
      'Manager review': 'HR review',
      'HR review': 'Completed',
    }[r.status]
    if (
      next &&
      (hrCan(actor, type) ||
        (r.manager === actor.email && r.status === 'Manager review') ||
        (r.employeeEmail === actor.email && r.status === 'Self review'))
    )
      add('Submit ' + r.status.toLowerCase(), () =>
        status(next, next === 'Completed' ? finalReviewFields : reviewFields),
      )
  }
  const linked = data.messages.filter(
    (m) =>
      m.reference === id ||
      (type === 'cases' && r.leadId && m.reference === r.leadId) ||
      (type === 'agencies' && m.org === id),
  )
  const notes = data.notes.filter((n) => n.reference === id)
  const tabs =
    type === 'cases'
      ? [
          'Overview',
          'Student details',
          'UG verification',
          'Stages',
          ...(choices.length ? ['Actions'] : []),
          'Documents',
          'Interviews',
          ...(allowed('tasks') ? ['Tasks'] : []),
          'History',
          ...(data.approvals.some((x) => x.reference === id) ||
          data.flags.some((x) => x.reference === id)
            ? ['Reviews']
            : []),
          ...(allowed('messages') ? ['Communications'] : []),
          ...(!r.disposed && r.org !== internal && (chatAdmin(actor) || r.org === actor.org)
            ? ['Application chat']
            : []),
          ...(actor.org === internal && allowed('admissions')
            ? ['Admission estimate', 'Internal notes']
            : []),
        ]
      : ['Overview']
  const isStudent = type === 'cases'
  const suggested = isStudent ? nextStep(r) : null
  const Frame = isStudent ? StudentFrame : Modal
  const applications = isStudent
    ? data.cases.filter(
        (c) => c.id === id || (r.studentId && c.org === r.org && c.studentId === r.studentId),
      )
    : []
  const tasks = isStudent
    ? data.tasks.filter((t) => t.caseId === id || (r.leadId && t.leadId === r.leadId))
    : []
  return (
    <Frame
      {...(isStudent ? { record: r } : { wide: true })}
      title={r.name || r.subject || r.employeeName || titles[type]}
      kicker={type === 'cases' ? r.id : titles[type]}
      close={close}
    >
      {type === 'payroll' && (
        <img className="printbrand" src="/images/hallbridge-logo.png" alt="Hallbridge Education" />
      )}
      {applications.length > 1 && (
        <label className="appswitch">
          Application
          <select value={id} onChange={(e) => open('cases', e.target.value)}>
            {applications.map((c) => (
              <option key={c.id} value={c.id}>
                {c.university && c.university + ' · '}
                {c.course} · {c.intake} · {c.id}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="recordbody">
        {!isStudent && (
          <div className="recordmeta">
            <Badge value={r.stage || r.status || 'Recorded'} />
            <small>Updated {date(r.updated || r.created)}</small>
          </div>
        )}
        {['cases', 'leads'].includes(type) && !r.disposed && (
          <ApplicationPath record={r} lead={type === 'leads'} />
        )}
        {type === 'leads' && leadAction && (
          <section className="lead-handoff">
            <div>
              <small>Next step</small>
              <h3>
                {appliedEnquiry(r)
                  ? 'Choose a programme and intake'
                  : 'Record the adviser’s follow-up'}
              </h3>
              <p>
                {appliedEnquiry(r)
                  ? 'This student is ready to apply. University selection opens their document checklist.'
                  : 'When the student registers, set the enquiry to Applied to start their application.'}
              </p>
            </div>
            <button className="primary" onClick={leadAction.fn}>
              {leadAction.label}
            </button>
          </section>
        )}
        {tabs.length > 1 && (
          <Tabs
            items={tabs}
            value={tab}
            label="Student record"
            change={(t) => {
              T(t)
              // Remembered for reloads and the back button without changing the address.
              history.replaceState({ ...history.state, tab: t }, '')
            }}
          />
        )}
        <div className={isStudent && tab === 'Overview' ? 'recordsplit' : undefined}>
          <div className="recordmain">
            {isStudent && tab === 'Student details' && (
              <section className="panel">
                <h3>Student details</h3>
                {!r.disposed &&
                  allowed('intake') &&
                  btn('Edit student details', () =>
                    act('studentDetails', studentFields, 'Edit student details', r),
                  )}
                <dl className="details">
                  {studentFields.map((f) => (
                    <div key={f.key}>
                      <dt>{f.label}</dt>
                      <dd>{r[f.key] || '—'}</dd>
                    </div>
                  ))}
                </dl>
                <h3>University IDs (UIDs)</h3>
                {!r.disposed &&
                  allowed('intake') &&
                  btn('Add UID', () => {
                    const options = uidCourseIds(r).map((id) => {
                      const course =
                        id === r.courseId
                          ? { ...r, name: r.course }
                          : data.courses.find((c) => c.id === id)
                      return [
                        id,
                        [course?.name, course?.university, course?.campus, course?.intake]
                          .filter(Boolean)
                          .join(' · ') || id,
                      ]
                    })
                    act(
                      'addUniversityUid',
                      [
                        uidField,
                        ...(options.length
                          ? [sel('courseId', 'Course for this UID', options)]
                          : []),
                      ],
                      'Add university UID',
                      { courseId: r.courseId || '' },
                      'Save UID',
                    )
                  })}
                {universityIds(r).length ? (
                  <div className="tablewrap">
                    <table>
                      <thead>
                        <tr>
                          <th>UID</th>
                          <th>Course</th>
                          <th>Recorded</th>
                          <th>Added by</th>
                        </tr>
                      </thead>
                      <tbody>
                        {universityIds(r)
                          .slice()
                          .reverse()
                          .map((e) => (
                            <tr key={e.uid}>
                              <td>{e.uid}</td>
                              <td>{e.course || e.courseId || 'Course not recorded'}</td>
                              <td>
                                {e.at ? new Date(e.at).toLocaleString() : 'Previously recorded'}
                              </td>
                              <td>{e.actor || e.actorEmail || '—'}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>No university UIDs recorded.</p>
                )}
                <h3>Selected course</h3>
                <p>
                  {[r.university, r.course, r.campus, r.intake].filter(Boolean).join(' · ') ||
                    'No course selected'}
                </p>
                {!r.disposed &&
                  !r.closed &&
                  allowed('intake') &&
                  btn(r.courseId ? 'Change course' : 'Select course', () =>
                    act(
                      'changeCourse',
                      [f('courseId', 'New course and intake', 'course')],
                      'Change course',
                    ),
                  )}
              </section>
            )}
            {isStudent && tab === 'UG verification' && (
              <section className="panel">
                <h3>UG verification</h3>
                <p>Optional supporting documents for undergraduate verification.</p>
                {(r.docs?.[ugEvidence]?.versions || []).map((v, i) => (
                  <div key={i}>
                    {v.file ? btn(v.file.name, () => dl(v.file)) : 'Restricted document'} ·{' '}
                    {date(v.at)}
                  </div>
                ))}
                {!r.disposed &&
                  allowed('upload') &&
                  btn('Upload supporting document', () =>
                    form({
                      title: 'UG verification document',
                      fields: [f('file', 'Supporting document', 'file')],
                      save: (d) => command('cases', 'upload', { ...d, document: ugEvidence }, r),
                    }),
                  )}
              </section>
            )}
            {tab === 'Overview' && (
              <>
                {type === 'cases' ? (
                  <>
                    {!r.disposed && (
                      <section className="journeycoach">
                        <span className="coachicon">
                          <ArrowRight size={20} />
                        </span>
                        <div>
                          <small>
                            {suggested.op ? 'Next step' : 'Outcome'}
                            {actor.org === internal && !r.closed ? ' · ' + teamFor(r.stage) : ''}
                          </small>
                          <p>{suggested.text}</p>
                          {!!suggested.op &&
                            !['documents', 'studentDetails'].includes(suggested.op) &&
                            !operations.has(suggested.op) && (
                              <small>
                                Next action belongs to a colleague with the relevant permission.
                              </small>
                            )}
                        </div>
                        {suggested.op === 'studentDetails' ? (
                          btn('Open student details', () => T('Student details'))
                        ) : suggested.op === 'documents' ? (
                          <button className="primary" onClick={() => T('Documents')}>
                            Open checklist
                          </button>
                        ) : operations.has(suggested.op) ? (
                          <button className="primary" onClick={operations.get(suggested.op)}>
                            {suggested.op === 'mock' ? 'Book Mock PCI 1' : 'Continue this step'}
                          </button>
                        ) : !suggested.op ? (
                          btn('View outcome history', () => T('History'))
                        ) : null}
                      </section>
                    )}
                    <dl className="details">
                      <div>
                        <dt>University Student ID</dt>
                        <dd>{currentUniversityId(r) || 'Awaiting ID'}</dd>
                      </div>
                      <div>
                        <dt>Paid amount</dt>
                        <dd>{money(paidPence(r))}</dd>
                      </div>
                      <div>
                        <dt>Payment status</dt>
                        <dd>{paymentSummary(r) || 'Unrecorded'}</dd>
                      </div>
                      {r.pciResult && (
                        <div>
                          <dt>Formal PCI result</dt>
                          <dd>{r.pciResult}</dd>
                        </div>
                      )}
                    </dl>
                    {(r.outstandingInfo || []).map((request, i) => (
                      <p className="notice warn" key={i}>
                        <CircleAlert size={16} />
                        <span>{request}</span>
                      </p>
                    ))}
                    <div className="nextbox">
                      <div>
                        <small>Next action</small>
                        <b>{r.next || 'Review application'}</b>
                      </div>
                      <div>
                        <small>Assigned officer</small>
                        <b>
                          {data.members.find((m) => m.id === r.owner)?.name ||
                            r.owner ||
                            'Unassigned'}
                        </b>
                      </div>
                      <div>
                        <small>Due date</small>
                        <b>
                          <Due value={r.due} done={!!r.closed} />
                        </b>
                      </div>
                    </div>
                    {hasOffer(r) && (
                      <section className="panel offerpanel">
                        <h3>Offer and deposit</h3>
                        <p>
                          {r.conditions && !r.conditionsMet
                            ? 'Outstanding conditions · ' + r.conditions
                            : 'Offer conditions cleared or none recorded'}
                        </p>
                        <p>
                          {r.tuitionPence > 0 && (
                            <>
                              Tuition <b>{money(r.tuitionPence)}</b> ·{' '}
                            </>
                          )}
                          Payments <b>{money(paidPence(r))}</b>
                          {r.tuitionPence > 0 && (
                            <>
                              {' '}
                              · Minimum deposit <b>{money(Math.ceil(r.tuitionPence / 2))}</b> ·
                              Balance to minimum{' '}
                              <b>
                                {money(Math.max(0, Math.ceil(r.tuitionPence / 2) - paidPence(r)))}
                              </b>
                            </>
                          )}
                        </p>
                        {r.fundsConfirmed && (
                          <p>
                            University finance confirmation · {r.fundsConfirmed.reference} ·{' '}
                            {date(r.fundsConfirmed.date)}
                          </p>
                        )}
                        {r.financeStatus && <p>Financial and TB review · {r.financeStatus}</p>}
                        {r.tuitionPence > 0 && (
                          <div className="formmeter" aria-hidden="true">
                            <i
                              style={{
                                width:
                                  Math.min(
                                    100,
                                    (100 * paidPence(r)) / Math.ceil(r.tuitionPence / 2),
                                  ) + '%',
                              }}
                            />
                          </div>
                        )}
                        {Object.entries(r.checkpoints || {}).map(([label, day]) => (
                          <p key={label}>
                            {label} · {date(day)}
                          </p>
                        ))}
                      </section>
                    )}
                    {!r.disposed && (
                      <button
                        type="button"
                        className="interview-link"
                        onClick={() => T('Interviews')}
                      >
                        Interview schedule{' '}
                        <span>
                          {hasOffer(r)
                            ? 'View bookings and feedback'
                            : 'Starts after a university offer'}
                        </span>
                        <ChevronRight size={16} />
                      </button>
                    )}
                    <StudentDetails r={r} edit={choices.find((c) => c.op === 'editDraft')?.fn} />
                    <section className="panel">
                      <h3>Application details</h3>
                      <Values
                        r={{
                          route: r.route,
                          agency: data.agencies.find((g) => g.id === r.org)?.name || 'Direct',
                          agent:
                            r.agentEmail &&
                            (data.members.find((m) => m.email === r.agentEmail)?.name ||
                              r.agentEmail),
                          source: r.source || r.route,
                          originalCounsellor: r.counsellor || '',
                          submitted: r.submitted ? date(r.submitted) : 'Draft',
                          conditions: r.conditions || '',
                          retentionHold: r.hold ? 'Active' : '',
                        }}
                      />
                    </section>
                  </>
                ) : (
                  <Values r={r} />
                )}
                {r.payload && (
                  <>
                    <h3>Requested change</h3>
                    <Values r={r.payload} />
                    {r.payload.file &&
                      btn('Download supporting evidence', () => dl(r.payload.file))}
                  </>
                )}
                {r.payHistory?.length > 0 && (
                  <>
                    <h3>Salary history</h3>
                    {r.payHistory.map((h, i) => (
                      <Values key={i} r={h} />
                    ))}
                  </>
                )}
                {r.grants && (
                  <div className="chips">
                    {r.grants.map((p) => (
                      <span key={p}>{rights[p]}</span>
                    ))}
                  </div>
                )}
                {type === 'agencies' && allowed('access') && (
                  <section className="panel">
                    <h3>Agency team</h3>
                    {agencyTeam.map((m) => (
                      <button className="listline" key={m.id} onClick={() => open('members', m.id)}>
                        <span>
                          {m.name}
                          <small>
                            {m.email} ·{' '}
                            {data.roles.find(
                              (role) =>
                                role.org === r.id &&
                                (role.id === m.roleId || role.preset === m.roleId),
                            )?.name || m.roleId}
                          </small>
                        </span>
                        <Badge value={m.status} />
                      </button>
                    ))}
                    {!agencyTeam.length && <p>No team members yet.</p>}
                    {contactAccount && contactAccount.org !== r.id && (
                      <p>
                        The named contact’s email already belongs to another workspace. Use a
                        different work email for this agency’s administrator.
                      </p>
                    )}
                    {contactAccount?.org === r.id && contactAccount.roleId === 'agent' && (
                      <p>
                        The named contact is an agency adviser. To let them invite colleagues, open
                        their member record and choose Change role.
                      </p>
                    )}
                    {r.status === 'Active' ? (
                      <button className="secondary" onClick={() => create('members', '', r)}>
                        Invite agency member
                      </button>
                    ) : (
                      <p>Approve the agency before inviting people.</p>
                    )}
                  </section>
                )}
                {type === 'leads' &&
                  data.cases
                    .filter((c) => c.leadId === r.id && !c.disposed)
                    .map((c) => (
                      <button className="listline" key={c.id} onClick={() => open('cases', c.id)}>
                        <span>
                          {[c.course, c.intake].filter(Boolean).join(' · ')}
                          <small>{c.university}</small>
                        </span>
                        <Badge value={c.stage} />
                      </button>
                    ))}
                {type !== 'leads' &&
                  r.caseId &&
                  data.cases.some((a) => a.id === r.caseId) &&
                  btn('Open linked application', () => open('cases', r.caseId))}
                {r.file && btn('Download ' + r.file.name, () => dl(r.file))}
                {r.checklist?.map((x, i) => (
                  <label className="checkitem" key={i}>
                    <input
                      type="checkbox"
                      checked={x.done}
                      onChange={() =>
                        command(type, 'check', { index: i }, r).catch((e) => notify(e))
                      }
                    />
                    {x.label}
                  </label>
                ))}
                {type === 'messages' &&
                  data.messages
                    .filter((m) => m.parent === id)
                    .map((m) => (
                      <button
                        className="listline"
                        key={m.id}
                        onClick={() => open('messages', m.id)}
                      >
                        <span>
                          {m.actor}
                          <small>{m.text}</small>
                        </span>
                      </button>
                    ))}
                {type === 'messages' && r.html && (
                  <iframe className="preview" title="Email content" sandbox="" srcDoc={r.html} />
                )}
                {type !== 'cases' && r.history?.length > 0 && <Timeline items={r.history} />}
                {type === 'agencies' && linked.length > 0 && (
                  <>
                    <h3>Agency communications</h3>
                    {linked.map((m) => (
                      <button
                        className="listline"
                        key={m.id}
                        onClick={() => open('messages', m.id)}
                      >
                        {m.subject || m.text}
                        <Badge value={m.status} />
                      </button>
                    ))}
                  </>
                )}
              </>
            )}
            {tab === 'Interviews' && (
              <section className="interview-desk">
                <h2>Interview schedule</h2>
                <InterviewHandoff record={r} />
                {[
                  'requestMock',
                  'interviewRecorded',
                  'mock',
                  'mockTwo',
                  'formalBooking',
                  'resit',
                  'pci',
                  'retest',
                ]
                  .filter((op) => operations.has(op))
                  .map((op) => btn(actions[op].label, operations.get(op)))}
                <h3>Interview history</h3>
                {r.history?.some(
                  (e) =>
                    e.appointment ||
                    e.feedback ||
                    [actions.pci.label, actions.interviewRecorded.label].includes(e.action),
                ) ? (
                  <Timeline
                    items={r.history.filter(
                      (e) =>
                        e.appointment ||
                        e.feedback ||
                        [actions.pci.label, actions.interviewRecorded.label].includes(e.action),
                    )}
                  />
                ) : (
                  <p>No interviews recorded yet.</p>
                )}
              </section>
            )}
            {isStudent && (
              <div className="document-library" hidden={tab !== 'Documents'}>
                <button
                  type="button"
                  className="secondary"
                  onClick={downloadAll}
                  disabled={packing || !files.size}
                >
                  <Download size={16} /> {packing ? 'Preparing ZIP…' : 'Download all documents'}
                </button>
                <DocumentIntake record={r} submit={operations.get('submit')} />
                {allowed('upload') &&
                  !r.closed &&
                  !r.disposed &&
                  ['UCO', 'CAS'].map((stage) =>
                    btn('Upload Documents for ' + stage, () =>
                      act(
                        'upload',
                        actions.upload.fields.map((f) =>
                          f.key === 'document' ? { ...f, options: [stage + ' documents'] } : f,
                        ),
                        'Upload Documents for ' + stage,
                        { document: stage + ' documents' },
                      ),
                    ),
                  )}
                <h3>Document checklist</h3>
                <details className="desk-guidance">
                  <summary>University and visa guidance</summary>
                  <p className="notice">
                    Use the applicant’s qualifications and individual UKVI checklist to determine
                    which evidence applies.{' '}
                    <a href={sources.admissions} target="_blank" rel="noreferrer">
                      University guidance
                    </a>{' '}
                    ·{' '}
                    <a href={sources.visa} target="_blank" rel="noreferrer">
                      UK Student visa guidance
                    </a>
                  </p>
                </details>
                {[
                  ['Admission requirements', r.required],
                  [
                    r.studentIntake ? 'Visa supporting documents' : 'Visa requirements',
                    r.visaRequired || [],
                  ],
                  ['Final qualifications for CAS', r.casRequired || []],
                  [
                    'Offer conditions and pre-CAS evidence',
                    hasOffer(r)
                      ? [
                          'Offer condition documents',
                          ...financeEvidence.filter((k) => !r.visaRequired?.includes(k)),
                        ]
                      : [],
                  ],
                  [
                    'Additional admissions evidence',
                    admissionsDocuments.filter(
                      (k) => !r.required.includes(k) && !r.casRequired?.includes(k),
                    ),
                  ],
                  [
                    'Additional visa evidence',
                    visaDocuments.filter(
                      (k) =>
                        !r.visaRequired?.includes(k) &&
                        !(hasOffer(r) && financeEvidence.includes(k)),
                    ),
                  ],
                  [
                    'Previously recorded evidence',
                    Object.keys(r.docs).filter(
                      (k) =>
                        !admissionsDocuments.includes(k) &&
                        !visaDocuments.includes(k) &&
                        !(
                          hasOffer(r) &&
                          ['Offer condition documents', ...financeEvidence].includes(k)
                        ) &&
                        !r.required.includes(k),
                    ),
                  ],
                ].map(([title, items], i) =>
                  items.length ||
                  (i === 1 && !['Draft', 'Application Received'].includes(r.stage)) ? (
                    <details key={title} open={i < 2}>
                      <summary>
                        {title} ({items.length})
                      </summary>
                      {i === 1 && (
                        <p className="notice">
                          {r.visaRequired
                            ? 'Passport evidence is reused from admissions.'
                            : 'An officer can set visa requirements after the offer.'}{' '}
                          The CAS reference and statement are recorded in the CAS step.
                        </p>
                      )}
                      {items.map((k) => (
                        <div className="docrow" key={k}>
                          <FileText size={19} />
                          <div>
                            <b>{k}</b>
                            <small>
                              {applicationDocuments.includes(k)
                                ? 'Specific to this university application.'
                                : 'Shared across this student’s applications in this workspace.'}
                            </small>
                            {guidance[k] && <small>{guidance[k]}</small>}
                            <small>
                              {r.required.includes(k)
                                ? 'Required for admission'
                                : r.casRequired?.includes(k)
                                  ? 'Required for CAS'
                                  : !r.studentIntake && r.visaRequired?.includes(k)
                                    ? 'Required for visa'
                                    : 'Supporting evidence'}
                              {r.docs[k]?.reason ? ' · ' + r.docs[k].reason : ''}
                            </small>
                            {r.docs[k]?.versions.map((v, i) => (
                              <button
                                className="link"
                                key={i}
                                disabled={!v.file}
                                onClick={() => dl(v.file)}
                              >
                                Version {i + 1} · {v.file?.name || 'Restricted file'}
                                <Download size={12} />
                              </button>
                            ))}
                          </div>
                          <Badge value={r.docs[k]?.status || 'Missing'} />
                          {allowed('upload') && (
                            <button
                              className="link"
                              aria-label={'Upload ' + k}
                              onClick={() =>
                                act(
                                  'upload',
                                  documentFields(actions.upload.fields, r),
                                  'Upload document',
                                  { document: k },
                                  'Save file',
                                )
                              }
                            >
                              Upload
                            </button>
                          )}
                        </div>
                      ))}
                    </details>
                  ) : null,
                )}
                <h3>University and visa correspondence</h3>
                {allowed('progress') &&
                  operations.has('visaChecklist') &&
                  btn('Set visa document requirements', operations.get('visaChecklist'))}
                {r.history
                  .filter((e) =>
                    [
                      'Upload university offer letter',
                      'Issue conditional offer',
                      'Issue revised offer',
                      'Issue unconditional offer',
                      'Upload CAS letter',
                      'Record payment',
                      'Update payment status',
                      'Record CAS',
                      'Record visa outcome',
                    ].includes(e.action),
                  )
                  .map((e, i) => (
                    <div key={i} className="docrow">
                      <div>
                        <b>{e.action}</b>
                        <small>
                          {e.reference || e.result || ''} · {date(e.at)}
                        </small>
                      </div>
                      {e.file && (
                        <button className="link" onClick={() => dl(e.file, e)}>
                          {e.file.name}
                          <Download size={12} />
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            )}
            {tab === 'Stages' && (
              <section>
                <h3>Application stages</h3>
                <section className="panel">
                  <h4>Payments</h4>
                  <p>
                    {money(paidPence(r))} · {paymentSummary(r) || 'Unrecorded'}
                  </p>
                  {(r.history || [])
                    .filter(isPaymentReceipt)
                    .reverse()
                    .map((receipt, i) => (
                      <div className="docrow" key={i}>
                        <div>
                          <b>{receipt.reference}</b>
                          <small>
                            {date(receipt.date)} · {receipt.action}
                            {['Pending', 'Rejected'].includes(receipt.verification)
                              ? ' · ' + receipt.verification
                              : ''}
                          </small>
                        </div>
                        <span>{money(Math.round(Number(receipt.amount) * 100))}</span>
                      </div>
                    ))}
                  {['payment', 'paymentStatus']
                    .filter((op) => operations.has(op))
                    .map((op) => btn(actions[op].label, operations.get(op)))}
                </section>
                <StageMap
                  record={r}
                  stages={[
                    ...new Set([
                      ...stages,
                      ...Object.values(actions).flatMap((a) => [
                        ...(a.from || []),
                        ...(a.to ? [a.to] : []),
                      ]),
                      'Visa refused',
                      'Visa withdrawn',
                      'Did not enrol',
                      ...(r.history || []).map((e) => e.stage).filter(Boolean),
                      r.stage,
                    ]),
                  ]}
                />
              </section>
            )}
            {tab === 'Tasks' && (
              <section>
                <h3>Linked tasks</h3>
                {btn('Add student task', () =>
                  form({
                    title: 'Add student task',
                    fields: forms.tasks.filter((f) => f.key !== 'caseId'),
                    initial: { owner: actor.email },
                    save: (d) => command('tasks', 'create', { ...d, caseId: id }),
                  }),
                )}
                {tasks.map((t) => (
                  <button className="listline" key={t.id} onClick={() => open('tasks', t.id)}>
                    <span>
                      {t.name}
                      <small>
                        <Due value={t.due} done={t.status === 'Done'} />
                      </small>
                    </span>
                    <Badge value={t.status} />
                  </button>
                ))}
                {!tasks.length && <Empty text="No linked tasks." />}
              </section>
            )}
            {tab === 'History' && (
              <section>
                <h3>Student history</h3>
                <Timeline
                  items={studentHistory(applications, data)}
                  dl={(file, e) =>
                    download(
                      e.auditId ? 'audit' : 'cases',
                      e.auditId || e.application || id,
                      file,
                    ).catch((err) => notify(err))
                  }
                />
              </section>
            )}
            {tab === 'Reviews' &&
              ['approvals', 'flags'].map((t) =>
                data[t]
                  .filter((x) => x.reference === id)
                  .map((x) => (
                    <button className="listline" key={x.id} onClick={() => open(t, x.id)}>
                      {x.name || human(x.operation || t)}
                      <Badge value={x.status} />
                    </button>
                  )),
              )}
            {tab === 'Admission estimate' && <AdmissionEstimate record={r} />}
            {tab === 'Internal notes' && <StageThreads record={r} notes={notes} />}
            {tab === 'Application chat' && (
              <ApplicationChatRoom
                key={r.id}
                org={r.org}
                name={r.name + ' · ' + r.id}
                admin={chatAdmin(actor)}
                app={r}
                actor={actor}
              />
            )}
            {tab === 'Communications' && btn('Compose message', () => compose(type, r))}
            {tab === 'Communications' &&
              (linked.length ? (
                linked.map((m) => (
                  <button key={m.id} className="listline" onClick={() => open('messages', m.id)}>
                    {m.subject || m.text}
                    <Badge value={m.status} />
                  </button>
                ))
              ) : (
                <Empty text="No shared messages yet." />
              ))}
          </div>
          {choices.length > 0 && (!isStudent || ['Overview', 'Actions'].includes(tab)) && (
            <ActionPanel choices={choices} student={isStudent} next={suggested?.op} />
          )}
        </div>
      </div>
    </Frame>
  )
}
const actionGroups = {
  Documents: [
    'upload',
    'review',
    'query',
    'outstanding',
    'requestEvidence',
    'visaChecklist',
    'casLetter',
    'universityOffer',
  ],
  'Team and messages': ['assign', 'note', 'message', 'ysj', 'another', 'editDraft'],
  Sensitive: ['override', 'reject', 'withdrawOffer', 'notProceeding', 'dispose'],
}
const risky =
  /^(Blocked|Declined|Disable account|Archive|Withdraw|Anonymise|Override|Complete settlement)/
// Groups every permitted action by purpose and keeps irreversible ones apart.
function ActionPanel({ choices, student, next }) {
  const button = ({ label, fn, op }) => (
    <button
      key={label}
      className={
        'secondary' +
        (op && op === next ? ' recommended' : '') +
        (risky.test(label) || actionGroups.Sensitive.includes(op) ? ' danger' : '')
      }
      onClick={fn}
    >
      {label}
    </button>
  )
  if (!student)
    return (
      <div className="recordactions">
        <h3>Available actions</h3>
        <div>{choices.map(button)}</div>
      </div>
    )
  const groupOf = (c) =>
    Object.keys(actionGroups).find((g) => actionGroups[g].includes(c.op)) ||
    (risky.test(c.label) ? 'Sensitive' : 'Move the application forward')
  return (
    <aside className="recordactions grouped" aria-label="Available actions">
      <h3>Available actions</h3>
      {['Move the application forward', 'Documents', 'Team and messages', 'Sensitive'].map(
        (name) => {
          const items = choices
            .filter((c) => groupOf(c) === name)
            .sort((a, b) => (b.op === next) - (a.op === next))
          if (!items.length) return null
          if (name === 'Sensitive')
            return (
              <details key={name}>
                <summary>
                  <ShieldAlert size={15} /> Sensitive actions ({items.length})
                </summary>
                <div>{items.map(button)}</div>
              </details>
            )
          return (
            <section key={name}>
              <h4>{name}</h4>
              <div>{items.map(button)}</div>
            </section>
          )
        },
      )}
    </aside>
  )
}
function StudentFrame({ title, kicker, close, children, record: r }) {
  return (
    <article className="studentdashboard">
      <button className="link backtolist" onClick={close}>
        ← Applications
      </button>
      <header className="studenthero">
        <Avatar name={title} size={60} />
        <div>
          <div className="eyebrow">Student dashboard · {kicker}</div>
          <h1>{title}</h1>
          <p>
            <GraduationCap size={16} aria-hidden="true" />
            {[r.course, r.university, r.campus, r.level, r.intake].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="herostatus">
          <Badge value={r.stage} />
          <small>Updated {date(r.updated || r.created)}</small>
        </div>
      </header>
      {children}
    </article>
  )
}
function Timeline({ items, dl }) {
  const { data } = useCRM()
  return (
    <ol className="timeline">
      {[...items].reverse().map((e, i) => (
        <li key={i}>
          <b>{e.action}</b>
          <small>
            {date(e.at)} · {present('owner', e.actor || '', data.members)}
          </small>
          <Values r={e} omit={['action', 'at', 'actor', 'auditId']} />
          {e.file && dl && (
            <button className="link" onClick={() => dl(e.file, e)}>
              {e.file.name}
              <Download size={12} />
            </button>
          )}
        </li>
      ))}
    </ol>
  )
}
export function Composer({ type, record, close }) {
  const { data, actor, command } = useCRM(),
    [category, K] = useState('followup'),
    [caseId, A] = useState(type === 'cases' ? record.id : ''),
    [student, S] = useState(type !== 'agencies'),
    [selected, G] = useState(type === 'agencies' ? [record.id] : []),
    [channels, H] = useState(['Email']),
    [detail, D] = useState(''),
    [attachment, AF] = useState(null),
    [followUp, FU] = useState(''),
    [error, E] = useState(''),
    [busy, B] = useState(false),
    [dirty, setDirty] = useState(false)
  const app = data.cases.find((a) => a.id === caseId),
    lead = type === 'leads' ? record : null
  const agencies = data.agencies.filter((g) => g.status === 'Active' && (!app || g.id === app.org))
  const recipients = [
    ...(student && app ? [app] : []),
    ...(lead ? [lead] : []),
    ...agencies.filter((g) => selected.includes(g.id)),
  ]
  const reach = (r, c) => (c === 'Email' ? r.email : r.whatsapp || r.phone)
  const gaps = [
    !recipients.length && 'Choose at least one recipient',
    !channels.length && 'Choose at least one channel',
  ].filter(Boolean)
  const unreachable = recipients.filter((r) => channels.some((c) => !reach(r, c)))
  const toggle = (v, k, set) => set(v.includes(k) ? v.filter((x) => x !== k) : [...v, k])
  return (
    <Modal
      title="Compose communication"
      kicker="Outbox"
      intakeLayout
      wide
      dirty={dirty && !busy}
      busy={busy}
      close={() => !busy && close()}
    >
      <form
        onChange={() => setDirty(true)}
        onSubmit={async (e) => {
          e.preventDefault()
          if (gaps.length) return E(gaps.join('. ') + '.')
          E('')
          B(true)
          try {
            await command('messages', 'compose', {
              category,
              caseId,
              leadId: lead?.id || '',
              student,
              agencies: selected,
              channels,
              detail,
              followUp,
              ...(attachment ? { file: await upload(attachment) } : {}),
            })
            close()
          } catch (ex) {
            E(ex.message)
          } finally {
            B(false)
          }
        }}
      >
        <div className="intake-scroll">
          <section className="intake-group">
            <div className="fields">
              <label>
                Category
                <select aria-label="Category" value={category} onChange={(e) => K(e.target.value)}>
                  {Object.entries(categories).map(([k, [n]]) => (
                    <option key={k} value={k}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              {!lead && (
                <label>
                  Application
                  <select
                    aria-label="Application"
                    value={caseId}
                    onChange={(e) => {
                      A(e.target.value)
                      G([])
                    }}
                  >
                    <option value="">Agency announcement</option>
                    {data.cases.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} · {a.id}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <fieldset className="checkgrid">
                <legend>Channels</legend>
                {['Email', 'WhatsApp'].map((x) => (
                  <label key={x}>
                    <input
                      type="checkbox"
                      checked={channels.includes(x)}
                      onChange={() => toggle(channels, x, H)}
                    />
                    {x}
                  </label>
                ))}
              </fieldset>
              <fieldset className="checkgrid">
                <legend>Recipients</legend>
                {!lead && !app && agencies.length > 0 && (
                  <button
                    type="button"
                    className="link"
                    onClick={() =>
                      G(agencies.filter((g) => g.announcements === 'Opted in').map((g) => g.id))
                    }
                  >
                    Select all opted-in agencies
                  </button>
                )}
                {lead && <span>{lead.name}</span>}
                {app && (
                  <label>
                    <input
                      type="checkbox"
                      checked={student}
                      onChange={(e) => S(e.target.checked)}
                    />
                    {app.name}
                  </label>
                )}
                {!lead &&
                  agencies.map((g) => (
                    <label key={g.id}>
                      <input
                        type="checkbox"
                        checked={selected.includes(g.id)}
                        onChange={() => toggle(selected, g.id, G)}
                      />
                      {g.name}
                    </label>
                  ))}
              </fieldset>
              <label>
                Follow-up date
                <input type="date" value={followUp} onChange={(e) => FU(e.target.value)} />
              </label>
              <label>
                Attachment
                <input type="file" onChange={(e) => AF(e.target.files[0])} />
              </label>
              <label className="span2">
                Additional message
                <textarea value={detail} onChange={(e) => D(e.target.value)} />
              </label>
            </div>
          </section>
          <section className="intake-group">
            <h3>Delivery preview</h3>
            {unreachable.length > 0 && (
              <p className="notice warn" role="status">
                <CircleAlert size={16} />
                <span>
                  No contact detail for the chosen channel ·{' '}
                  {unreachable.map((r) => r.name).join(', ')}
                </span>
              </p>
            )}
            <ul className="recipientlist">
              {recipients.map((r) => (
                <li key={r.id}>
                  <b>{r.name}</b>
                  <small>
                    {channels.map((c) => reach(r, c) || 'No ' + c + ' contact').join(' · ')}
                  </small>
                </li>
              ))}
            </ul>
            <p className="pre">
              {
                renderMessage(
                  category,
                  recipients[0]?.name || 'recipient',
                  caseId || lead?.id,
                  detail,
                ).text
              }
            </p>
            <p className="notice">
              Queued email is delivered by SMTP. WhatsApp messages stay in the outbox until a
              WhatsApp provider is connected.
            </p>
          </section>
        </div>
        <div className="formdock">
          {error && (
            <p className="error" role="alert">
              <CircleAlert size={16} />
              <span>{error}</span>
            </p>
          )}
          <div className={'formstatus' + (gaps.length ? '' : ' complete')}>
            <p aria-live="polite">
              {gaps.length
                ? gaps.join(' · ')
                : 'Ready for ' +
                  recipients.length +
                  (recipients.length === 1 ? ' recipient' : ' recipients')}
            </p>
          </div>
          <div className="modalfoot">
            <CancelButton disabled={busy} />
            <button className="primary" disabled={busy}>
              <Send size={16} />
              {busy ? 'Queuing…' : 'Queue communication'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
