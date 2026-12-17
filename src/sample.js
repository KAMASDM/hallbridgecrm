import { internal, requiredDocs } from '../functions/lib/catalog.js'
import { types } from '../functions/lib/engine.js'
export const SAMPLE_KEY = 'hallbridge.sample.v1'
export const shift = (n) => new Date(Date.now() + n * 86400000).toISOString()
export const adminEmail = 'maya@example.test'
export const samplePeople = [
  ['Maya Shah', adminEmail, 'administrator', internal],
  ['Rohan Mehta', 'rohan@example.test', 'assessor', internal],
  ['Anika Rao', 'anika@example.test', 'counsellor', internal],
  ['Sara Patel', 'sara@example.test', 'partner', 'north'],
  ['Neha Jain', 'neha@example.test', 'officer', internal],
  ['Arjun Sethi', 'arjun@example.test', 'lead', internal],
  ['Isha Shah', 'isha@example.test', 'people', internal],
  ['Dev Patel', 'dev@example.test', 'agent', 'north'],
].map(([name, email, roleId, org]) => ({ id: email, name, email, roleId, org, status: 'Active' }))
export function sample() {
  const s = Object.fromEntries(types.map((t) => [t, []])),
    stamp = shift(-1)
  const add = (t, id, p) => s[t].push({ org: internal, created: stamp, updated: stamp, id, ...p })
  for (const [key, name] of [
    ['north', 'Northstar Overseas'],
    ['meridian', 'Meridian Education'],
    ['atlas', 'Atlas Study Abroad'],
  ])
    add('agencies', key, {
      name,
      contact: 'Partner desk',
      email: key + '@example.test',
      phone: '+919000000001',
      preference: 'Email and WhatsApp',
      announcements: 'Opted in',
      city: 'Mumbai',
      state: 'Maharashtra',
      status: 'Active',
    })
  for (const member of samplePeople) add('members', member.id, member)
  const courses = [
    ['Business Management', 'York', 'UG'],
    ['Computer Science', 'London', 'PG'],
    ['International Business', 'London', 'PG'],
    ['Data Science', 'York', 'PG'],
    ['Psychology', 'York', 'UG'],
    ['Project Management', 'London', 'PG'],
  ]
  courses.forEach(([name, campus, level], i) =>
    add('courses', 'cr' + i, {
      name,
      campus,
      level,
      intake: 'September 2027',
      required: requiredDocs({ level }),
      status: 'Active',
    }),
  )
  const first = [
      'Aanya',
      'Arjun',
      'Ishaan',
      'Diya',
      'Kabir',
      'Meera',
      'Riya',
      'Vihaan',
      'Sana',
      'Dev',
      'Aarav',
      'Tara',
      'Zoya',
      'Neil',
      'Anaya',
      'Veda',
    ],
    last = ['Patel', 'Sharma', 'Mehta', 'Iyer', 'Singh', 'Nair', 'Desai', 'Rao', 'Kapoor']
  const sampleJourney = [
    'Submitted',
    'Assessment',
    'Ready for decision',
    'Conditional offer',
    'Mock PCI 1',
    'Mock PCI 2',
    'Formal PCI',
    'Deposit due',
    'Financial and TB documents',
    'CAS issued',
    'Visa submitted',
    'Visa granted',
    'Travel',
    'Enrolled',
  ]
  for (let i = 0; i < 72; i++) {
    const course = s.courses[i % courses.length],
      org = [internal, 'north', 'meridian', 'atlas', internal][i % 5],
      stage = [
        'Assessment',
        'Submitted',
        'Conditional offer',
        'Awaiting documents',
        'Mock PCI 1',
        'Visa granted',
        'Enrolled',
        'CAS issued',
        'Financial and TB documents',
        'Ready for decision',
        'Deposit due',
        'Draft',
      ][i % 12],
      name = first[i % first.length] + ' ' + last[(i + Math.floor(i / first.length)) % last.length],
      since = shift(-Math.floor(i / 6)),
      created = shift(-((i * 11) % 147)),
      ref = 'HB-' + (27090 - i)
    add('cases', ref, {
      org,
      name,
      studentId: 'ST-' + (1402 + i),
      courseId: course.id,
      course: course.name,
      campus: course.campus,
      level: course.level,
      intake: course.intake,
      stage,
      ...(sampleJourney.indexOf(stage) >= 3
        ? {
            offerType: 'Conditional',
            conditions: 'Final transcript',
            conditionsMet: sampleJourney.indexOf(stage) >= 9,
            tuitionPence: 1200000,
          }
        : {}),
      ...(stage === 'Financial and TB documents' ? { financeStatus: 'Outstanding' } : {}),
      owner: i % 7 === 1 ? '' : s.members[i % 3].email,
      required: course.required,
      docs: Object.fromEntries(
        course.required.map((k) => [
          k,
          { status: stage === 'Draft' ? 'Missing' : 'Accepted', versions: [] },
        ]),
      ),
      route: org === internal ? 'Direct' : 'Agency',
      email: 'student' + i + '@example.test',
      phone: '+919000000123',
      preference: 'Email and WhatsApp',
      state: ['Maharashtra', 'Gujarat', 'Karnataka'][i % 3],
      city: ['Mumbai', 'Ahmedabad', 'Bengaluru'][i % 3],
      created,
      updated: since,
      stageSince: since,
      ...(stage === 'Draft' ? {} : { submitted: created }),
      history: [
        { action: 'Application created', at: created, actor: 'Maya Shah' },
        ...(stage === 'Awaiting documents'
          ? ['Submitted', stage]
          : sampleJourney.slice(0, sampleJourney.indexOf(stage) + 1)
        ).map((stage) => ({ action: stage, stage, at: since, actor: 'Rohan Mehta' })),
        ...(sampleJourney.indexOf(stage) >= 8
          ? [
              {
                action: 'Record payment',
                verification: 'Verified',
                reference: 'SAMPLE-' + i,
                currency: 'GBP',
                amount: '6000',
                at: since,
                actor: 'Rohan Mehta',
              },
            ]
          : []),
      ],
      next: 'Review application',
      due: shift((i % 5) - 2).slice(0, 10),
    })
  }
  ;[
    ['Review passport replacement', -1],
    ['Schedule mock PCI', 0],
    ['Verify deposit receipt', 0],
    ['Follow up on offer conditions', 1],
    ['Confirm travel dates', 2],
  ].forEach(([name, offset], i) =>
    add('tasks', 'task' + i, {
      name,
      owner: s.members[i % 3].email,
      caseId: s.cases[i].id,
      due: shift(offset).slice(0, 10),
      status: 'To do',
    }),
  )
  s.members.slice(0, 3).forEach((m, i) =>
    add('employees', 'emp' + i, {
      name: m.name,
      email: m.email,
      employeeEmail: m.email,
      position: ['Admissions director', 'Assessor', 'Counsellor'][i],
      department: 'Admissions',
      date: '2025-01-06',
      basic: '45000',
      hra: '18000',
      special: '4000',
      status: 'Active',
    }),
  )
  add('leads', 'lead1', {
    ...Object.fromEntries(
      ['name', 'email', 'phone', 'state', 'city', 'preference'].map((k) => [k, s.cases[2][k]]),
    ),
    name: 'Kavya Bose',
    email: 'kavya@example.test',
    owner: adminEmail,
    source: 'Education fair',
    interest: 'MSc Data Science',
    next: 'Schedule counselling',
    due: shift(1).slice(0, 10),
    status: 'New',
    history: [],
  })
  add('leads', 'applied-sample', {
    ...s.leads[0],
    id: 'applied-sample',
    name: 'Sameer Shah',
    email: 'sameer@example.test',
    status: 'Applied',
    next: 'Choose university programmes',
  })
  return s
}
