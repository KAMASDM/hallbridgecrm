import { MockQuestions } from './MockQuestions'
import React from 'react'
import { Check, ClipboardList, Files, GraduationCap, MessagesSquare, Plane } from 'lucide-react'
import { date } from './context'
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
            className={i === index ? 'current' : i < index ? 'passed' : ''}
          >
            <i>{i < index ? <Check size={15} /> : <Icon size={15} />}</i>
            <span>{label}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
// Groups the long stage list into the same five phases as the progress bar.
const exceptional = [
  'Rejected',
  'PCI failed',
  'Visa refused',
  'Visa withdrawn',
  'Did not enrol',
  'Not proceeding',
  'Deferred',
  'PCI resit',
  'Retest approved',
  'Mock PCI',
  'PCI passed',
  'Payment',
]
export function StageMap({ record: r, stages }) {
  const visit = (stage) =>
    (r.history || []).findLast(
      (e) => e.stage === stage || (stage === 'Draft' && e.action === 'Application created'),
    )
  const row = (stage) => {
    const seen = visit(stage),
      current = stage === r.stage
    return (
      <li key={stage} className={current ? 'current' : seen ? 'visited' : ''}>
        <i>{!current && seen && <Check size={12} />}</i>
        <b>{stage}</b>
        <small>{current ? 'Current stage' : seen ? date(seen.at) : ''}</small>
      </li>
    )
  }
  const shown = (stage) => stage === r.stage || visit(stage) || !exceptional.includes(stage)
  const known = phases.flatMap(([, , list]) => list)
  const other = stages.filter((s) => !known.includes(s) || !shown(s))
  return (
    <>
      <div className="stagemap">
        {phases.slice(1).map(([label, Icon, list]) => {
          const items = stages.filter((s) => list.includes(s) && shown(s))
          return (
            <section key={label} className={list.includes(r.stage) ? 'current' : ''}>
              <h4>
                <Icon size={16} /> {label}
              </h4>
              <ul className="stagepath">{items.map(row)}</ul>
            </section>
          )
        })}
      </div>
      {other.length > 0 && (
        <details className="otherstages">
          <summary>Other possible outcomes ({other.length})</summary>
          <ul className="stagepath">{other.map(row)}</ul>
        </details>
      )}
    </>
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
