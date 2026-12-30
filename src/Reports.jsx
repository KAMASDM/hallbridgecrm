import { studentExportRows } from './admissionsTable'
import ReportVisual from './ReportVisual'
import React, { useState, useEffect } from 'react'
import { Download, ChartNoAxesCombined } from 'lucide-react'
import { useCRM, Badge, Empty, Tabs, human } from './ui'
import { reportNames as names } from '../functions/lib/reporting'
import { run, getReport } from './service'
export function csv(name, rows) {
  const safe = (v) => {
    let s = String(v ?? '')
    if (/^[=+@\-\t\r]/.test(s)) s = "'" + s
    return '"' + s.replaceAll('"', '""') + '"'
  }
  const url = URL.createObjectURL(
    new Blob(['\uFEFF' + rows.map((r) => r.map(safe).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export default function Reports() {
  const { allowed, notify, data, open } = useCRM(),
    [tab, T] = useState(names[0]),
    [filter, F] = useState({}),
    [group, G] = useState('Agency'),
    [report, R] = useState(null),
    [failure, E] = useState('')
  useEffect(() => {
    let active = true
    R(null)
    E('')
    getReport({ tab, filter, group })
      .then((v) => active && R(v))
      .catch((e) => active && E(e.message))
    return () => {
      active = false
    }
  }, [tab, filter, group])
  const agencyNames = new Map(data.agencies.map((g) => [g.id, g.name]))
  const cohort =
    report && allowed('admissions') && tab !== names[5]
      ? data.cases.filter((a) => {
          if (!a.submitted) return false
          const day = a.submitted.slice(0, 10)
          return Object.entries(filter).every(
            ([k, v]) =>
              !v ||
              (k === 'from'
                ? day >= v
                : k === 'until'
                  ? day <= v
                  : k === 'Agency'
                    ? (a.route === 'Direct' ? 'Direct' : agencyNames.get(a.org) || a.org) === v
                    : a[k] === v),
          )
        })
      : []
  return (
    <>
      <div className="pagehead">
        <div>
          <img
            className="printbrand"
            src="/images/hallbridge-logo.png"
            alt="Hallbridge Education"
          />
          <div className="eyebrow">Intelligence</div>
          <h1>
            Reports<span>.</span>
          </h1>
          <p>Recruitment performance, partner outcomes and operational workload.</p>
        </div>
        <div className="headact">
          {allowed('export') && report && (
            <button
              className="secondary"
              onClick={async () => {
                try {
                  await run({ type: 'cases', op: 'export' })
                  window.print()
                } catch (e) {
                  notify(e)
                }
              }}
            >
              Print / Save PDF
            </button>
          )}
          {allowed('export') && report && (
            <button
              className="secondary"
              onClick={async () => {
                try {
                  await run({ type: 'cases', op: 'export' })
                  csv(tab, [
                    [tab, report.dateBasis, report.refreshed],
                    ...Object.entries(filter).filter(([, v]) => v),
                    ...report.sections.flatMap((s) => [[s.label], s.head, ...s.rows, []]),
                    ...(cohort.length
                      ? [
                          ['Submitted applications in this cohort'],
                          ['Application reference', 'Place of Issue'],
                          ...studentExportRows(cohort, ['id', 'placeOfIssue']).map((a) => [
                            a.id,
                            a.placeOfIssue,
                          ]),
                        ]
                      : []),
                  ])
                  notify('Report exported')
                } catch (e) {
                  notify(e)
                }
              }}
            >
              <Download size={16} />
              Export CSV
            </button>
          )}
        </div>
      </div>
      <Tabs items={names} value={tab} change={T} label="Reports" />
      <details className="card reportfilters">
        <summary>
          <span>Filter report and choose breakdown</span>
          {Object.values(filter).some(Boolean) && (
            <em>{Object.values(filter).filter(Boolean).length}</em>
          )}
        </summary>
        <section className="filtergrid">
          {['intake', 'campus', 'level', 'course', 'state', 'city', 'Agency', 'route'].map((k) => (
            <label key={k}>
              {human(k)}
              <select
                value={filter[k] || ''}
                onChange={(e) => F({ ...filter, [k]: e.target.value })}
              >
                <option value="">All</option>
                {(report?.choices?.[k] || [filter[k]].filter(Boolean)).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
          {['from', 'until'].map((k) => (
            <label key={k}>
              {human(k)}
              <input
                type="date"
                value={filter[k] || ''}
                onChange={(e) => F({ ...filter, [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Breakdown
            <select value={group} onChange={(e) => G(e.target.value)}>
              {['Agency', 'campus', 'intake', 'level', 'course', 'state', 'city', 'route'].map(
                (x) => (
                  <option key={x} value={x}>
                    {human(x)}
                  </option>
                ),
              )}
            </select>
          </label>
          {Object.values(filter).some(Boolean) && (
            <button className="secondary" onClick={() => F({})}>
              Clear filters
            </button>
          )}
        </section>
      </details>
      {allowed('admissions') && report && tab !== names[5] && (
        <details key={tab + JSON.stringify(filter)} className="card reportfilters cohort">
          <summary>Submitted applications in this cohort ({cohort.length})</summary>
          <Cohort rows={cohort} open={open} />
        </details>
      )}
      {failure && (
        <p className="error" role="alert">
          {failure}
        </p>
      )}
      {!report && !failure && (
        <div className="card skeleton" role="status">
          <span className="sr">Loading report…</span>
          <i />
          <i />
          <i />
          <i />
        </div>
      )}
      {report?.sections.map(({ label, head, rows }) => (
        <section className="card reportcard" key={label}>
          <div className="cardhead">
            <div>
              <div className="eyebrow">
                <ChartNoAxesCombined size={13} />
                Management information
              </div>
              <h2>{label}</h2>
              <small>
                {Object.entries(filter)
                  .filter(([k, v]) => v && !['from', 'until'].includes(k))
                  .map(([k, v]) => k + ' · ' + v)
                  .join(' / ')}{' '}
                {report.dateBasis} · {filter.from || 'Beginning'} to {filter.until || 'present'} ·
                Refreshed {new Date(report.refreshed).toLocaleString()}
              </small>
            </div>
          </div>
          <ReportVisual key={label + group} label={label} head={head} rows={rows} />
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  {head.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    {head.map((_, j) => (
                      <td key={j}>{r[j] ?? ''}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <Empty />}
          </div>
        </section>
      ))}
    </>
  )
}

function Cohort({ rows, open }) {
  const [page, setPage] = useState(0)
  const last = Math.max(0, Math.ceil(rows.length / 15) - 1),
    index = Math.min(page, last)
  return (
    <>
      {rows.slice(index * 15, index * 15 + 15).map((r) => (
        <button key={r.id} className="listline" onClick={() => open('cases', r.id)}>
          <span>
            {r.name}
            <small>
              {r.id} · {r.course}
            </small>
          </span>
          <Badge value={r.stage} />
        </button>
      ))}
      {last > 0 && (
        <div className="coachbuttons">
          <button className="secondary" disabled={!index} onClick={() => setPage(index - 1)}>
            Previous
          </button>
          <small>
            {index + 1} / {last + 1}
          </small>
          <button
            className="secondary"
            disabled={index === last}
            onClick={() => setPage(index + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  )
}
