import { projectRow } from './operations.js'
export const checklistSource = (category, index, path) => JSON.stringify([category, index, path])
export function caseFiles(record) {
  const files = new Map(),
    checklistPaths = new Set()
  for (const [category, doc] of Object.entries(record?.docs || {}))
    (doc.versions || []).forEach((v, i) => {
      if (v.file) {
        checklistPaths.add(v.file.path)
        files.set(checklistSource(category, i, v.file.path), {
          file: v.file,
          label: category + ' · v' + (i + 1),
        })
      }
    })
  for (const [i, event] of (record?.history || []).entries())
    if (event.file && !checklistPaths.has(event.file.path))
      files.set(JSON.stringify([null, i, event.file.path]), {
        file: event.file,
        label: event.action,
      })
  return files
}
export async function chatContext(db, actor, org, caseId) {
  if (
    !org ||
    org === 'hallbridge' ||
    (org !== actor.org && !(actor.org === 'hallbridge' && actor.roleId === 'administrator'))
  )
    throw Error('Room unavailable')
  if (!caseId) return { type: 'chat', key: 'agency_' + org, files: new Map() }
  const app = await db.get('cases', caseId)
  if (!app || app.org !== org || app.disposed || !actor.grants.includes('admissions'))
    throw Error('Application unavailable')
  return {
    type: 'applicationChat',
    key: 'case_' + caseId,
    app,
    files: caseFiles(projectRow(actor, 'cases', app)),
  }
}
export function presentChat(row, context) {
  const { source, ...rest } = row
  if (!source) return rest
  if (!context.files.has(source)) return { ...rest, tags: [], restricted: true }
  const entry = context.files.get(source)
  return {
    ...rest,
    ...(entry
      ? { file: { name: entry.file.name }, documentLabel: entry.label }
      : { restricted: true }),
  }
}
