import test from 'node:test'
import assert from 'node:assert/strict'
import { nextStep, afterAction } from '../src/nextStep.js'
test('application guidance follows evidence, payment, visa and adverse outcome branches', () => {
  const draft = { stage: 'Draft', required: ['Passport'], docs: {}, history: [] }
  assert.equal(nextStep(draft).op, 'documents')
  assert.equal(nextStep({ ...draft, docs: { Passport: { status: 'Uploaded' } } }).op, 'submit')
  assert.equal(nextStep({ ...draft, stage: 'Payment' }).op, 'payment')
  assert.equal(nextStep({ ...draft, stage: 'CAS issued' }).op, 'visaChecklist')
  assert.equal(nextStep({ ...draft, stage: 'Visa refused' }).op, null)
  assert.match(afterAction('pci', draft, { result: 'Failed' }), /closes this application/)
  assert.match(afterAction('outcome', draft, { result: 'Granted' }), /travel/)
})
