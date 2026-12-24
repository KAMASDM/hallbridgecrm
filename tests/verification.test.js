import test from 'node:test'
import assert from 'node:assert/strict'
import { verificationLimited } from '../functions/lib/verification.js'

test('distinguishes Firebase action-link throttling from other link errors', () => {
  const response = (status, message) => ({
    code: 'auth/internal-error',
    httpResponse: { status, data: { error: { message } } },
  })
  assert.equal(verificationLimited(response(400, 'TOO_MANY_ATTEMPTS_TRY_LATER')), true)
  assert.equal(verificationLimited(response(429, 'RESOURCE_EXHAUSTED')), true)
  assert.equal(verificationLimited({ code: 'auth/quota-exceeded' }), true)
  assert.equal(verificationLimited(response(400, 'INVALID_CONTINUE_URI')), false)
  assert.equal(verificationLimited(new Error('connection failed')), false)
})
