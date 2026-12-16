// Converted was the registration status used before Applied.
export function appliedEnquiry(row) {
  return !!row && !row.closed && !row.disposed && ['Applied', 'Converted'].includes(row.status)
}
