import { chartData } from './reportVisual.js'
import { esc, renderMessage } from './catalog.js'
export function moveDate(date, cadence, direction, anchorDay) {
  const d = new Date(date + 'T12:00:00Z')
  if (cadence === 'Weekly') d.setUTCDate(d.getUTCDate() + 7 * direction)
  else {
    const day = anchorDay || d.getUTCDate()
    d.setUTCDate(1)
    d.setUTCMonth(d.getUTCMonth() + direction)
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
    d.setUTCDate(Math.min(day, last))
  }
  return d.toISOString().slice(0, 10)
}
export function reportPeriod(date, cadence, previousDue) {
  const end = new Date(date + 'T12:00:00Z')
  end.setUTCDate(end.getUTCDate() - 1)
  return { from: previousDue || moveDate(date, cadence, -1), until: end.toISOString().slice(0, 10) }
}
export function reportMessage(schedule, report, filter) {
  const body = renderMessage(
    'report',
    schedule.recipient,
    '',
    schedule.report + ' · ' + filter.from + ' to ' + filter.until,
  )
  const html = report.sections
    .map(({ label, head, rows }) => {
      const chart = chartData(head, rows)
      const bars = chart
        ? '<p style="color:#61427e">' +
          esc(chart.dims.length ? chart.metric.name : label) +
          '</p>' +
          chart.points
            .slice(0, 8)
            .map(
              ([name, value]) =>
                '<div style="margin:6px 0">' +
                esc(name) +
                ' · ' +
                esc(value) +
                '<div style="height:6px;background:#ad93c4;width:' +
                Math.round((100 * (parseFloat(value) || 0)) / chart.max) +
                '%"></div></div>',
            )
            .join('')
        : ''
      return (
        '<section style="margin:20px auto;padding:20px;max-width:720px;background:white;color:#42364c;font:14px Arial,sans-serif"><h2>' +
        esc(label) +
        '</h2>' +
        bars +
        '<table cellpadding="6" cellspacing="0" style="margin-top:14px;border-collapse:collapse"><tr style="background:#ece3f6">' +
        head.map((h) => '<th>' + esc(h) + '</th>').join('') +
        '</tr>' +
        rows
          .map(
            (row, i) =>
              '<tr style="background:' +
              (i % 2 ? '#f7f3fa' : 'white') +
              '">' +
              row.map((v) => '<td>' + esc(v) + '</td>').join('') +
              '</tr>',
          )
          .join('') +
        '</table></section>'
      )
    })
    .join('')
  return {
    ...body,
    subject: schedule.report + ' · ' + filter.until,
    html: body.html.replace('</body>', html + '</body>'),
    text:
      body.text +
      '\n\n' +
      report.sections
        .map((s) => [s.label, s.head.join(' | '), ...s.rows.map((r) => r.join(' | '))].join('\n'))
        .join('\n\n'),
  }
}
