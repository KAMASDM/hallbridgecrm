import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
const temp = await mkdtemp(join(tmpdir(), 'hallbridge-recovery-')),
  snapshot = join(temp, 'snapshot')
try {
  for (const [action, flag] of [
    ['write', '--export-on-exit'],
    ['verify', '--import'],
  ]) {
    const proc = spawnSync(
      'firebase',
      [
        'emulators:exec',
        '--project',
        'demo-hallbridge',
        '--only',
        'firestore,storage',
        flag,
        snapshot,
        'node tests/recovery.mjs ' + action,
      ],
      { stdio: 'inherit' },
    )
    if (proc.status !== 0) throw Error('Recovery drill failed during ' + action)
  }
} finally {
  await rm(temp, { recursive: true, force: true })
}
