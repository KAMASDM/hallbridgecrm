import { MockQuestions } from './MockQuestions'
import React from 'react'
import { ClipboardList, Files, GraduationCap, MessagesSquare, Plane } from 'lucide-react'
const phases = [
  ['Enquiry', ClipboardList, []],
  ['Documents', Files, ['Draft']],
  [
    'University decision',
    GraduationCap,
    ['Submitted', 'Assessment', 'Awaiting documents', 'Ready for decision', 'Accepted', 'Rejected'],
  ],
  [
    'Interviews',
    MessagesSquare,
    [
      'Conditional offer',
      'Unconditional offer',
      'Offer received',
      'Mock PCI',
      'Mock PCI 1',
      'Mock PCI 2',
      'Formal PCI',
      'PCI resit',
      'Retest approved',
      'PCI failed',
    ],
  ],
  [
    'Visa & enrolment',
    Plane,
    [
      'PCI passed',
      'Deposit due',
      'Payment',
      'Financial and TB documents',
      'CAS issued',
      'Visa submitted',
      'Visa granted',
      'Visa refused',
      'Visa withdrawn',
      'Travel',
      'Deferred',
      'Enrolled',
      'Did not enrol',
      'Not proceeding',
    ],
  ],
]
export function ApplicationPath({ record, lead = false }) {
  const index = lead ? 0 : phases.findIndex(([, , stages]) => stages.includes(record.stage))
  return (
    <div className="student-path" role="group" aria-label="Student journey progress">
      <ol>
        {phases.map(([label, Icon], i) => (
          <li
            key={label}
            aria-current={i === index ? 'step' : undefined}
            className={i === index ? 'current' : ''}
          >
            <Icon size={16} />
            <span>{label}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
export function InterviewHandoff({ record: r }) {
  const bookings = (r.history || []).filter((e) => e.appointment)
  const last = bookings.at(-1)
  return (
    <section className="interview-how">
      <h3>
        <MessagesSquare size={17} /> When do mock interviews start?
      </h3>
      <p>
        Recording a conditional or unconditional offer creates a booking task for the Conversion
        team. An officer chooses the date, time and interview owner in <b>Book Mock PCI 1</b>.
      </p>
      <ol>
        <li>Mock PCI 1 — give feedback and book the second mock.</li>
        <li>Mock PCI 2 — give feedback and book formal PCI.</li>
        <li>Formal PCI — record the result or book a resit.</li>
      </ol>
      <h3>Officer’s practice guide</h3>
      <p>
        Keep the student’s offer and course page handy. In the feedback field, record a strength, a
        point to verify and what to practise before the next appointment.
      </p>
      <MockQuestions round={1} expanded={['Mock PCI', 'Mock PCI 1'].includes(r.stage)} />
      <MockQuestions round={2} expanded={r.stage === 'Mock PCI 2'} />
      <p>
        These are Hallbridge practice questions. York St John contacts selected applicants about its
        own pre-CAS interview or questionnaire.{' '}
        <a
          href="https://www.yorksj.ac.uk/international/international-offer-holders/preparing-for-cas/"
          target="_blank"
          rel="noreferrer"
        >
          University preparation guidance
        </a>
      </p>
      {last && (
        <p>
          Latest booking · {last.appointment.replace('T', ' ')} {last.timezone} · {last.owner}
        </p>
      )}
    </section>
  )
}
