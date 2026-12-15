import Papa from 'papaparse'
import { forms } from '../functions/lib/forms.js'
import { validate } from '../functions/lib/engine.js'
import {
  courseChange,
  courseIndex,
  courseKey,
  identityFields,
  normalizeCourseText,
} from '../functions/lib/courseImport.js'

const fields = forms.courses
export function previewCourseCsv(source, courses) {
  if (!source.trim()) throw Error('The CSV is empty.')
  const parsed = Papa.parse(source.replace(/^\uFEFF/, ''), {
    delimiter: ',',
    skipEmptyLines: 'greedy',
  })
  if (parsed.errors.length) throw Error('Could not read CSV: ' + parsed.errors[0].message)
  const [headers, ...records] = parsed.data
  const keys = headers.map((h) => {
    const field = fields.find((f) =>
      [f.key, f.label].some((v) => normalizeCourseText(v) === normalizeCourseText(h)),
    )
    if (!field) throw Error('Unknown column: ' + h)
    return field.key
  })
  if (new Set(keys).size !== keys.length) throw Error('The CSV has a repeated column heading.')
  const absent = identityFields.filter((k) => !keys.includes(k))
  if (absent.length)
    throw Error(
      'Missing columns: ' + absent.map((k) => fields.find((f) => f.key === k).label).join(', '),
    )
  if (!records.length) throw Error('Add at least one course below the header.')
  const index = courseIndex(courses),
    groups = new Map()
  const preview = records.map((cells, i) => {
    const input = Object.fromEntries(keys.map((k, n) => [k, (cells[n] || '').trim()]))
    const row = { number: i + 2, name: input.name, status: 'Invalid' }
    if (identityFields.every((k) => input[k])) {
      const key = courseKey(input)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(row)
    }
    try {
      if (cells.length !== keys.length) throw Error('Column count differs from the header.')
      if (!input.university) throw Error('Enter awarding university.')
      input.level = input.level.toUpperCase()
      if (input.required) {
        const names = fields.find((f) => f.key === 'required').options
        input.required = input.required
          .split('|')
          .map(
            (v) => names.find((n) => normalizeCourseText(n) === normalizeCourseText(v)) || v.trim(),
          )
      }
      const values = validate(fields, input)
      Object.assign(row, { values }, courseChange(values, index))
    } catch (e) {
      row.reason = e.message
    }
    return row
  })
  for (const copies of groups.values()) {
    if (copies.length < 2) continue
    const signature = (row) =>
      JSON.stringify(
        Object.entries(row.values || {})
          .filter(([k]) => !identityFields.includes(k))
          .map(([k, v]) => [k, Array.isArray(v) ? [...v].sort() : v]),
      )
    const conflict = copies.some(
      (r) => r.status === 'Invalid' || signature(r) !== signature(copies[0]),
    )
    for (const row of conflict ? copies : copies.slice(1)) {
      if (row.status === 'Invalid') continue
      row.status = 'Skipped'
      row.reason = conflict
        ? 'Conflicting entries for this intake. Correct them and upload again.'
        : 'Duplicate of row ' + copies[0].number + '.'
    }
  }
  return preview
}
