import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
const require = createRequire(new URL('../functions/package.json', import.meta.url))
const { initializeApp } = require('firebase-admin/app'),
  { getStorage } = require('firebase-admin/storage'),
  { getFirestore } = require('firebase-admin/firestore')
assert.equal(process.env.GCLOUD_PROJECT, 'demo-hallbridge')
for (const k of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST'])
  assert.match(process.env[k] || '', /^(localhost|127\.0\.0\.1):/)
initializeApp({ projectId: 'demo-hallbridge', storageBucket: 'demo-hallbridge.appspot.com' })
const db = getFirestore(),
  file = getStorage().bucket().file('evidence/recovery/demo.pdf'),
  record = db.doc('hb_cases/recovery')
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
if (process.argv[2] === 'write') {
  const evidence = Buffer.from('Synthetic recovery drill evidence')
  await file.save(evidence, { resumable: false })
  await record.set({
    id: 'recovery',
    stage: 'Assessment',
    checksum: hash(evidence),
    versions: [{ path: file.name, version: 1 }],
  })
} else {
  const result = (await record.get()).data(),
    [bytes] = await file.download()
  assert.equal(result.stage, 'Assessment')
  assert.equal(result.checksum, hash(bytes))
  assert.equal(result.versions[0].path, file.name)
  console.log('Restored application and verified the private evidence checksum.')
}
