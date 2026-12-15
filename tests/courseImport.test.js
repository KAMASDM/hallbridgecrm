import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import Papa from 'papaparse'
import { previewCourseCsv } from '../src/courseCsv.js'
const headers = ['university', 'name', 'campus', 'level', 'intake', 'academicEntry']
const entry = [
  'University A',
  'MSc Science',
  'London',
  'PG',
  'September 2027',
  '70%, or equivalent',
]
const source = (rows) => Papa.unparse([headers, ...rows])
test('the shipped template imports with standard CSV quoting and all course fields', () => {
  const [r] = previewCourseCsv(
    readFileSync(new URL('../public/course-import-template.csv', import.meta.url), 'utf8'),
    [],
  )
  assert.equal(r.status, 'Create')
  assert.match(r.values.internationalFee, /11,800/)
})
test('repeated, conflicting, ambiguous, archived and invalid courses are flagged', () => {
  const similar = [' UNIVERSITY A ', 'msc science', 'LONDON', 'pg', 'September  2027', entry[5]]
  const [a, b] = previewCourseCsv(source([entry, similar]), [])
  assert.deepEqual([a.status, b.status], ['Create', 'Skipped'])
  assert.deepEqual(
    previewCourseCsv(source([entry, [...entry.slice(0, 5), '65%']]), []).map((r) => r.status),
    ['Skipped', 'Skipped'],
  )
  for (const existing of [[{ ...a.values, status: 'Archived' }], [a.values, a.values]])
    assert.equal(previewCourseCsv(source([entry]), existing)[0].status, 'Skipped')
  assert.equal(
    previewCourseCsv(source([[...entry.slice(0, 3), 'masters', ...entry.slice(4)]]), [])[0].status,
    'Invalid',
  )
  const old = {
    ...a.values,
    id: 'old',
    updated: 'v1',
    status: 'Active',
    deposit: '500',
    university: 'University A',
  }
  assert.equal(previewCourseCsv(source([similar]), [old])[0].status, 'Skipped')
  const change = previewCourseCsv(source([[...entry.slice(0, 5), '65%']]), [old])[0]
  assert.equal(change.status, 'Update')
  assert.deepEqual(change.changes, { academicEntry: '65%' })
})
