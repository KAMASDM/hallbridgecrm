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
    .map(
      ({ label, head, rows }) =>
        '<h2>' +
        esc(label) +
        '</h2><table border="1" cellpadding="6" cellspacing="0"><tr>' +
        head.map((h) => '<th>' + esc(h) + '</th>').join('') +
        '</tr>' +
        rows
          .map((row) => '<tr>' + row.map((v) => '<td>' + esc(v) + '</td>').join('') + '</tr>')
          .join('') +
        '</table>',
    )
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
