import React, { useState } from 'react'
import { Modal, useCRM } from './ui'
import { attendanceDays } from '../functions/lib/people.js'
export default function PayrollRun({ close }) {
  const { data, command } = useCRM(),
    [month, M] = useState(new Date().toISOString().slice(0, 7)),
    [edits, E] = useState({}),
    [error, X] = useState(''),
    [busy, B] = useState(false)
  const employees = data.employees.filter(
    (e) =>
      e.date <= month + '-31' &&
      (!e.exitDate || e.exitDate >= month + '-01') &&
      !data.payroll.some((p) => p.employee === e.id && p.month === month),
  )
  const rows = employees.map((e) => ({
    employee: e.id,
    name: e.name,
    ...attendanceDays(
      e,
      month,
      data.attendance.filter((a) => a.employee === e.id),
    ),
    pf: '',
    tax: '',
    tds: '',
    ...edits[e.id],
  }))
  return (
    <Modal
      wide
      title="Prepare monthly payroll"
      kicker="People operations"
      close={() => !busy && close()}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          B(true)
          try {
            await command('payroll', 'payrun', {
              month,
              rows: rows.filter((r) => r.selected !== false),
            })
            close()
          } catch (ex) {
            X(ex.message)
          } finally {
            B(false)
          }
        }}
      >
        <div className="pad">
          <label>
            Payroll month
            <input
              type="month"
              required
              value={month}
              onChange={(e) => {
                M(e.target.value)
                E({})
              }}
            />
          </label>
          <p>
            Review attendance-based payable days and enter deductions in INR. Approved bonuses are
            included when drafts are calculated.
          </p>
        </div>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                {[
                  'Include',
                  'Employee',
                  'Payable days',
                  'PF',
                  'Professional tax',
                  'Income tax',
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const edit = (k, v) =>
                  E({ ...edits, [r.employee]: { ...edits[r.employee], [k]: v } })
                return (
                  <tr key={r.employee}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={'Include ' + r.name}
                        checked={r.selected !== false}
                        onChange={(e) => edit('selected', e.target.checked)}
                      />
                    </td>
                    <td>{r.name}</td>
                    {['paidDays', 'pf', 'tax', 'tds'].map((k) => (
                      <td key={k}>
                        <input
                          style={{ width: 75 }}
                          aria-label={r.name + ' ' + k}
                          type="number"
                          min="0"
                          step="0.01"
                          required={r.selected !== false}
                          value={r[k]}
                          onChange={(e) => edit(k, e.target.value)}
                        />
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <div className="empty">All eligible employees already have a payslip for this month.</div>
        )}
        {error && <p className="error">{error}</p>}
        <div className="modalfoot">
          <button className="primary" disabled={busy || !rows.some((r) => r.selected !== false)}>
            {busy ? 'Calculating…' : 'Create draft payslips'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
