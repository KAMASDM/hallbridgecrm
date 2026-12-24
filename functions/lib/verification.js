// Identity Toolkit can return HTTP 400 for throttled action-link requests.
export function verificationLimited(error) {
  return (
    error.httpResponse?.status === 429 ||
    ['auth/too-many-requests', 'auth/quota-exceeded'].includes(error.code) ||
    /^TOO_MANY_ATTEMPTS_TRY_LATER\b/.test(error.httpResponse?.data?.error?.message || '')
  )
}
