import React, { useEffect, useRef, useState } from 'react'
import { rights } from '../functions/lib/catalog'
import { ArrowRight, CircleHelp, X } from 'lucide-react'

const paths = {
  administrator: ['access', 'agencies', 'courses', 'settings', 'reports'],
  counsellor: ['leads', 'cases', 'tasks', 'messages'],
  assessor: ['cases', 'tasks', 'messages'],
  officer: ['cases', 'messages', 'tasks'],
  lead: ['tasks', 'cases', 'reports'],
  people: ['hr', 'tasks'],
  partner: ['access', 'cases', 'tasks', 'messages', 'reports'],
  agent: ['cases', 'tasks', 'messages'],
}
const instructions = {
  help: 'Choose a narrated screen recording or use its timestamped transcript to jump to a specific step.',
  chat: 'Open your agency’s conversation to send a message or attach a file. System administrators can review agency rooms.',
  home: 'Use the overview to find outstanding work. Select a student name to open their dashboard.',
  access:
    'Open Roles to review permissions. In Team members, invite a colleague with their work email and assign a role.',
  agencies: 'Open a partner profile to review its status and contact details.',
  courses:
    'Add a programme with its campus, intake and entry requirements, or use the bulk upload template.',
  settings: 'Select a settings tab to review the controls available to your role.',
  reports: 'Choose a report, filter the cohort and compare the chart with its source table.',
  tasks:
    'Open a task to review its owner, due date and linked application. Mark it done when the work is complete.',
  messages: 'Open a message to review its recipient, application reference and delivery status.',
  leads:
    'Record the enquiry and follow-up date. The assigned adviser records each conversation. When the student registers, set the enquiry status to Applied. In Applications, choose New application, select that enquiry and its university programmes, then continue to Documents.',
  hr: 'Choose an HR tab and open a record to see the actions available to you.',
  cases: 'Select a student to see the current step, required documents and available actions.',
}
function instruction(key, actor) {
  const has = (p) => actor.grants.includes(p)
  if (key === 'home' && !has('admissions'))
    return 'Use the role guide to open the workspaces available to you. Your account menu contains your profile and sign-in controls.'
  if (key === 'tasks' && has('assign'))
    return 'Review unassigned and overdue work. Open a task to assign the responsible colleague and set the next due date.'
  if (key === 'hr' && has('hr'))
    return 'Start in Employees, review attendance for the period, then prepare payroll. Use appraisals and lifecycle checklists for reviews, onboarding and exits.'
  if (key === 'hr' && has('self') && !actor.grants.some((p) => p.startsWith('hr')))
    return 'Open your own employee record to check attendance, payslips and review requests available to you.'
  if (key === 'access' && actor.org !== 'hallbridge')
    return 'Create a role for your agency, then invite colleagues to that role in Team members. Your agency’s permissions determine which boxes you can select.'
  if (key === 'cases' && has('offer'))
    return 'Open a submitted application to record the university decision and attach its letter. Conversion can book the mock interviews while Admissions follows up on offer conditions.'
  if (key === 'cases' && has('assess'))
    return 'Open a submitted application. Review evidence in Documents, request a replacement where necessary, then record the assessment decision.'
  if (key === 'cases' && has('intake') && !has('upload'))
    return 'Save the draft and review its checklist. A colleague with upload permission can add the required evidence before submission.'
  if (key === 'cases' && has('intake'))
    return 'Start an application, select the programme and save the draft. Open Documents to upload the required evidence before submitting.'
  if (key === 'hr' && has('hrPayroll'))
    return 'Open Payroll, prepare the monthly run and review deductions before approving payslips.'
  if (key === 'agencies' && actor.org !== 'hallbridge')
    return 'Open your own agency profile to review its status, contacts and shared communications.'
  return instructions[key]
}

