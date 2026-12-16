// Use only decided applications for the selected programme and staff-reviewed entry profile.
export const reviewBands = [
  'Meets published requirements',
  'Alternative route for review',
  'Below published requirements',
]
export function offerEstimate(application, cases, courses, band) {
  const selected = courses.find((c) => c.id === application.courseId)
  const peers = new Set(
    courses
      .filter(
        (c) =>
          selected &&
          c.university === selected.university &&
          c.name === selected.name &&
          c.level === selected.level &&
          c.campus === selected.campus,
      )
      .map((c) => c.id),
  )
  peers.add(application.courseId)
  let offers = 0,
    decisions = 0
  for (const row of cases) {
    if (
      row.id === application.id ||
      (row.studentId && row.studentId === application.studentId) ||
      !peers.has(row.courseId) ||
      (band && row.entryProfile !== band) ||
      row.disposed
    )
      continue
    const history = row.history || []
    const offered =
      row.stage === 'Conditional offer' ||
      history.some(
        (e) =>
          e.action === 'Issue conditional offer' ||
          ['Conditional offer', 'Offer received'].includes(e.stage),
      )
    if (offered || row.stage === 'Rejected') {
      decisions++
      if (offered) offers++
    }
  }
  return {
    offers,
    decisions,
    percent: decisions >= 10 ? Math.round((100 * offers) / decisions) : null,
  }
}
