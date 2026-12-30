import { journeyStages } from '../functions/lib/applicationWorkflow.js'
import { MockQuestions } from './MockQuestions'
import React from 'react'
import { Check, ClipboardList, Files, GraduationCap, MessagesSquare, Plane } from 'lucide-react'
import { date } from './context'
const phases = [
  ['Student details', ClipboardList, []],
  ['Documents', Files, ['Draft', 'Application Received']],
  [
    'University decision',
    GraduationCap,
    [
      'Application Assigned for Assessment',
      'On Hold',
      'Sent for Submission',
      'Waiting for Conditional Offer Letter',
      'Dropout',
      'Submitted',
      'Assessment',
      'Awaiting documents',
      'Ready for decision',
      'Accepted',
      'Rejected',
    ],
  ],
  [
    'Interviews',
    MessagesSquare,
    [
      'Conditional Offer Issued',
      'Failed – First Attempt',
      'Failed – Second Attempt',
      'Conditional offer',
      'Offer received',
      'Mock PCI',
      'Mock PCI 1',
      'Mock PCI 2',
      'Mock PCI 3',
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
      'UCO Documents Pending',
      'Waiting for UCO',
      'UCO Issued',
      'Rejected by University',
      'CAS Documents Pending',
      'Waiting for CAS',
      'CAS Issued',
      'CAS Withdrawn',
      'Visa Applied',
      'Visa Issued',
      'UKVI Interview',
      'Visa Refusal',
      'P2',
      'P3',
      'P4',
      'Enrolment Done',
      'PCI passed',
      'Unconditional offer',
      'University funds confirmed',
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
  const enrolled = ['Enrolment Done', 'Enrolled'].includes(record.stage)
  const index = enrolled
    ? phases.length
    : lead
      ? 0
      : phases.findIndex(([, , stages]) => stages.includes(record.stage))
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
  if (r.applicationWorkflow || r.stage === 'Application Received') stages = journeyStages
  const visit = (stage) =>
    (r.history || []).findLast(
      (e) => e.stage === stage || (stage === 'Draft' && e.action === 'Application created'),
    )
  const row = (stage) => {
    const seen = visit(stage),
      complete = stage === r.stage && ['Enrolment Done', 'Enrolled'].includes(stage),
      current = stage === r.stage && !complete
    return (
      <li key={stage} className={current ? 'current' : seen || complete ? 'visited' : ''}>
        <i>{!current && (seen || complete) && <Check size={12} />}</i>
        <b>{stage}</b>
        <small>
          {complete ? 'Complete' : current ? 'Current stage' : seen ? date(seen.at) : ''}
        </small>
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
  const bookings = (r.history || []).filter(
    (e) => e.appointment && e.action !== 'Request to Book Mock Interview',
  )
  const last = bookings.at(-1)
  return (
    <section className="interview-how">
      <h3>
        <MessagesSquare size={17} /> When do mock interviews start?
      </h3>
      <p>
        Recording a conditional offer creates a Delhi mock interview booking task for the Conversion
        team. An officer chooses the date, time and interview owner in <b>Book Mock PCI 1</b>.
      </p>
      <ol>
        <li>
          Record Passed or Failed after each mock. A pass at any round leads directly to Formal PCI.
        </li>
        <li>
          After a failed first or second mock, book the next mock. A failed third mock stays at Mock
          PCI 3 for review.
        </li>
        <li>
          Online pre-CAS — record the result. A second attempt is available after the first
          unsuccessful interview.
        </li>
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