export function Guidance({ actor, role, groups, page, nav, openGuide, setOpenGuide, blocked }) {
  const [hint, setHint] = useState(false),
    [step, setStep] = useState(0)
  const last = useRef([]),
    shown = useRef(new Set())
  const links = groups.flatMap(([, items]) => items)
  const steps = [...new Set([...(paths[actor.roleId] || []), ...links.map((l) => l[0])])]
    .map((k) => links.find((l) => l[0] === k))
    .filter(Boolean)
  const chosen = steps[Math.min(step, steps.length - 1)]
  const [key, title, Icon] = chosen
  const current = page.startsWith('student/') ? 'cases' : page
  const optKey = 'hb-hints:' + actor.org + '/' + actor.email
  const [muted, mute] = useState(() => localStorage.getItem(optKey) === 'off')
  useEffect(() => {
    setHint(false)
    if (blocked || openGuide || muted || shown.current.has(current)) return
    const visits = last.current
    if (visits.at(-1) !== page) visits.push(page)
    if (visits.length > 4) visits.shift()
    const looping = visits.length >= 3 && visits.at(-3) === page
    let timer
    function schedule() {
      clearTimeout(timer)
      timer = setTimeout(
        () => {
          if (
            document.hidden ||
            document.querySelector('dialog[open]') ||
            document.activeElement?.matches('input,textarea,select')
          )
            return
          shown.current.add(current)
          setHint(true)
        },
        looping ? 5000 : 60000,
      )
    }
    schedule()
    const events = ['pointerdown', 'keydown', 'scroll', 'visibilitychange']
    events.forEach((e) => document.addEventListener(e, schedule, true))
    return () => {
      clearTimeout(timer)
      events.forEach((e) => document.removeEventListener(e, schedule, true))
    }
  }, [page, current, blocked, openGuide, muted])
  function show() {
    const index = steps.findIndex((s) => s[0] === current)
    setStep(index < 0 ? 0 : index)
    setHint(false)
    setOpenGuide(true)
  }
  if (openGuide)
    return (
      <section className="card coachguide" aria-label="Role guide">
        <div className="coachheading">
          <div>
            <small>Workspace guide · {role}</small>
            <h2>{title}</h2>
          </div>
          <button className="icon" aria-label="Close guide" onClick={() => setOpenGuide(false)}>
            <X size={18} />
          </button>
        </div>
        <button
          className="secondary"
          onClick={() => {
            setOpenGuide(false)
            nav('help')
          }}
        >
          Watch video tutorials
        </button>
        <div className="guidetrack">
          {steps.map(([id, label, Glyph], i) => (
            <button
              key={id}
              onClick={() => setStep(i)}
              aria-label={label + ' guide step'}
              aria-pressed={id === key}
            >
              <Glyph size={18} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <div className="guideinstruction">
          <Icon size={30} />
          <div>
            <small>
              Step {Math.min(step + 1, steps.length)} of {steps.length}
            </small>
            <p>{instruction(key, actor)}</p>
          </div>
        </div>
        <details className="guidepermissions">
          <summary>My role permissions ({actor.grants.length})</summary>
          <ul>
            {actor.grants.map((p) => (
              <li key={p}>{rights[p] || p}</li>
            ))}
          </ul>
        </details>
        <div className="coachbuttons">
          <button
            className="primary"
            onClick={() => {
              nav(key)
              setOpenGuide(false)
            }}
          >
            Open {title}
            <ArrowRight size={15} />
          </button>
          <button
            className="secondary"
            onClick={() => {
              if (step + 1 === steps.length) return setOpenGuide(false)
              setStep(step + 1)
              nav(steps[step + 1][0])
            }}
          >
            {step + 1 < steps.length ? 'Next step' : 'Finish guide'}
          </button>
          <label>
            <input
              type="checkbox"
              checked={!muted}
              onChange={(e) => {
                mute(!e.target.checked)
                localStorage.setItem(optKey, e.target.checked ? 'on' : 'off')
              }}
            />{' '}
            Navigation hints
          </label>
        </div>
      </section>
    )
  if (hint && !blocked)
    return (
      <aside className="coachhint" role="status">
        <CircleHelp size={19} />
        <div>
          <b>Need a hand?</b>
          <p>
            {page.startsWith('student/')
              ? 'Open Actions to see what you can do at this stage, or History to review the handover.'
              : instruction(current, actor) || instructions.home}
          </p>
          <button className="link" onClick={show}>
            Open my guide
          </button>
        </div>
        <button className="icon" aria-label="Dismiss hint" onClick={() => setHint(false)}>
          <X size={15} />
        </button>
      </aside>
    )
  return null
}
