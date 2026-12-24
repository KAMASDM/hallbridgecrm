import { hasOffer } from './postApplication.js'
export const reportNames = [
  'Recruitment funnel',
  'Enrolments by agency',
  'Adverse outcomes',
  'YSJ partner report',
  'Owners’ report',
  'Agency relationships',
]
export const dimensions = [
  'intake',
  'campus',
  'level',
  'course',
  'state',
  'city',
  'Agency',
  'route',
]
const rate = (n, d) => (d ? ((100 * n) / d).toFixed(1) + '%' : '')
const equivalents = {
  'Conditional offer': ['Conditional Offer Issued'],
  'Unconditional offer': ['UCO Issued'],
  'CAS issued': ['CAS Issued'],
  'Visa submitted': ['Visa Applied'],
  'Visa granted': ['Visa Issued'],
  'Visa refused': ['Visa Refusal'],
  Enrolled: ['Enrolment Done'],
  'PCI passed': ['Cleared – First Attempt', 'Cleared – Second Attempt'],
  'PCI failed': ['Failed – First Attempt', 'Failed – Second Attempt'],
}
export function reached(a, stage) {
  const matches = (value) => value === stage || equivalents[stage]?.includes(value)
  return (
    matches(a.stage) ||
    matches(a.pciResult) ||
    a.history?.some((e) => matches(e.stage) || matches(e.result))
  )
}
export function reporting(
  data,
  { tab = reportNames[0], filter = {}, group = 'Agency' } = {},
  now = new Date().toISOString(),
) {
  if (!reportNames.includes(tab) || !dimensions.includes(group))
    throw Error('Unknown report or breakdown')
  const agencies = new Map(data.agencies.map((g) => [g.id, g])),
    by = (k, a) =>
      k === 'Agency' ? (a.route === 'Direct' ? 'Direct' : agencies.get(a.org)?.name || a.org) : a[k]
  const within = (dt) =>
    !!dt &&
    (!filter.from || dt.slice(0, 10) >= filter.from) &&
    (!filter.until || dt.slice(0, 10) <= filter.until)
  const fits = (r) => dimensions.every((k) => !filter[k] || by(k, r) === filter[k])
  const choices = Object.fromEntries(
    dimensions.map((k) => [
      k,
      [...new Set(data.cases.map((a) => by(k, a)).filter(Boolean))].sort(),
    ]),
  )
  const apps = data.cases.filter((a) => within(a.submitted) && fits(a)),
    appById = new Map(data.cases.map((a) => [a.id, a]))
  const started = data.cases.filter((a) => within(a.created) && fits(a))
  const groups = new Map()
  for (const a of apps) {
    const key = by(group, a) || 'Unspecified'
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(a)
  }
  const count = (l, s) =>
    l.filter((a) => reached(a, s) || (s === 'PCI passed' && reached(a, 'Deposit due'))).length
  const intakeTasks = data.tasks.filter((t) => {
    const r = appById.get(t.caseId)
    return t.status !== 'Done' && (!r ? !dimensions.some((k) => filter[k]) : fits(r))
  })
  const metrics = [],
    summary = (label, header, rows) => metrics.push({ label, head: header, rows })
  const dateBasis =
    tab === reportNames[5]
      ? 'Agency creation dates and message timestamps'
      : 'Application creation and submission dates'
  if (tab === reportNames[0]) {
    const submitted = started.filter((a) => a.submitted).length
    summary(
      tab,
      ['Milestone', 'Count', 'Denominator', 'Rate'],
      [
        ['Applications started', started.length, '', ''],
        [
          'Started applications submitted',
          submitted,
          started.length,
          rate(submitted, started.length),
        ],
        ['Direct applications', apps.filter((a) => a.route === 'Direct').length, '', ''],
        ['Agency applications', apps.filter((a) => a.route === 'Agency').length, '', ''],
        ['Distinct students', new Set(apps.map((a) => a.studentId || a.id)).size, '', ''],
        ...[
          'Accepted',
          'Offer received',
          'Conditional offer',
          'Unconditional offer',
          'Mock PCI 1',
          'Mock PCI 2',
          'PCI resit',
          'Deposit due',
          'Financial and TB documents',
          'Not proceeding',
          'Mock PCI',
          'Formal PCI',
          'PCI passed',
          'PCI failed',
          'Payment',
          'CAS issued',
          'Visa submitted',
          'Visa granted',
          'Enrolled',
        ].map((s) => {
          const n =
            s === 'Formal PCI'
              ? apps.filter((a) =>
                  (a.history || []).some(
                    (e) =>
                      e.action === 'Record formal PCI' ||
                      ['Formal PCI', 'PCI passed', 'PCI failed'].includes(e.stage),
                  ),
                ).length
              : count(apps, s)
          return [s, n, apps.length, rate(n, apps.length)]
        }),
      ],
    )
  } else if (tab === reportNames[2]) {
    const rows = []
    for (const [key, l] of groups)
      for (const stage of [
        'Rejected',
        'PCI failed',
        'Visa refused',
        'Not proceeding',
        'Dropout',
        'Rejected by University',
        'CAS Withdrawn',
      ]) {
        const reasons = new Map()
        for (const a of l.filter((r) => reached(r, stage))) {
          const e = (a.history || []).find((v) =>
            reached({ stage: v.stage, pciResult: v.result }, stage),
          )
          const reason = e?.reason || e?.notes || 'Unspecified'
          reasons.set(reason, 1 + (reasons.get(reason) || 0))
        }
        for (const [reason, n] of reasons)
          rows.push([key, stage, reason, n, l.length, rate(n, l.length)])
      }
    summary(tab, [group, 'Outcome', 'Reason', 'Count', 'Submitted', 'Rate'], rows)
  } else if (tab === reportNames[5]) {
    const list = data.agencies.filter((g) => !filter.Agency || g.name === filter.Agency)
    summary(
      'Agency status',
      ['New in period', 'Active', 'Blocked', 'Under review'],
      [
        [
          list.filter((g) => within(g.created)).length,
          ...['Active', 'Blocked', 'In review'].map(
            (s) => list.filter((g) => g.status === s).length,
          ),
        ],
      ],
    )
    summary(
      'Agency relationships',
      ['Agency', 'Status', 'Updates', 'Concerns', 'Resolved', 'Appreciation', 'Open tasks'],
      list.map((g) => {
        const m = data.messages.filter((m) => m.org === g.id && within(m.created))
        return [
          g.name,
          g.status,
          ...['agency', 'concern'].map((k) => m.filter((x) => x.category === k).length),
          m.filter((x) => x.category === 'concern' && x.resolution === 'Resolved').length,
          m.filter((x) => x.category === 'appreciation').length,
          intakeTasks.filter((t) => appById.get(t.caseId)?.org === g.id).length,
        ]
      }),
    )
  } else {
    const partner = tab === reportNames[3],
      owners = tab === reportNames[4]
    summary(
      tab,
      [
        group,
        'Applications',
        'Offers',
        'Enrolled',
        'Conversion',
        ...(partner
          ? ['PCI passed', 'CAS issued', 'Visa submitted', 'Visa granted', 'Visa refused']
          : []),
        ...(owners ? ['Unassigned', 'Overdue cases', 'Adverse outcomes'] : []),
      ],
      [...groups].map(([key, l]) => [
        key,
        l.length,
        l.filter(hasOffer).length,
        count(l, 'Enrolled'),
        rate(count(l, 'Enrolled'), l.length),
        ...(partner
          ? ['PCI passed', 'CAS issued', 'Visa submitted', 'Visa granted', 'Visa refused'].map(
              (s) => count(l, s),
            )
          : []),
        ...(owners
          ? [
              l.filter((a) => !a.owner && !a.closed).length,
              l.filter((a) => a.due && a.due < now.slice(0, 10) && !a.closed).length,
              l.filter((a) =>
                [
                  'Rejected',
                  'PCI failed',
                  'Visa refused',
                  'Not proceeding',
                  'Dropout',
                  'Rejected by University',
                  'CAS Withdrawn',
                ].some((s) => reached(a, s)),
              ).length,
            ]
          : []),
      ]),
    )
    if (owners) {
      const spans = new Map()
      for (const a of apps) {
        let stage = 'Draft',
          start = a.created
        for (const e of a.history || []) {
          if (e.stage && e.stage !== stage) {
            const span = spans.get(stage) || []
            span.push(Math.max(0, Date.parse(e.at) - Date.parse(start)) / 86400000)
            spans.set(stage, span)
            stage = e.stage
            start = e.at
          }
        }
        if (!a.closed) {
          const span = spans.get(stage) || []
          span.push(Math.max(0, Date.parse(now) - Date.parse(start)) / 86400000)
          spans.set(stage, span)
        }
      }
      summary(
        'Time spent at each stage',
        ['Stage', 'Observations', 'Average days'],
        [...spans].map(([k, l]) => [
          k,
          l.length,
          (l.reduce((n, v) => n + v, 0) / l.length).toFixed(1),
        ]),
      )
      summary(
        'Workload',
        ['Unassigned applications', 'Overdue work items', 'Overdue student follow-ups'],
        [
          [
            apps.filter((a) => !a.owner && !a.closed).length,
            intakeTasks.filter((t) => t.due && t.due < now.slice(0, 10)).length,
            started.filter((a) => !a.closed && a.followUpDate && a.followUpDate < now.slice(0, 10))
              .length,
          ],
        ],
      )
    }
    if (partner) {
      for (const [title, dims] of [
        ['Intake and campus', ['intake', 'campus']],
        ['Course and level', ['course', 'level']],
        ['Submission trend by route', ['month', 'route']],
      ]) {
        const breakdown = new Map()
        for (const app of apps) {
          const labels = dims.map((k) =>
            k === 'month' ? app.submitted.slice(0, 7) : app[k] || 'Unspecified',
          )
          const key = JSON.stringify(labels)
          const cohort = breakdown.get(key) || { labels, apps: [] }
          cohort.apps.push(app)
          breakdown.set(key, cohort)
        }
        summary(
          title,
          [...dims, 'Applications', 'Offers', 'Enrolled'],
          [...breakdown.values()]
            .sort((a, b) => a.labels.join(' ').localeCompare(b.labels.join(' ')))
            .map((c) => [
              ...c.labels,
              c.apps.length,
              c.apps.filter(hasOffer).length,
              count(c.apps, 'Enrolled'),
            ]),
        )
      }
      const relevant = data.messages.filter(
        (m) => within(m.created) && (!filter.Agency || agencies.get(m.org)?.name === filter.Agency),
      )
      summary(
        'Partner communications',
        ['Category', 'Communications'],
        ['agency', 'concern', 'appreciation'].map((c) => [
          c,
          relevant.filter((m) => m.category === c).length,
        ]),
      )
    }
  }
  return { sections: metrics, choices, dateBasis, refreshed: now }
}
