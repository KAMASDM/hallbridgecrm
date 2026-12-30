import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 980 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(10000)
  await p.addInitScript(() => sessionStorage.setItem('hb-user', 'dev@example.test'))
  await p.goto((process.env.TEST_URL || 'http://localhost:5187') + '/?workspace=sample')
  await p.getByRole('button', { name: 'New application', exact: true }).click()
  const form = p.locator('dialog[open]').last()
  for (const [label, value] of [
    ['Student name', 'Avery Example'],
    ['Passport number', 'QA-45678'],
    ['Place of Issue', 'Delhi'],
    ['Email address', 'avery@example.test'],
    ['Country of residence', 'India'],
  ])
    await form.getByLabel(label, { exact: true }).fill(value)
  await form.getByRole('button', { name: 'Create application', exact: true }).click()
  await p.getByRole('heading', { name: 'Avery Example', exact: true }).waitFor()
  assert.equal(await p.locator('nav').getByText('Direct enquiries').count(), 0)
  await p.getByRole('button', { name: 'Interviews', exact: true }).click()
  await p.getByRole('button', { name: 'Request to Book Mock Interview', exact: true }).click()
  await form.getByLabel('Preferred interview time').fill('2027-01-10T10:00')
  await form.getByRole('button', { name: 'Request to Book Mock Interview', exact: true }).click()
  await p.getByRole('button', { name: 'Interview Recorded', exact: true }).click()
  await form.getByLabel('Interview date').fill('2027-01-10')
  await form.getByRole('button', { name: 'Interview Recorded', exact: true }).click()
  await p.getByRole('button', { name: 'Documents', exact: true }).click()
  for (const stage of ['UCO', 'CAS']) {
    await p.getByRole('button', { name: 'Upload Documents for ' + stage, exact: true }).click()
    await form.getByLabel('Document file').setInputFiles({
      name: stage + '.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Sample'),
    })
    await form.getByRole('button', { name: 'Save changes', exact: true }).click()
    await form.waitFor({ state: 'hidden' })
  }
  await p.getByRole('button', { name: 'Student details', exact: true }).click()
  async function addUid(uid) {
    await p.getByRole('button', { name: 'Add UID', exact: true }).click()
    await form.getByLabel('University Student ID', { exact: true }).fill(uid)
    await form.getByRole('button', { name: 'Save UID', exact: true }).click()
    await p.getByRole('cell', { name: uid, exact: true }).waitFor()
  }
  await p.getByRole('button', { name: 'Select course', exact: true }).click()
  await form.getByLabel('New course and intake', { exact: true }).selectOption('cr0')
  await form.getByRole('button', { name: 'Save changes', exact: true }).click()
  await addUid('YSJ-456')
  await p.getByRole('button', { name: 'UG verification', exact: true }).click()
  await p.getByRole('button', { name: 'Upload supporting document', exact: true }).click()
  await form.getByLabel('Supporting document', { exact: true }).setInputFiles({
    name: 'ug-verification.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Sample verification'),
  })
  await form.getByRole('button', { name: 'Save changes', exact: true }).click()
  await p.getByRole('button', { name: 'ug-verification.txt' }).waitFor()
  await p.getByRole('button', { name: 'Documents', exact: true }).click()
  await p.getByLabel('Select multiple documents').setInputFiles(
    ['Passport', 'CV', 'Transcript'].map((name) => ({
      name: name + '.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Sample'),
    })),
  )
  for (const [name, category] of [
    ['Passport', 'Passport'],
    ['CV', 'CV'],
    ['Transcript', 'Mark sheet/Transcript'],
  ])
    await p.getByLabel('Category for ' + name + '.txt').selectOption(category)
  await p.getByRole('button', { name: 'File 3 documents', exact: true }).click()
  await p.getByText('3 processed', { exact: true }).waitFor()
  await p.getByRole('button', { name: 'Submit application', exact: true }).click()
  await form.getByRole('button', { name: 'Submit for assessment', exact: true }).click()
  await p
    .locator('.herostatus')
    .getByText('Application Assigned for Assessment', { exact: true })
    .waitFor()
  await p.getByRole('button', { name: 'Student details', exact: true }).click()
  await p.getByRole('button', { name: 'Change course', exact: true }).click()
  await form.getByLabel('New course and intake', { exact: true }).selectOption('cr1')
  await form.getByRole('button', { name: 'Save changes', exact: true }).click()
  await addUid('YSJ-789')
  await p.reload()
  await p.getByRole('button', { name: 'Student details', exact: true }).click()
  for (const [uid, course] of [
    ['YSJ-456', 'Business Management'],
    ['YSJ-789', 'Computer Science'],
  ]) {
    const row = p.getByRole('row').filter({ has: p.getByRole('cell', { name: uid, exact: true }) })
    assert.ok((await row.innerText()).includes(course))
  }
  await p
    .getByRole('group', { name: 'Student record' })
    .getByRole('button', { name: 'Overview', exact: true })
    .click()
  await p.locator('dd').filter({ hasText: 'YSJ-789' }).first().waitFor()
  await p.getByRole('button', { name: 'History', exact: true }).click()
  await p
    .getByText(/Business Management.*→.*Computer Science/)
    .first()
    .waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Verified agent intake, multiple course-linked university UIDs, optional UG evidence, three-document submission, post-submission course change and student history.',
  )
} finally {
  await browser.close()
}
