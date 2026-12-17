import React, { useRef, useState } from 'react'
import { forms } from '../functions/lib/forms'
import { previewCourseCsv } from './courseCsv'
import { run } from './service'
import { Badge, Modal, useCRM } from './ui'

export default function CourseImport({ close }) {
  const { data, refresh } = useCRM()
  const [rows, setRows] = useState([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [page, setPage] = useState(0)
  const lock = useRef(false)
  const ready = rows.filter((r) => ['Create', 'Update'].includes(r.status))
  const counts = rows.reduce(
    (out, row) => ({ ...out, [row.status]: (out[row.status] || 0) + 1 }),
    {},
  )
  async function read(file) {
    setError('')
    setRows([])
    setPage(0)
    if (!file) return
    setBusy(true)
    try {
      if (file.size > 5 * 1024 * 1024) throw Error('Choose a CSV smaller than 5 MB.')
      setRows(previewCourseCsv(await file.text(), data.courses))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function save() {
    if (lock.current || !ready.length) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      for (let i = 0; i < ready.length; i += 25) {
        const batch = ready.slice(i, i + 25)
        const results = await run({
          type: 'courses',
          op: 'bulkImport',
          data: {
            rows: batch.map((r) => ({
              values: r.values,
              id: r.id || '',
              version: r.version || '',
            })),
          },
        })
        const done = new Map(batch.map((r, n) => [r.number, results[n]]))
        setRows((old) => old.map((r) => (done.has(r.number) ? { ...r, ...done.get(r.number) } : r)))
      }
    } catch (e) {
      setError(e.message + ' Completed batches are saved. Retry the remaining rows.')
    } finally {
      try {
        await refresh()
      } finally {
        lock.current = false
        setBusy(false)
      }
    }
  }
  return (
    <Modal
      title="Bulk upload courses"
      kicker="Course master"
      wide
      busy={busy}
      close={() => !busy && close()}
    >
      <div className="pad importbody">
        <a className="secondary" href="/course-import-template.csv" download>
          Download sample CSV
        </a>
        <p>
          Replace the example row with your courses. Match an intake using awarding university,
          course name, campus, study level and intake. Blank optional cells keep existing details.
        </p>
        <details>
          <summary>Column formats and document names</summary>
          <p>
            Use UG or PG for study level, YYYY-MM-DD for dates, and a full HTTPS course URL.
            Separate document names with a vertical bar ( | ). Supported names:{' '}
            {forms.courses.find((f) => f.key === 'required').options.join(', ')}.
          </p>
        </details>
        <label>
          Upload completed CSV
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files[0]
              e.target.value = ''
              read(file)
            }}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {rows.length > 0 && (
          <>
            <p role="status">
              {Object.entries(counts)
                .map(([s, n]) => s + ' ' + n)
                .join(' · ')}
            </p>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>CSV row</th>
                    <th>Course</th>
                    <th>Action</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(page * 30, page * 30 + 30).map((r) => (
                    <tr key={r.number}>
                      <td>{r.number}</td>
                      <td>
                        {r.name || '—'}
                        {r.values && (
                          <small>
                            {[
                              r.values.university,
                              r.values.campus,
                              r.values.level,
                              r.values.intake,
                            ].join(' · ')}
                          </small>
                        )}
                      </td>
                      <td>
                        <Badge value={r.status} />
                      </td>
                      <td>
                        {r.reason ||
                          (r.status === 'Update'
                            ? Object.keys(r.changes)
                                .map((k) => forms.courses.find((f) => f.key === k).label)
                                .join(', ')
                            : '')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 30 && (
              <div className="coachbuttons">
                <button
                  className="secondary"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </button>{' '}
                Page {page + 1} of {Math.ceil(rows.length / 30)}{' '}
                <button
                  className="secondary"
                  disabled={(page + 1) * 30 >= rows.length}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </button>
              </div>
            )}
            <button className="primary" disabled={busy || !ready.length} onClick={save}>
              {busy
                ? 'Saving…'
                : 'Import ' + ready.length + ' ' + (ready.length === 1 ? 'course' : 'courses')}
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}
