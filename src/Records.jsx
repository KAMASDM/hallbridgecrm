import DocumentIntake from './DocumentIntake'
import { ApplicationPath, InterviewHandoff } from './ApplicationPath'
import {
  hasOffer,
  availableDecision,
  money,
  paidPence,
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
import { auth, demoMode, upload, run } from './service'
import {
  salaryFields,
  settlementFields,
  holdFields,
  retentionDate,
  isStalled,
} from '../functions/lib/operations.js'
import React, { useState } from 'react'
import { Plus, Search, FileText, Download, Send, ChevronRight } from 'lucide-react'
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
import { useCRM, Badge, Empty, Modal, date, human } from './ui'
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
  members: ['name', 'email', 'roleId', 'status'],
  roles: ['name', 'org', 'grants'],
  courses: ['name', 'university', 'campus', 'level', 'intake', 'status'],
  messages: ['subject', 'name', 'channel', 'status', 'created'],
  audit: ['name', 'actor', 'reference', 'created'],
  employees: ['name', 'position', 'department', 'status'],
  attendance: ['employeeName', 'date', 'status'],
  payroll: ['employeeName', 'month', 'gross', 'net', 'status'],
  appraisals: ['employeeName', 'cycle', 'status'],
  bonuses: ['employeeName', 'month', 'amount', 'status'],
  warnings: ['employeeName', 'level', 'reason', 'status'],
  lifecycle: ['employeeName', 'kind', 'date', 'status'],
  employeeDocs: ['name', 'employeeName', 'visibility', 'created'],
}
const descriptions = {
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
export function RecordList({ type, initial = '' }) {
  const { data, actor, allowed, create, open, form, command, compose, notify } = useCRM(),
    [courseImport, setCourseImport] = useState(false),
    [board, setBoard] = useState(false),
    [query, Q] = useState(''),
    [filter, F] = useState(initial),
    [tab, T] = useState('Messages'),
    [facets, FAC] = useState({}),
    [template, K] = useState('acknowledgement'),
    [payRun, PR] = useState(false)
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
  const raw = data[type] || [],
    rows = raw
      .filter((r) => {
        const search = [
          r.id,
          r.name,
          r.employeeName,
          r.email,
          r.course,
          r.university,
          r.programmeCode,
          r.subject,
          r.reference,
          r.owner,
          r.city,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase())
        return (
          search &&
          Object.entries(facets).every(([k, v]) => !v || r[k] === v) &&
          (!filter ||
            (filter === 'Stalled' && isStalled(r)) ||
            (filter === 'Offered' && hasOffer(r)) ||
            (filter === 'Unassigned' && !r.owner) ||
            (filter === 'Overdue' &&
              r.status !== 'Done' &&
              r.due &&
              r.due < new Date().toISOString().slice(0, 10)) ||
            r.stage === filter ||
            r.status === filter)
        )
      })
      .sort((a, b) => (b.updated || b.created).localeCompare(a.updated || a.created))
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
  if (type === 'cases') opts.push('Unassigned', 'Offered', 'Stalled')
  if (type === 'tasks') opts.push('Overdue')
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
      notify(e.message)
    }
  }
  const display = (k, v) =>
    k === 'grants' ? (
      v?.length + ' permissions'
    ) : k === 'status' ? (
      <Badge value={v} />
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
    ) : ['created', 'updated', 'due', 'date'].includes(k) ? (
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
            {titles[type]}
            <span>.</span>
          </h1>
          <p>
            {descriptions[type] || 'Manage ' + titles[type].toLowerCase() + ' in your workspace.'}
          </p>
        </div>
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
      {courseImport && <CourseImport close={() => setCourseImport(false)} />}
      {payRun && <PayrollRun close={() => PR(false)} />}
      {type === 'messages' && (
        <div className="tabs">
          {['Messages', 'Templates'].map((t) => (
            <button className={t === tab ? 'on' : ''} key={t} onClick={() => T(t)}>
              {t}
            </button>
          ))}
          {actor.org === internal && (
            <button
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
        <details className="card pad">
          <summary>How to invite a colleague</summary>
          <ol>
            <li>
              {actor.org === internal
                ? 'Select Invite member, then choose Hallbridge or an active partner agency. For a new agency, invite its first Agency administrator here.'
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
        <section className="card">
          <div className="toolbar">
            <label className="search">
              <Search size={16} />
              <input
                aria-label="Search records"
                placeholder={'Search ' + titles[type].toLowerCase() + '…'}
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
            </label>
            {opts.length > 0 && (
              <select
                aria-label="Filter records"
                value={filter}
                onChange={(e) => F(e.target.value)}
              >
                <option value="">All {type === 'cases' ? 'stages' : 'statuses'}</option>
                {opts.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            )}
            <small>{rows.length} records</small>
          </div>
          {['cases', 'tasks', 'payroll', 'attendance'].includes(type) && (
            <div className="facetbar">
              {(type === 'cases'
                ? ['intake', 'campus', 'route', 'owner']
                : type === 'tasks'
                  ? ['owner', 'due']
                  : type === 'attendance'
                    ? ['employeeName', 'date']
                    : ['month', 'employeeName']
              ).map((k) => (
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
                        {k === 'owner' ? data.members.find((m) => m.id === v)?.name || v : v}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
          {type === 'cases' ? (
            <>
              <div className="tabs">
                <button className={!board ? 'on' : ''} onClick={() => setBoard(false)}>
                  List
                </button>
                <button className={board ? 'on' : ''} onClick={() => setBoard(true)}>
                  Stage board
                </button>
              </div>
              {board ? <JourneyBoard rows={rows} /> : <CaseTable rows={rows} />}
            </>
          ) : (
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    {columns[type].map((k) => (
                      <th key={k}>{human(k)}</th>
                    ))}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} onClick={() => open(type, r.id)}>
                      {columns[type].map((k, i) => (
                        <td key={k}>
                          {i === 0 ? (
                            <button
                              className="rowbtn"
                              onClick={(e) => {
                                e.stopPropagation()
                                open(type, r.id)
                              }}
                            >
                              {display(k, r[k] || r.text || 'Record')}
                            </button>
                          ) : (
                            display(k, r[k]) || '—'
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
              {rows.length === 0 && <Empty />}
            </div>
          )}
        </section>
      )}
    </>
  )
}
function Values({ r, omit = [] }) {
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
            <dt>{human(k)}</dt>
            <dd>{String(v)}</dd>
          </div>
        ))}
    </dl>
  )
}
export function Record({ type, id, close, initialTab = 'Overview' }) {
  const { data, actor, allowed, form, command, compose, notify, open, refresh, create } = useCRM(),
    [tab, T] = useState(initialTab)
  const r = data[type]?.find((x) => x.id === id)
  if (!r) return null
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
  function add(label, fn) {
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
        if (leadAction) choices.push(btn(leadAction.label, leadAction.fn))
        leadAction = { label, fn }
        return
      }
    }
    choices.push(btn(label, fn))
  }
  function dl(file) {
    download(type, id, file).catch((e) => notify(e.message))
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
  if (type === 'cases' && r.stage === 'Draft' && allowed('intake'))
    add('Edit draft', () =>
      act(
        'editDraft',
        forms.cases.filter((f) => f.key !== 'studentId'),
        'Edit draft',
        r,
      ),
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
        const ctrl = data.controls.find((x) => x.operation === op),
          fields =
            ctrl?.evidence === 'Required' && !a.fields.some((f) => f.key === 'file')
              ? [...a.fields, f('file', 'Supporting evidence', 'file')]
              : a.fields,
          label = ctrl?.secondReview === 'Required' ? 'Request approval · ' + a.label : a.label
        const perform = () =>
          act(
            op,
            transitionFields(
              documentFields(fields, r),
              actor.org === internal && op !== 'note' && !!a.from,
              allowed('assign'),
            ),
            label,
            {
              timezone: 'Asia/Kolkata',
              currency: 'GBP',
              tuition: r.tuitionPence ? r.tuitionPence / 100 : '',
              visaCircumstances: r.visaCircumstances || [],
            },
            label,
          )
        operations.set(op, perform)
        add(label, perform)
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
  if (allowed('intake') && appliedEnquiry(applicationLead) && !r.disposed)
    add(applicationLead.caseId ? 'Add university application' : 'Start application', () =>
      create('cases', applicationLead.id),
    )
  if (['cases', 'leads', 'agencies'].includes(type) && allowed('messages'))
    add('Compose message', () => compose(type, r))
  if (
    type === 'agencies' &&
    actor.org === internal &&
    allowed('agencies') &&
    allowed('access') &&
    ['In review', 'Active'].includes(r.status) &&
    !data.members.some((m) => m.email === r.email)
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
      action.from?.includes(app.stage) &&
      availableDecision(app, r.operation)
    ) {
      const fields = documentFields(action.fields, app),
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
    if (!(r.readBy || []).includes(actor.email))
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
      wide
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
        <div className="recordmeta">
          <Badge value={r.stage || r.status || 'Recorded'} />
          <small>Updated {date(r.updated || r.created)}</small>
        </div>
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
          <div className="tabs">
            {tabs.map((t) => (
              <button
                key={t}
                ref={(el) => {
                  if (
                    el &&
                    t === tab &&
                    el.parentElement.scrollWidth > el.parentElement.clientWidth
                  )
                    el.parentElement.scrollLeft = el.offsetLeft - el.parentElement.offsetLeft - 12
                }}
                aria-pressed={t === tab}
                className={t === tab ? 'on' : ''}
                onClick={() => T(t)}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        {tab === 'Overview' && (
          <>
            {type === 'cases' ? (
              <>
                {!r.disposed && (
                  <section className="journeycoach">
                    <small>
                      {suggested.number ? 'Journey step ' + suggested.number : 'Journey outcome'} ·{' '}
                      {r.stage}
                      {actor.org === internal && !r.closed ? ' · ' + teamFor(r.stage) : ''}
                    </small>
                    <p>{suggested.text}</p>
                    {suggested.op === 'documents' ? (
                      btn('Open checklist', () => T('Documents'))
                    ) : operations.has(suggested.op) ? (
                      btn(
                        suggested.op === 'mock' ? 'Book Mock PCI 1' : 'Continue this step',
                        operations.get(suggested.op),
                      )
                    ) : !suggested.op ? (
                      btn('View outcome history', () => T('History'))
                    ) : (
                      <small>
                        Next action belongs to a colleague with the relevant permission.
                      </small>
                    )}
                  </section>
                )}
                {!r.disposed && (
                  <button type="button" className="interview-link" onClick={() => T('Interviews')}>
                    Interview schedule{' '}
                    <span>
                      {hasOffer(r)
                        ? 'View bookings and feedback'
                        : 'Starts after a university offer'}
                    </span>
                  </button>
                )}
                {hasOffer(r) && (
                  <section className="journeypanel">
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
                      Verified payments <b>{money(paidPence(r))}</b>
                      {r.tuitionPence > 0 && (
                        <>
                          {' '}
                          · Minimum deposit <b>{money(Math.ceil(r.tuitionPence / 2))}</b> · Balance
                          to minimum{' '}
                          <b>{money(Math.max(0, Math.ceil(r.tuitionPence / 2) - paidPence(r)))}</b>
                        </>
                      )}
                    </p>
                    {r.financeStatus && <p>Financial and TB review · {r.financeStatus}</p>}
                    {Object.entries(r.checkpoints || {}).map(([label, day]) => (
                      <p key={label}>
                        {label} · {day}
                      </p>
                    ))}
                  </section>
                )}
                {(r.outstandingInfo || []).map((request, i) => (
                  <p className="notice" key={i}>
                    {request}
                  </p>
                ))}
                <div className="casebanner">
                  <GraduationIcon />
                  <div>
                    <b>{r.course}</b>
                    <small>
                      {r.university && r.university + ' · '}
                      {r.campus} · {r.level} · {r.intake}
                    </small>
                  </div>
                </div>
                <div className="nextbox">
                  <div>
                    <small>Next action</small>
                    <b>{r.next || 'Review application'}</b>
                  </div>
                  <div>
                    <small>Assigned officer</small>
                    <b>
                      {data.members.find((m) => m.id === r.owner)?.name || r.owner || 'Unassigned'}
                    </b>
                  </div>
                  <div>
                    <small>Due date</small>
                    <b>{date(r.due)}</b>
                  </div>
                </div>
                <h3>Student details</h3>
                <Values
                  r={Object.fromEntries(
                    [
                      'studentId',
                      'email',
                      'phone',
                      'whatsapp',
                      'address',
                      'country',
                      'state',
                      'city',
                      'zipCode',
                      'passportNumber',
                      'married',
                      'nationality',
                      'birthDate',
                      'currentEducation',
                      'destination',
                      'visaRefusal',
                      'enquiryNotes',
                      'preference',
                    ].map((k) => [k, r[k] || '—']),
                  )}
                />
                <h3>Application details</h3>
                <Values
                  r={{
                    route: r.route,
                    agency: data.agencies.find((g) => g.id === r.org)?.name || 'Direct',
                    source: r.source || r.route,
                    originalCounsellor: r.counsellor || '',
                    submitted: r.submitted ? date(r.submitted) : 'Draft',
                    conditions: r.conditions || '',
                    retentionHold: r.hold ? 'Active' : '',
                  }}
                />
              </>
            ) : (
              <Values r={r} />
            )}
            {r.payload && (
              <>
                <h3>Requested change</h3>
                <Values r={r.payload} />
                {r.payload.file && btn('Download supporting evidence', () => dl(r.payload.file))}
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
            {type === 'leads' &&
              data.cases
                .filter((c) => c.leadId === r.id && !c.disposed)
                .map((c) => (
                  <button key={c.id} onClick={() => open('cases', c.id)}>
                    {[c.university, c.course, c.intake, c.stage].filter(Boolean).join(' · ')}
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
                    command(type, 'check', { index: i }, r).catch((e) => notify(e.message))
                  }
                />
                {x.label}
              </label>
            ))}
            {type === 'messages' &&
              data.messages
                .filter((m) => m.parent === id)
                .map((m) => (
                  <button className="listline" key={m.id} onClick={() => open('messages', m.id)}>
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
                  <button className="listline" key={m.id} onClick={() => open('messages', m.id)}>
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
            {['mock', 'mockTwo', 'formalBooking', 'resit', 'pci', 'retest']
              .filter((op) => operations.has(op))
              .map((op) => btn(actions[op].label, operations.get(op)))}
            <h3>Interview history</h3>
            {r.history?.some(
              (e) => e.appointment || e.feedback || e.action === actions.pci.label,
            ) ? (
              <Timeline
                items={r.history.filter(
                  (e) => e.appointment || e.feedback || e.action === actions.pci.label,
                )}
              />
            ) : (
              <p>No interviews recorded yet.</p>
            )}
          </section>
        )}
        {isStudent && (
          <div className="document-library" hidden={tab !== 'Documents'}>
            <DocumentIntake record={r} submit={operations.get('submit')} />
            <h3>Document checklist</h3>
            <details className="desk-guidance">
              <summary>University and visa guidance</summary>
              <p className="notice">
                Use the applicant’s qualifications and individual UKVI checklist to determine which
                evidence applies.{' '}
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
              ['Visa requirements', r.visaRequired || []],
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
                    !r.visaRequired?.includes(k) && !(hasOffer(r) && financeEvidence.includes(k)),
                ),
              ],
              [
                'Previously recorded evidence',
                Object.keys(r.docs).filter(
                  (k) =>
                    !admissionsDocuments.includes(k) &&
                    !visaDocuments.includes(k) &&
                    !(
                      hasOffer(r) && ['Offer condition documents', ...financeEvidence].includes(k)
                    ) &&
                    !r.required.includes(k),
                ),
              ],
            ].map(([title, items], i) =>
              items.length || (i === 1 && r.stage !== 'Draft') ? (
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
                          {['Statement of purpose', 'Offer condition documents'].includes(k)
                            ? 'Specific to this university application.'
                            : 'Shared across this student’s applications in this workspace.'}
                        </small>
                        {guidance[k] && <small>{guidance[k]}</small>}
                        <small>
                          {r.required.includes(k)
                            ? 'Required for admission'
                            : r.casRequired?.includes(k)
                              ? 'Required for CAS'
                              : r.visaRequired?.includes(k)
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
            <ul className="stagepath">
              {[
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
              ].map((stage) => {
                const visited = (r.history || []).some(
                  (e) =>
                    e.stage === stage || (stage === 'Draft' && e.action === 'Application created'),
                )
                return (
                  <li key={stage} className={stage === r.stage ? 'current' : ''}>
                    <b>{stage}</b>
                    <small>
                      {stage === r.stage
                        ? 'Current stage'
                        : visited
                          ? 'Recorded in history'
                          : 'No recorded visit'}
                    </small>
                  </li>
                )
              })}
            </ul>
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
                {t.name}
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
                download('cases', e.application || id, file).catch((err) => notify(err.message))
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
        {choices.length > 0 && (!isStudent || ['Overview', 'Stages', 'Actions'].includes(tab)) && (
          <div className="recordactions">
            <h3>Available actions</h3>
            <div>{choices}</div>
          </div>
        )}
      </div>
    </Frame>
  )
}
function StudentFrame({ title, kicker, close, children }) {
  return (
    <article className="studentdashboard">
      <button className="link backtolist" onClick={close}>
        ← Applications
      </button>
      <header className="studenthero">
        <div className="eyebrow">Student dashboard</div>
        <h1>{title}</h1>
        <p>Application {kicker}</p>
      </header>
      {children}
    </article>
  )
}
function GraduationIcon() {
  return <FileText size={26} />
}
function Timeline({ items, dl }) {
  return (
    <ol className="timeline">
      {[...items].reverse().map((e, i) => (
        <li key={i}>
          <b>{e.action}</b>
          <small>
            {date(e.at)} · {e.actor}
          </small>
          <Values r={e} omit={['action', 'at', 'actor']} />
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
    [busy, B] = useState(false)
  const app = data.cases.find((a) => a.id === caseId),
    lead = type === 'leads' ? record : null
  const agencies = data.agencies.filter((g) => g.status === 'Active' && (!app || g.id === app.org))
  const recipients = [
    ...(student && app ? [app] : []),
    ...(lead ? [lead] : []),
    ...agencies.filter((g) => selected.includes(g.id)),
  ]
  const toggle = (v, k, set) => set(v.includes(k) ? v.filter((x) => x !== k) : [...v, k])
  return (
    <Modal title="Compose communication" kicker="Outbox" close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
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
                <input type="checkbox" checked={student} onChange={(e) => S(e.target.checked)} />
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
        <div className="pad">
          <h3>Delivery preview</h3>
          {recipients.map((r) => (
            <small key={r.id}>
              {r.name} ·{' '}
              {channels.map((c) => (c === 'Email' ? r.email : r.whatsapp || r.phone)).join(' · ')}
            </small>
          ))}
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
            Queued email is delivered by SMTP. WhatsApp messages stay in the outbox until a WhatsApp
            provider is connected.
          </p>
          {error && <p className="error">{error}</p>}
        </div>
        <div className="modalfoot">
          <button className="primary" disabled={busy || !recipients.length || !channels.length}>
            <Send size={16} />
            {busy ? 'Queuing…' : 'Queue communication'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
