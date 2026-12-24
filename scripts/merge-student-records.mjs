// Defaults to a read-only inventory. Use --apply after deploying the unified intake.
import { createRequire } from 'node:module'
import { mergedApplication, reconcileStudentTasks } from '../functions/lib/student.js'
const req = createRequire(new URL('../functions/package.json', import.meta.url))
const { Firestore } = req('@google-cloud/firestore')
const projectId = process.env.GCLOUD_PROJECT
if (!projectId) throw Error('Set GCLOUD_PROJECT to the intended project')
const db = new Firestore({ projectId })
const apply = process.argv.includes('--apply')
const cases = db.collection('hb_cases'),
  leads = db.collection('hb_leads'),
  tasks = db.collection('hb_tasks')
const [apps, oldLeads, oldTasks] = await Promise.all([cases.get(), leads.get(), tasks.get()])
const byLead = new Map()
for (const d of apps.docs) if (d.get('leadId')) byLead.set(d.get('leadId'), d.id)
const counts = {
  updated: 0,
  drafted: 0,
  linkedTasks: 0,
  missingPassport: 0,
  sharedPassportNumbers: 0,
}
const passports = new Map()
function count(r) {
  if (!r.passportKey) counts.missingPassport++
  else passports.set(r.passportKey, (passports.get(r.passportKey) || 0) + 1)
}
const leadRows = new Map(oldLeads.docs.map((d) => [d.id, d.data()]))
for (const d of apps.docs) {
  const row = d.data(),
    next = mergedApplication(row, leadRows.get(row.leadId))
  if (!row.disposed) count(next || row)
  if (!next) continue
  if (apply)
    await db.runTransaction(async (tx) => {
      const current = (await tx.get(d.ref)).data()
      if (!current || current.studentIntake || current.disposed) return
      const lead = current.leadId ? (await tx.get(leads.doc(current.leadId))).data() : null
      tx.set(d.ref, mergedApplication(current, lead))
    })
  counts.updated++
}
for (const d of oldLeads.docs) {
  const l = d.data()
  if (byLead.has(d.id) || l.caseId || l.disposed) continue
  const draft = mergedApplication(null, l)
  const ref = cases.doc(draft.id)
  if (apply)
    await db.runTransaction(async (tx) => {
      const current = (await tx.get(d.ref)).data()
      if (!current || current.disposed || current.caseId) return
      const linked = await tx.get(cases.where('leadId', '==', d.id).limit(1))
      if (!linked.empty) return
      if ((await tx.get(ref)).exists)
        throw Error('Existing application ID conflicts with migration')
      tx.create(ref, mergedApplication(null, current))
      tx.update(d.ref, { caseId: ref.id, caseIds: [ref.id] })
    })
  byLead.set(d.id, ref.id)
  counts.drafted++
  count(draft)
}
for (const d of oldTasks.docs) {
  const l = d.get('leadId'),
    caseId = leadRows.get(l)?.caseId || byLead.get(l)
  if (!caseId || d.get('caseId')) continue
  if (apply) await d.ref.update({ caseId }, { lastUpdateTime: d.updateTime })
  counts.linkedTasks++
}
let workflowTasks = 0
const now = new Date().toISOString()
for (const doc of apps.docs) {
  const preview = mergedApplication(doc.data(), leadRows.get(doc.get('leadId'))) || doc.data()
  if (
    !reconcileStudentTasks(
      preview,
      oldTasks.docs.filter((t) => t.get('caseId') === doc.id).map((t) => t.data()),
      now,
    ).length
  )
    continue
  if (apply) {
    workflowTasks += await db.runTransaction(async (tx) => {
      const app = (await tx.get(doc.ref)).data()
      if (!app) return 0
      const related = await tx.get(tasks.where('caseId', '==', doc.id))
      const edits = reconcileStudentTasks(
        app,
        related.docs.map((d) => d.data()),
        now,
      )
      for (const row of edits) tx.set(tasks.doc(row.id), row)
      return edits.length
    })
  } else
    workflowTasks += reconcileStudentTasks(
      preview,
      oldTasks.docs.filter((t) => t.get('caseId') === doc.id).map((t) => t.data()),
      now,
    ).length
}
counts.workflowTaskUpdates = workflowTasks
counts.sharedPassportNumbers = [...passports.values()].filter((n) => n > 1).length
console.log(JSON.stringify({ projectId, apply, ...counts }))
await db.terminate()
