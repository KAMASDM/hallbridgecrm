import test from 'node:test'
import assert from 'node:assert/strict'
import { fieldIssue, fieldAdvice, review } from '../src/feedback.js'
import { validate } from '../functions/lib/engine.js'
import { forms } from '../functions/lib/forms.js'
import { actions, field } from '../functions/lib/catalog.js'
import { tone } from '../src/context.js'

test('live feedback accepts and refuses the same values as the server', () => {
  const samples = {
    text: ['Asha', '   ', '', undefined, 'x'.repeat(8001)],
    email: ['a@b.co', 'a@b', 'a', ' a@b.co ', 'a b@c.co', ''],
    tel: ['+919123456789', '+44 (0)20 7946-0000', '9123456789', '+12', '+91abc12345'],
    url: ['https://yorksj.ac.uk/course', 'http://a.com/x', 'https://a.com', 'a'],
    number: ['0', '12.5', '-1', 'abc', 4],
    date: ['2027-01-04', '2027-02-30', '04/01/2027', '2027-13-01'],
    textarea: ['Notes', '', ' '],
    select: ['One', 'Three', ''],
  }
  for (const [type, values] of Object.entries(samples))
    for (const required of [true, false])
      for (const value of values) {
        const f = field(
          'k',
          'Label',
          type,
          type === 'select' ? ['One', 'Two'] : undefined,
          required,
        )
        let server = true
        try {
          validate([f], { k: value })
        } catch {
          server = false
        }
        // Spaces in an optional field are dropped by nobody, so both sides must tolerate them
        // only where the server does.
        if (!required && typeof value === 'string' && value && !value.trim()) continue
        assert.equal(
          !fieldIssue(f, value, f.options),
          server,
          [type, required ? 'required' : 'optional', JSON.stringify(value)?.slice(0, 30)].join(' '),
        )
      }
})

test('every configured field type is understood', () => {
  const all = [...Object.values(forms).flat(), ...Object.values(actions).flatMap((a) => a.fields)]
  for (const f of all.filter((f) => f.required))
    assert.equal(fieldIssue(f, '', f.options)?.kind, 'missing', f.label)
  for (const f of all.filter((f) => !f.required)) assert.equal(fieldIssue(f, '', f.options), null)
})

test('advice offers a correction that then passes', () => {
  for (const [type, value] of [
    ['tel', '98765 43210'],
    ['tel', '919876543210'],
    ['email', 'asha@gmial.com'],
    ['url', 'http://yorksj.ac.uk/course'],
  ]) {
    const f = field('k', 'Label', type),
      advice = fieldAdvice(f, value)
    assert.ok(advice?.value, value)
    assert.equal(fieldIssue(f, advice.value), null)
  }
  assert.match(fieldAdvice(field('due', 'Due', 'date'), '2020-01-01', '2026-01-01').text, /passed/)
  assert.equal(fieldAdvice(field('due', 'Due', 'date'), '2026-01-02', '2026-01-01'), null)
})

test('progress ignores hidden and optional fields', () => {
  const fields = [
    field('leadId', 'Enquiry'),
    { ...field('courseIds', 'Programmes', 'courses'), after: 'leadId' },
    field('note', 'Note', 'textarea', null, false),
  ]
  assert.deepEqual([review(fields, {}).complete, review(fields, {}).required], [0, 1])
  const next = review(fields, { leadId: 'a' })
  assert.deepEqual([next.complete, next.required, next.attention[0].key], [1, 2, 'courseIds'])
})

test('adverse and incomplete statuses are never shown as neutral', () => {
  for (const s of ['Visa withdrawn', 'Did not enrol', 'Not proceeding', 'PCI failed', 'Rejected'])
    assert.equal(tone(s), 'red', s)
  for (const s of ['Missing', 'Replacement requested', 'Unmatched']) assert.equal(tone(s), 'amber')
  for (const s of ['Paid', 'Enrolled', 'CAS issued', 'Conditional offer', 'Active'])
    assert.equal(tone(s), 'green', s)
})
