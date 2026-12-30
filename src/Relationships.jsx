import React, { useState } from 'react'
import { hasOffer, interviewStages, paidPence } from '../functions/lib/postApplication'
import { chatAdmin } from '../functions/lib/engine'
import { internal } from '../functions/lib/catalog'
import { CaseTable } from './Dashboard'
import { run, previewEmail } from './service'
import { useCRM, date } from './ui'
import { applicationExportColumns, admissionsRows, exportWorkbook } from './admissionsTable'

function Filters({ fields, rows, values, change }) {
  return (
    <div className="facetbar">
      {Object.entries(fields).map(([k, label]) => (
        <label key={k}>
          {label}
          <select
            aria-label={label}
            value={values[k] || ''}
            onChange={(e) => change({ ...values, [k]: e.target.value })}
          >
            <option value="">All</option>
            {[...new Set(rows.map((r) => r[k]).filter(Boolean))].sort().map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  )
}
const matches = (row, filters) => Object.entries(filters).every(([k, v]) => !v || row[k] === v)
const stages = [
  'Application Received',
  'Offer Issued',
  'Pre-CAS Interview',
  'Deposit Paid',
  'CAS Issued',
  'Visa Granted',
  'Enrolled',
]
function reached(row) {
  const history = new Set([row.stage, ...(row.history || []).map((e) => e.stage)])
  return [
    !!row.submitted || history.has('Submitted') || history.has('Application Received'),
    hasOffer(row),
    interviewStages.some((s) => history.has(s)),
    paidPence(row) > 0 ||
      history.has('University funds confirmed') ||
      history.has('Financial and TB documents'),
    history.has('CAS issued') || history.has('CAS Issued'),
    history.has('Visa granted') || history.has('Visa Issued'),
    history.has('Enrolled') || history.has('Enrolment Done'),
  ]
}
export function Pipeline() {
  const { data, allowed, notify } = useCRM()
  const [filters, setFilters] = useState({}),
    [focus, setFocus] = useState(null)
  const rows = admissionsRows(
    'cases',
    data.cases.filter((a) => a.org !== internal && !a.disposed),
    data,
  )
  const filtered = rows.filter((r) => matches(r, filters))
  const groups = [...new Map(filtered.map((r) => [r.agentKey, r.channel]))]
  const detail = filtered.filter(
    (r) => !focus || (r.agentKey === focus.org && reached(r)[focus.stage]),
  )
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Agent application pipeline</h1>
          <p>
            Each stage counts distinct students. Percentages show the share of received students who
            reached that stage.
          </p>
        </div>
      </div>
      <section className="card">
        <Filters
          rows={rows}
          fields={{
            channel: 'Agent',
            country: 'Country',
            course: 'Course',
            campus: 'Campus',
            intake: 'Intake',
          }}
          values={filters}
          change={(v) => {
            setFilters(v)
            setFocus(null)
          }}
        />
        <div className="tablewrap">
          <table className="recordtable fullcolumns">
            <thead>
              <tr>
                <th>Agent</th>
                {stages.map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map(([org, name]) => {
                const sets = stages.map(() => new Set())
                filtered
                  .filter((r) => r.agentKey === org)
                  .forEach((r) =>
                    reached(r).forEach((yes, i) => {
                      if (yes) sets[i].add(r.studentId || r.id)
                    }),
                  )
                return (
                  <tr key={org}>
                    <td>{name}</td>
                    {sets.map((set, i) => (
                      <td key={i} data-label={stages[i]}>
                        <button
                          className="rowbtn"
                          onClick={() => setFocus({ org, stage: i, name })}
                        >
                          {set.size}
                        </button>
                        <small>
                          {sets[0].size
                            ? Math.round(
                                (100 * [...set].filter((k) => sets[0].has(k)).length) /
                                  sets[0].size,
                              ) + '%'
                            : '—'}
                        </small>
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <div className="cardhead">
          <h2>{focus ? focus.name + ' · ' + stages[focus.stage] : 'Student records'}</h2>
          {focus && <button onClick={() => setFocus(null)}>All stages</button>}
          {allowed('export') && (
            <button
              onClick={async () => {
                try {
                  if (previewEmail)
                    await run({ type: 'cases', op: 'exportTable', data: { pipeline: true } })
                  exportWorkbook('Agent pipeline', applicationExportColumns, detail)
                } catch (e) {
                  notify(e)
                }
              }}
            >
              Export Excel
            </button>
          )}
        </div>
        <CaseTable prepared rows={detail} />
      </section>
    </>
  )
}

export function StaffNotices() {
  const { data, actor, command, notify, open } = useCRM(),
    admin = chatAdmin(actor)
  const [criteria, setCriteria] = useState({}),
    [audience, setAudience] = useState('All staff'),
    [individuals, select] = useState([]),
    [title, setTitle] = useState(''),
    [body, setBody] = useState(''),
    [busy, setBusy] = useState(false)
  const employees = new Map(data.employees.map((e) => [e.email, e]))
  const people = data.members
    .filter((m) => m.org === internal && m.status === 'Active')
    .map((m) => ({
      ...employees.get(m.email),
      ...m,
      role: data.roles.find((r) => r.id === m.roleId || r.preset === m.roleId)?.name || m.roleId,
    }))
  const recipients = people.filter(
    (m) =>
      audience === 'All staff' ||
      (matches(m, criteria) && (!individuals.length || individuals.includes(m.email))),
  )
  async function publish(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await command('staffNotices', 'publish', {
        title,
        text: body,
        recipients: recipients.map((m) => m.email),
      })
      setTitle('')
      setBody('')
    } catch (e) {
      notify(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="pagehead">
        <h1>Staff announcements</h1>
      </div>
      {admin && (
        <form className="card pad staffcompose" onSubmit={publish}>
          <h2>Send an announcement</h2>
          <label>
            Audience
            <select value={audience} onChange={(e) => setAudience(e.target.value)}>
              <option>All staff</option>
              <option>Selected staff</option>
            </select>
          </label>
          {audience === 'Selected staff' && (
            <>
              <Filters
                fields={{
                  department: 'Department',
                  country: 'Country',
                  team: 'Team',
                  role: 'Role',
                  location: 'Location',
                }}
                rows={people}
                values={criteria}
                change={setCriteria}
              />
              <label>
                Individual recipients
                <select
                  multiple
                  value={individuals}
                  onChange={(e) => select([...e.target.selectedOptions].map((o) => o.value))}
                >
                  {people
                    .filter((m) => matches(m, criteria))
                    .map((m) => (
                      <option key={m.email} value={m.email}>
                        {m.name}
                      </option>
                    ))}
                </select>
              </label>
            </>
          )}
          <label>
            Headline
            <input required value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            Message
            <textarea required value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
          <button className="primary" disabled={busy || !recipients.length}>
            Send to {recipients.length} staff
          </button>
        </form>
      )}
      <section className="card pad">
        <h2>My announcements</h2>
        {data.staffNotices
          .filter((n) => n.recipient === actor.email)
          .sort((a, b) => b.created.localeCompare(a.created))
          .map((n) => (
            <details
              key={n.id}
              onToggle={(e) => {
                if (e.currentTarget.open && !n.readAt)
                  command('staffNotices', 'read', {}, n).catch(notify)
              }}
            >
              <summary>
                {n.name} · {n.readAt ? 'Read' : 'Unread'}
              </summary>
              <small>
                {n.sender} · {date(n.delivered)}
              </small>
              <p className="pre">{n.text}</p>
              {n.caseId && data.cases.some((r) => r.id === n.caseId) && (
                <button type="button" onClick={() => open('cases', n.caseId)}>
                  Open application
                </button>
              )}
            </details>
          ))}
      </section>
      {admin && (
        <section className="card pad">
          <h2>Delivery and read status</h2>
          <div className="tablewrap">
            <table className="recordtable fullcolumns">
              <thead>
                <tr>
                  {['Announcement', 'Recipient', 'Delivered', 'Read'].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.staffNotices.map((n) => (
                  <tr key={n.id}>
                    <td>{n.name}</td>
                    <td data-label="Recipient">{n.recipient}</td>
                    <td data-label="Delivered">{date(n.delivered)}</td>
                    <td data-label="Read">{n.readAt ? date(n.readAt) : 'Unread'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}
