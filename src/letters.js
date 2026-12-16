import { esc } from '../functions/lib/catalog'
export function saveLetter(template, record, conditions) {
  const values = {
    student: record.name,
    reference: record.id,
    programme: record.course,
    campus: record.campus,
    intake: record.intake,
    conditions,
  }
  const body = template.body.replace(
    /\{\{(student|reference|programme|campus|intake|conditions)\}\}/g,
    (_, k) => values[k],
  )
  const html =
    '<!doctype html><html lang="en"><meta charset="utf-8"><title>Conditional offer draft</title><style>body{max-width:680px;margin:60px auto;padding:20px;color:#44364f;font:16px/1.65 Arial,sans-serif}header{border-bottom:2px solid #cbb9e1}small{font:12px Arial;letter-spacing:1px}p{white-space:pre-wrap}</style><header><img src="https://hallbridgecrm.web.app/images/hallbridge-logo.png" alt="Hallbridge Education" width="104" style="display:block;height:auto;border:0"><h1>Conditional offer draft</h1></header><p>' +
    esc(record.id) +
    ' · ' +
    esc(record.name) +
    '</p><p>' +
    esc(body) +
    '</p><p>Conditions\n' +
    esc(conditions) +
    '</p><p>' +
    esc(template.signatory) +
    '\n' +
    esc(template.position) +
    '</p></html>'
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' })),
    link = document.createElement('a')
  link.href = url
  link.download = record.id + '-offer-draft.html'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
