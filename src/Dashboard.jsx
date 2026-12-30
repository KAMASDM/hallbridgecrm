import { journeyStages } from '../functions/lib/applicationWorkflow.js'
import { reached } from '../functions/lib/reporting.js'
import NoticeDetails from './NoticeDetails'
import { isPartnerNotice } from '../functions/lib/noticeActivity.js'
import { applicationColumns, enquiryColumns, admissionsRows } from './admissionsTable'
import { hasOffer } from '../functions/lib/postApplication.js'
import React, { useState } from 'react'
import {
  Files,
  GraduationCap,
  MailCheck,
  Clock3,
  ArrowUpRight,
  ChevronRight,
  CircleAlert,
  Plus,
  UserRoundX,
  CalendarDays,
  ArrowRight,
  Activity,
  Layers3,
} from 'lucide-react'
import { Badge, date, Due, Empty, LinkBtn, useCRM } from './ui'
import { today } from './context'
export const milestone = reached
export function CaseTable({
  rows,
  type = 'cases',
  prepared = false,
  selected,
  toggle,
  recent = false,
}) {
  const { open, data } = useCRM()
  const columns = Object.entries(type === 'leads' ? enquiryColumns : applicationColumns).filter(
    ([key]) => !recent || (key !== 'studentId' && key !== 'status'),
  )
  const records = prepared ? rows : admissionsRows(type, rows, data)
  return records.length ? (
    <div className="tablewrap">
      <table className="recordtable fullcolumns">
        <thead>
          <tr>
            {selected && <th>Select</th>}
            {columns.map(([, title]) => (
              <th key={title}>{title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.id} onClick={() => open(type, r.id)}>
              {selected && (
                <td onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    aria-label={'Select ' + (r.taskName || r.name || r.id)}
                    checked={selected.includes(r.id)}
                    onChange={() => toggle(r.id)}
                  />
                </td>
              )}
              {columns.map(([k, label]) => (
                <td key={k} data-label={label}>
                  {k === 'name' ? (
                    <>
                      <button
                        className="rowbtn"
                        onClick={(e) => {
                          e.stopPropagation()
                          open(type, r.id)
                        }}
                      >
                        {r.name || 'General task'}
                      </button>
                      {recent && <Badge value={r.status} />}
                      {r.taskName && <small>{r.taskName}</small>}
                    </>
                  ) : k === 'due' ? (
                    <span title={date(r.due)}>
                      <Due value={r.due} done={r.status === 'Done' || !!r.closed} />
                    </span>
                  ) : k === 'status' ? (
                    <Badge value={r.status} />
                  ) : (
                    (k === 'owner' ? r.ownerName : r[k]) || '—'
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty text="No records in this view." />
  )
}
export function StageDashboard() {
  const { data } = useCRM()
  const [route, setRoute] = useState('All')
  const [selectedStage, setStage] = useState('')
  const applications = data.cases.filter((r) => !r.disposed)
  const stages = [...new Set([...journeyStages, ...applications.map((r) => r.stage)])]
  const rows = applications.filter(
    (r) => route === 'All' || (r.org === 'hallbridge' ? 'Direct' : 'Agent') === route,
  )
  const counts = new Map()
  for (const row of rows) counts.set(row.stage, (counts.get(row.stage) || 0) + 1)
  return (
    <>
      <div className="pagehead">
        <h1>Hallbridge stage dashboard</h1>
      </div>
      <section className="card pad">
        <div className="cardhead">
          <h2>Applications by current stage</h2>
          <label>
            Application source{' '}
            <select value={route} onChange={(e) => setRoute(e.target.value)}>
              <option value="All">Agent and Direct</option>
              <option>Agent</option>
              <option>Direct</option>
            </select>
          </label>
        </div>
        <p>{rows.length} applications</p>
        <div className="tablewrap">
          <table className="recordtable">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Applications</th>
              </tr>
            </thead>
            <tbody>
              {stages.map((stage) => (
                <tr key={stage}>
                  <td>
                    <button className="rowbtn" onClick={() => setStage(stage)}>
                      {stage}
                    </button>
                  </td>
                  <td>{counts.get(stage) || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <div className="cardhead">
          <h2>{selectedStage || 'All applications'}</h2>
          {selectedStage && <button onClick={() => setStage('')}>Show all stages</button>}
        </div>
        <CaseTable rows={rows.filter((r) => !selectedStage || r.stage === selectedStage)} />
      </section>
    </>
  )
}

export function Dashboard() {
  const { actor, data, nav, open, create, allowed, form, command } = useCRM(),
    [noticeDetails, setNoticeDetails] = useState(null),
    [period, sp] = useState(6),
    [intake, si] = useState('')
  const apps = data.cases.filter((a) => !intake || a.intake === intake),
    submitted = apps.filter((a) => a.submitted),
    offers = apps.filter(hasOffer),
    enrolled = apps.filter((a) => milestone(a, 'Enrolled')),
    tasks = data.tasks
      .filter((t) => t.status !== 'Done' && (!intake || apps.some((a) => a.id === t.caseId)))
      .sort((a, b) => a.due.localeCompare(b.due))
  const now = today(),
    late = tasks.filter((t) => t.due && t.due < now).length,
    dueToday = tasks.filter((t) => t.due === now).length,
    unowned = tasks.filter((t) => !t.owner).length
  const notices = data.messages
    .filter((m) => isPartnerNotice(m) && !['Archived', 'Draft'].includes(m.status))
    .sort((a, b) => b.created.localeCompare(a.created))
  const requests = apps.flatMap((app) =>
    Object.entries(app.docs || {})
      .filter(([, doc]) => doc.status === 'Replacement requested')
      .map(([name, doc]) => ({ app, name, doc })),
  )
  function postNotice() {
    const agencies = data.agencies.filter(
      (g) => g.status === 'Active' && g.announcements === 'Opted in',
    )
    form({
      title: 'Post a notice',
      fields: [
        {
          key: 'category',
          label: 'Category',
          type: 'select',
          options: [
            ['agency', 'Update'],
            ['concern', 'Concern'],
            ['appreciation', 'Appreciation'],
          ],
          required: true,
        },
        { key: 'title', label: 'Headline', required: true },
        { key: 'text', label: 'Message', type: 'textarea', required: true },
        { key: 'file', label: 'Attachment', type: 'file' },
        {
          key: 'audience',
          label: 'Audience',
          type: 'select',
          options: [['all', 'All opted-in agencies'], ...agencies.map((g) => [g.id, g.name])],
          required: true,
        },
      ],
      initial: { category: 'agency' },
      save: (d) =>
        command('messages', 'postNotice', {
          ...d,
          recipients: d.audience === 'all' ? agencies.map((g) => g.id) : [d.audience],
        }),
    })
  }
  const months = Array.from({ length: period }, (_, i) => {
    const m = new Date()
    m.setDate(1)
    m.setMonth(m.getMonth() - period + 1 + i)
    const key = m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0')
    return {
      label: m.toLocaleString('en', { month: 'short' }),
      direct: submitted.filter((a) => a.submitted.startsWith(key) && a.route === 'Direct').length,
      agency: submitted.filter((a) => a.submitted.startsWith(key) && a.route === 'Agency').length,
    }
  })
  const max = Math.max(4, ...months.map((m) => m.direct + m.agency)),
    scale = Math.ceil(max / 4) * 4
  return (
    <>
      <div className="pagehead">
        <div>
          <div className="eyebrow">
            <span className="alive" />
            Admissions workspace
          </div>
          <h1>
            Admissions overview<span>.</span>
          </h1>
          <p>Your recruitment pipeline and the work that needs attention.</p>
        </div>
        <div className="headact">
          <label className="selecticon">
            <CalendarDays size={15} />
            <select aria-label="Filter intake" value={intake} onChange={(e) => si(e.target.value)}>
              <option value="">All intakes</option>
              {[...new Set(data.courses.map((x) => x.intake))].map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </label>
          {allowed('intake') && (
            <button className="primary" onClick={() => create('cases')}>
              <Plus size={17} />
              New application
            </button>
          )}
        </div>
      </div>
      {allowed('messages') && (
        <section className="card homequeue">
          <div className="cardhead">
            <h2>Partner noticeboard</h2>
            {actor.org === 'hallbridge' && allowed('access') && (
              <button className="secondary" onClick={postNotice}>
                Post a notice
              </button>
            )}
          </div>
          {notices.slice(0, 5).map((m) => (
            <div key={m.id} className="notice-row">
              <button className="listline" onClick={() => open('messages', m.id)}>
                <span>
                  {m.subject}
                  <small>
                    {actor.org === 'hallbridge'
                      ? m.name
                      : (m.readBy || []).includes(actor.email)
                        ? 'Read'
                        : 'Unread'}{' '}
                    · {date(m.created)}
                    {m.file && ' · Attachment: ' + m.file.name}
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
              {actor.org === 'hallbridge' &&
                actor.roleId === 'administrator' &&
                allowed('access') && (
                  <button className="action-chip" onClick={() => setNoticeDetails(m)}>
                    See details
                  </button>
                )}
            </div>
          ))}
          {noticeDetails && (
            <NoticeDetails
              key={noticeDetails.id}
              notice={noticeDetails}
              close={() => setNoticeDetails(null)}
            />
          )}
          {!notices.length && <Empty text="No partner notices yet." />}
        </section>
      )}
      <div className="stats">
        {[
          [Files, 'Applications', submitted.length, 'Submitted applications', 'cases'],
          [MailCheck, 'Offers issued', offers.length, 'University offers', 'cases'],
          [GraduationCap, 'Enrolments', enrolled.length, 'Confirmed students', 'reports'],
          [Clock3, 'Open tasks', tasks.length, 'Across the work queue', 'tasks'],
        ].map(([Icon, title, value, desc, page], i) => (
          <button
            className={'stat s' + i}
            key={title}
            onClick={() =>
              nav(
                allowed(page === 'reports' ? 'reports' : page === 'tasks' ? 'tasks' : 'admissions')
                  ? page
                  : 'home',
                title === 'Offers issued' ? 'Offered' : '',
              )
            }
          >
            <div>
              <span className="statIcon">
                <Icon size={18} />
              </span>
              <span>{title}</span>
              <ArrowUpRight className="statarr" size={14} />
            </div>
            <strong>{value.toLocaleString()}</strong>
            <small>{desc}</small>
          </button>
        ))}
      </div>
      {allowed('tasks') && (
        <div className="focusstrip" role="group" aria-label="Work that needs attention">
          {[
            [CircleAlert, late, 'Overdue', late ? 'red' : 'clear'],
            [Files, tasks.length, 'Pending', 'clear'],
            [
              MailCheck,
              data.tasks.filter(
                (t) => t.status === 'Done' && (!intake || apps.some((a) => a.id === t.caseId)),
              ).length,
              'Completed',
              'clear',
            ],
            [Clock3, dueToday, 'Due today', dueToday ? 'amber' : 'clear'],
            [UserRoundX, unowned, 'Unassigned', unowned ? 'amber' : 'clear'],
          ].map(([Icon, n, name, shade]) => (
            <button key={name} className={shade} onClick={() => nav('tasks', name)}>
              <Icon size={18} />
              <b>{n}</b>
              <span>{name}</span>
              <ChevronRight size={15} />
            </button>
          ))}
        </div>
      )}
      {allowed('admissions') && (
        <section className="card recent-applications recent-records">
          <div className="cardhead">
            <h2>Recent applications</h2>
            <LinkBtn onClick={() => nav('cases')}>View applications</LinkBtn>
          </div>
          <CaseTable
            recent
            rows={[...apps]
              .sort((a, b) =>
                (b.updated || b.created || '').localeCompare(a.updated || a.created || ''),
              )
              .slice(0, 5)}
          />
        </section>
      )}
      <div className="midgrid">
        <section className="card chartcard">
          <div className="cardhead">
            <div>
              <div className="eyebrow">
                <Activity size={13} />
                Recruitment
              </div>
              <h2>Application volume</h2>
            </div>
            <select aria-label="Chart period" value={period} onChange={(e) => sp(+e.target.value)}>
              <option value="6">Last 6 months</option>
              <option value="3">Last 3 months</option>
              <option value="12">Last 12 months</option>
            </select>
          </div>
          <div className="legend">
            <span>
              <i />
              Direct students
            </span>
            <span>
              <i />
              Agency referrals
            </span>
          </div>
          <div
            className="chart"
            role="img"
            aria-label={months
              .map((m) => m.label + ': ' + m.direct + ' direct, ' + m.agency + ' agency')
              .join('. ')}
          >
            <div className="axis">
              {[4, 3, 2, 1, 0].map((i) => (
                <span key={i}>{(scale * i) / 4}</span>
              ))}
            </div>
            <div className="plot">
              <div className="gridlines">
                {[1, 2, 3, 4, 5].map((i) => (
                  <i key={i} />
                ))}
              </div>
              <div className="bars">
                {months.map((m, i) => (
                  <div className="barCol" key={i}>
                    <div
                      className="stack"
                      title={m.label + ' · ' + (m.direct + m.agency) + ' applications'}
                      style={{ height: (100 * (m.direct + m.agency)) / scale + '%' }}
                    >
                      <i style={{ flex: m.agency }} />
                      <b style={{ flex: m.direct }} />
                    </div>
                    <label>{m.label}</label>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
        <section className="card attention">
          <div className="cardhead">
            <div>
              <div className="eyebrow">
                <Layers3 size={13} />
                Work queue
              </div>
              <h2>Needs attention</h2>
            </div>
            <span className="count">{tasks.length}</span>
          </div>
          <div className="attlist">
            {tasks.length ? (
              tasks.slice(0, 4).map((t) => (
                <button key={t.id} onClick={() => open('tasks', t.id)}>
                  <span
                    className={
                      'taskicon ' + (t.due && t.due < now ? 'late' : t.due === now ? 'soon' : '')
                    }
                  >
                    {t.due && t.due < now ? <CircleAlert size={17} /> : <CalendarDays size={17} />}
                  </span>
                  <span>
                    <b>{t.name}</b>
                    <small>
                      {apps.find((a) => a.id === t.caseId)?.name || t.caseId || 'General task'}
                    </small>
                  </span>
                  <Due value={t.due} />
                </button>
              ))
            ) : (
              <Empty text="Your work queue is clear." />
            )}
          </div>
          {allowed('tasks') && (
            <button className="panelLink" onClick={() => nav('tasks')}>
              Open work queue
              <ArrowRight size={15} />
            </button>
          )}
        </section>
      </div>
      {actor.org !== 'hallbridge' && allowed('admissions') && (
        <section className="card homequeue">
          <div className="cardhead">
            <h2>Student updates</h2>
          </div>
          {apps
            .flatMap((app) => (app.history || []).map((e) => ({ app, e })))
            .sort((a, b) => String(b.e.at).localeCompare(String(a.e.at)))
            .slice(0, 5)
            .map(({ app, e }, i) => (
              <button className="listline" key={app.id + i} onClick={() => open('cases', app.id)}>
                <span>
                  {app.name}
                  <small>
                    {e.action} · {date(e.at)}
                  </small>
                </span>
                <ArrowRight size={16} />
              </button>
            ))}
        </section>
      )}
      {allowed('admissions') && requests.length > 0 && (
        <section className="card homequeue">
          <div className="cardhead">
            <h2>Replacement requests</h2>
          </div>
          {requests.map(({ app, name, doc }) => (
            <button key={app.id + name} className="listline" onClick={() => open('cases', app.id)}>
              <span>
                {app.name} · {name}
                <small>{doc.reason}</small>
              </span>
              <ArrowRight size={16} />
            </button>
          ))}
        </section>
      )}
    </>
  )
}
