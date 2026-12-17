import React, { useState } from 'react'
import { CancelButton, Modal, useCRM } from './ui'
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
  const included = rows.filter((r) => r.selected !== false)
  const unfilled = included.filter((r) => ['paidDays', 'pf', 'tax', 'tds'].some((k) => r[k] === ''))
  return (
    <Modal
      wide
      intakeLayout
      dirty={Object.keys(edits).length > 0 && !busy}
      title="Prepare monthly payroll"
      kicker="People operations"
      busy={busy}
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
        <div className="intake-scroll">
          <section className="intake-group fields">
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
          </section>
          <div className="tablewrap payrolltable">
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
            <div className="empty">
              All eligible employees already have a payslip for this month.
            </div>
          )}
        </div>
        <div className="formdock">
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {included.length > 0 && (
            <div className={'formstatus' + (unfilled.length ? '' : ' complete')}>
              <div className="formmeter" aria-hidden="true">
                <i
                  style={{
                    width: (100 * (included.length - unfilled.length)) / included.length + '%',
                  }}
                />
              </div>
              <p aria-live="polite">
                {unfilled.length
                  ? 'Enter deductions for ' +
                    unfilled
                      .slice(0, 3)
                      .map((r) => r.name)
                      .join(', ') +
                    (unfilled.length > 3 ? ' and ' + (unfilled.length - 3) + ' more' : '')
                  : included.length + ' payslips ready to calculate'}
              </p>
            </div>
          )}
          <div className="modalfoot">
            <CancelButton disabled={busy} />
            <button className="primary" disabled={busy || !rows.some((r) => r.selected !== false)}>
              {busy ? 'Calculating…' : 'Create draft payslips'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
