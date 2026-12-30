import {
  isMockDecision,
  mockDestination,
  destinations,
  journeyStages,
  stageActions,
} from '../functions/lib/applicationWorkflow.js'
import { availableDecision } from '../functions/lib/postApplication.js'
import { currentUniversityId } from '../functions/lib/student.js'
import { afterAction } from './nextStep'
import React, { useState } from 'react'
import { actions, field } from '../functions/lib/catalog'
import { documentFields } from '../functions/lib/documents'
import { reviewBands, offerEstimate } from '../functions/lib/admissions'
import { useCRM, date, Due } from './ui'
import { present } from './context'
export function transitionFields(fields, internal, assign) {
  return internal
    ? [
        ...fields,
        field('handoff', 'Internal handover note', 'textarea', null, false),
        ...(assign
          ? [field('handoffOwner', 'Next responsible officer', 'staff', null, false)]
          : []),
      ]
    : fields
}
export function JourneyBoard({ rows }) {
  const { data, actor, allowed, form, command, open, notify } = useCRM()
  const [dragging, drag] = useState(null),
    [over, hover] = useState('')
  const columns = [...new Set([...journeyStages, ...rows.map((r) => r.stage)])]
  function moves(r) {
    return Object.entries(actions)
      .map(([op, a]) => [
        op,
        r.applicationWorkflow && destinations[op] ? { ...a, to: destinations[op] } : a,
      ])
      .filter(
        ([op, a]) =>
          !r.disposed &&
          allowed(a.right) &&
          availableDecision(r, op) &&
          (!r.applicationWorkflow || stageActions[r.stage]?.includes(op)) &&
          a.from?.includes(r.stage) &&
          (a.to || ['pci', 'outcome', 'enrol', 'unconditional'].includes(op)),
      )
  }
  function targetResult(r, stage) {
    return stage === 'Formal PCI'
      ? 'Passed'
      : mockDestination(r.stage, 'Failed') === stage
        ? 'Failed'
        : undefined
  }
  function move(r, op, mockResult) {
    const action = actions[op]
    const fields = documentFields(action.fields, r, op)
    const control = data.controls.find((c) => c.operation === op)
    if (control?.evidence === 'Required' && !fields.some((f) => f.key === 'file'))
      fields.push(field('file', 'Supporting evidence', 'file'))
    form({
      title: action.label,
      nextHint: (v) =>
        control?.secondReview === 'Required'
          ? 'An independent officer reviews this request before the stage changes.'
          : afterAction(op, r, v),
      kicker: r.name,
      fields: transitionFields(fields, actor.org === 'hallbridge', allowed('assign')),
      initial: {
        universityStudentId: currentUniversityId(r),
        mockResult,
        timezone: 'Asia/Kolkata',
        currency: 'GBP',
        tuition: r.tuitionPence ? r.tuitionPence / 100 : '',
      },
      submit: control?.secondReview === 'Required' ? 'Request approval' : action.label,
      save: (d) => command('cases', op, d, r),
    })
  }
  const targets = dragging
    ? moves(dragging).flatMap(([op, a]) =>
        isMockDecision(op) ? ['Formal PCI', mockDestination(dragging.stage, 'Failed')] : [a.to],
      )
    : []
  return (
    <div className="journeyboard" aria-label="Application stages">
      {columns.map((stage) => {
        const cards = rows.filter((r) => r.stage === stage)
        return (
          <section
            key={stage}
            className={
              'journeycol' +
              (cards.length ? '' : ' vacant') +
              (dragging && targets.includes(stage) ? ' target' : '') +
              (dragging && over === stage ? ' over' : '')
            }
            onDragOver={(e) => {
              e.preventDefault()
              if (over !== stage) hover(stage)
            }}
            onDrop={(e) => {
              e.preventDefault()
              drag(null)
              const r = rows.find((x) => x.id === e.dataTransfer.getData('text/plain'))
              const options =
                r &&
                moves(r).filter(([op, a]) =>
                  isMockDecision(op) ? targetResult(r, stage) : a.to === stage,
                )
              if (options?.length === 1)
                move(
                  r,
                  options[0][0],
                  isMockDecision(options[0][0]) ? targetResult(r, stage) : undefined,
                )
              else if (r && r.stage !== stage)
                notify(
                  options.length
                    ? 'More than one action leads to ' + stage + '. Use Update stage on the card.'
                    : r.name + ' can’t move from ' + r.stage + ' to ' + stage + '.',
                  'error',
                )
            }}
          >
            <h3>
              <span>{stage}</span> <small>{cards.length}</small>
            </h3>
            {cards.map((r) => (
              <article
                key={r.id}
                draggable={moves(r).length > 0}
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', r.id)
                  drag(r)
                }}
                onDragEnd={() => {
                  drag(null)
                  hover('')
                }}
              >
                <button className="rowbtn" onClick={() => open('cases', r.id)}>
                  {r.name}
                </button>
                <small>
                  {r.course} · {r.intake}
                </small>
                <p>
                  {r.owner ? present('owner', r.owner, data.members) : 'Unassigned'}
                  {r.due && !r.closed && <Due value={r.due} />}
                </p>
                {moves(r).length > 0 && (
                  <select
                    aria-label={'Update stage for ' + r.name}
                    value=""
                    onChange={(e) => move(r, e.target.value)}
                  >
                    <option value="">Update stage…</option>
                    {moves(r).map(([k, a]) => (
                      <option key={k} value={k}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                )}
              </article>
            ))}
          </section>
        )
      })}
    </div>
  )
}
export function AdmissionEstimate({ record: r }) {
  const { data, form, command } = useCRM(),
    course = data.courses.find((c) => c.id === r.courseId)
  const [matched, setMatched] = useState(true)
  const band = matched ? r.entryProfile : ''
  const { offers, decisions, percent } = offerEstimate(r, data.cases, data.courses, band)
  return (
    <section className="journeypanel panel">
      <h3>Admission estimate</h3>
      <p>
        {course?.academicEntry ||
          'Academic requirements have not been recorded for this programme.'}
      </p>
      {course?.englishEntry && <p>English requirement · {course.englishEntry}</p>}
      <p>Entry review · {r.entryProfile || 'Awaiting employee review'}</p>
      {[
        'Draft',
        'Application Received',
        'Application Assigned for Assessment',
        'On Hold',
        'Submitted',
        'Assessment',
        'Awaiting documents',
        'Ready for decision',
      ].includes(r.stage) && (
        <button
          className="secondary"
          onClick={() =>
            form({
              title: 'Review entry profile',
              kicker: r.name,
              fields: [
                field(
                  'entryProfile',
                  'Assessment against published entry requirements',
                  'select',
                  reviewBands,
                ),
              ],
              initial: { entryProfile: r.entryProfile || '' },
              save: (d) => command('cases', 'entryProfile', d, r),
            })
          }
        >
          Review entry profile
        </button>
      )}
      {r.entryProfile && (
        <label>
          <input type="checkbox" checked={matched} onChange={(e) => setMatched(e.target.checked)} />{' '}
          Match the applicant’s entry review
        </label>
      )}
      <h3>
        {percent === null ? 'Insufficient outcome history' : percent + '% historical offer rate'}
      </h3>
      <p>
        {offers} offers among {decisions} decided comparable applications at this campus. The
        estimate uses at least 10 recorded decisions across intakes. Individual university decisions
        can differ.
      </p>
    </section>
  )
}
export function StageThreads({ record: r, notes }) {
  const { data, form, command } = useCRM()
  const reply = (parent) =>
    form({
      title: parent ? 'Reply to stage note' : 'Start stage thread',
      kicker: r.name,
      fields: [field('notes', 'Internal note', 'textarea')],
      save: (d) =>
        command('cases', 'note', { ...d, ...(parent ? { parentId: parent.id } : {}) }, r),
    })
  const entries = [...notes].sort((a, b) => a.created.localeCompare(b.created))
  const roots = entries.filter((n) => !n.parentId)
  return (
    <section className="journeypanel">
      <button className="secondary" onClick={() => reply()}>
        Start stage thread
      </button>
      {!roots.length && <p>No handover notes yet.</p>}
      {roots.map((root) => (
        <article className="thread" key={root.id}>
          <h3>{root.stage || 'Earlier notes'}</h3>
          {root.nextOwner && (
            <small>Handover to {present('owner', root.nextOwner, data.members)}</small>
          )}
          {[root, ...entries.filter((n) => n.threadId === root.id)].map((n) => (
            <div className={n.parentId ? 'reply' : 'note'} key={n.id}>
              <b>{present('owner', n.actor, data.members)}</b>
              <small>
                {date(n.created)}
                {n.parentId
                  ? ' · Reply to ' + (entries.find((p) => p.id === n.parentId)?.actor || 'thread')
                  : ''}
              </small>
              <p>{n.name}</p>
              <button className="link" onClick={() => reply(n)}>
                Reply
              </button>
            </div>
          ))}
        </article>
      ))}
    </section>
  )
}
