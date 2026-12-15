export const identityFields = ['university', 'name', 'campus', 'level', 'intake']
export const normalizeCourseText = (v) =>
  String(v || '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
export function courseKey(row) {
  return JSON.stringify(
    identityFields.map((k) =>
      normalizeCourseText(k === 'university' ? row[k] || 'York St John University' : row[k]),
    ),
  )
}
export async function importCourseId(row) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(courseKey(row)))
  return (
    'course_' + Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('')
  )
}
export function courseIndex(rows) {
  const groups = new Map()
  for (const row of rows) {
    const key = courseKey(row)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  }
  return groups
}
export function courseChange(row, index) {
  const matches = index.get(courseKey(row)) || []
  if (matches.length > 1)
    return { status: 'Skipped', reason: 'Multiple catalogue records match this intake.' }
  const existing = matches[0]
  if (!existing) return { status: 'Create', changes: row }
  if (existing.status !== 'Active') return { status: 'Skipped', reason: 'This intake is archived.' }
  const changes = {}
  for (const [key, value] of Object.entries(row)) {
    if (identityFields.includes(key)) continue
    const previous = existing[key]
    const same = Array.isArray(value)
      ? JSON.stringify([...value].sort()) === JSON.stringify([...(previous || [])].sort())
      : value === previous
    if (!same) changes[key] = value
  }
  if (!Object.keys(changes).length)
    return { status: 'Skipped', reason: 'Already in catalogue with the same details.' }
  return { status: 'Update', changes, id: existing.id, version: existing.updated || '' }
}
