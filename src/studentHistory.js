// Records supplied by the workspace have already been filtered for this employee.
export function studentHistory(applications, data) {
  const events = []
  const refs = new Map()
  const add = (application, action, at, details) => {
    events.push({ action, at, ...details, application })
  }
  for (const app of applications) {
    refs.set(app.id, app.id)
    if (app.leadId) refs.set(app.leadId, app.id)
    for (const e of app.history || []) add(app.id, e.action, e.at, e)
  }
  for (const [type, title] of [
    ['tasks', 'Task created'],
    ['messages', 'Communication'],
    ['notes', 'Stage note'],
    ['approvals', 'Approval requested'],
    ['flags', 'Identity review'],
  ]) {
    for (const row of data[type]) {
      const application = refs.get(row.reference || row.caseId || row.leadId)
      if (!application) continue
      add(application, title, row.created, {
        actor: row.actor || row.requester,
        description: row.subject || row.name || row.text,
        stage: row.stage,
      })
      refs.set(row.id, application)
    }
  }
  for (const row of data.audit) {
    const application = refs.get(row.reference)
    if (application)
      add(application, row.name, row.created, {
        actor: row.actor,
        ...(row.name === 'Application route transferred'
          ? { reason: row.reason, file: row.file, auditId: row.id }
          : {}),
      })
  }
  return events.sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')))
}
