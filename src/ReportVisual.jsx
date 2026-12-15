import { chartData } from '../functions/lib/reportVisual'
import React, { useState } from 'react'
export default function ReportVisual({ head, rows, label }) {
  const [selected, select] = useState('')
  const chart = chartData(head, rows, selected)
  if (!chart) return null
  const { dims, metrics, metric, points, max } = chart
  return (
    <figure className="reportvisual" aria-label={label + ' chart'}>
      <figcaption>
        <strong>{dims.length ? metric.name : label}</strong>
        {metrics.length > 1 && !!dims.length && (
          <label>
            Measure{' '}
            <select value={metric.name} onChange={(e) => select(e.target.value)}>
              {metrics.map((m) => (
                <option key={m.name}>{m.name}</option>
              ))}
            </select>
          </label>
        )}
      </figcaption>
      {points.slice(0, 12).map(([name, value], i) => (
        <div className="reportbar" key={i}>
          <span>{name}</span>
          <div>
            <i style={{ width: ((parseFloat(value) || 0) / max) * 100 + '%' }} />
          </div>
          <b>{value}</b>
        </div>
      ))}
      {points.length > 12 && (
        <small>First 12 groups shown. The table includes all {points.length}.</small>
      )}
    </figure>
  )
}
