import ProgrammePicker from './ProgrammePicker'
import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  Check,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  GraduationCap,
  Inbox,
  MapPin,
  UserRound,
} from 'lucide-react'
import { upload } from './service'
import { useCRM, dueState, initials, tone } from './context'
import { CancelButton, Modal } from './modal'
import { Fields, FormStatus, jumpTo, useFeedback } from './fields'
export { C, useCRM, date, human, initials } from './context'
export { Modal, CancelButton } from './modal'
export { Fields, FormStatus, useFeedback, jumpTo } from './fields'

export function Avatar({ name, size = 34 }) {
  const n = (name || 'A').charCodeAt(0) % 5
  return (
    <span className={'avatar av' + n} style={{ width: size, height: size }} aria-hidden="true">
      {initials(name)}
    </span>
  )
}
export function Badge({ value }) {
  const s = String(value || '')
  return (
    <span className={'badge ' + tone(s)}>
      <i />
      {s || 'Open'}
    </span>
  )
}
export function Due({ value, done }) {
  const { text, tone: shade } = dueState(value, done)
  return shade ? <span className={'due ' + shade}>{text}</span> : <span>{text}</span>
}
export function Empty({ text = 'No records match this view.', children }) {
  return (
    <div className="empty">
      <span className="emptyicon">
        <Inbox size={22} />
      </span>
      <span>{text}</span>
      {children}
    </div>
  )
}
export function LinkBtn({ children, onClick }) {
  return (
    <button className="link" onClick={onClick}>
      {children}
      <ArrowUpRight size={15} />
    </button>
  )
}
export function Tabs({ items, value, change, label, className = '' }) {
  return (
    <div className={'tabs ' + className} role="group" aria-label={label}>
      {items.map((item) => {
        const [key, name] = Array.isArray(item) ? item : [item, item]
        return (
          <button
            key={key}
            ref={(el) => {
              // Keep the current tab in view when the strip scrolls.
              const strip = el?.parentElement
              if (el && key === value && strip.scrollWidth > strip.clientWidth)
                strip.scrollLeft = el.offsetLeft - strip.offsetLeft - 12
            }}
            aria-pressed={key === value}
            className={key === value ? 'on' : ''}
            onClick={() => change(key)}
          >
            {name}
          </button>
        )
      })}
    </div>
  )
}

const enquirySteps = [
  {
    label: 'Contact',
    groups: [
      [UserRound, 'Contact details', ['name', 'email', 'phone', 'whatsapp', 'preference']],
      [MapPin, 'Home address', ['country', 'state', 'city', 'zipCode', 'address']],
    ],
  },
  {
    label: 'Study plans',
    groups: [
      [
        GraduationCap,
        'Study interests',
        ['currentEducation', 'destination', 'interest', 'campus', 'intake', 'enquiryNotes'],
      ],
      [
        ClipboardList,
        'Personal background',
        ['nationality', 'birthDate', 'passportNumber', 'placeOfIssue', 'married', 'visaRefusal'],
      ],
    ],
  },
  {
    label: 'Follow-up',
    groups: [[CalendarCheck, 'Adviser and follow-up', ['owner', 'source', 'next', 'due']]],
  },
]
function FieldGroup({ icon: Icon, title, children }) {
  return (
    <section className="intake-group">
      <h3>
        <span>
          <Icon size={18} aria-hidden="true" />
        </span>
        {title}
      </h3>
      {children}
    </section>
  )
}
const digits = (s) => String(s || '').replace(/\D/g, '')
function Duplicate({ values, leads }) {
  const email = values.email?.trim().toLowerCase(),
    phone = digits(values.phone)
  const match = leads.find(
    (l) =>
      !l.disposed &&
      ((email && l.email?.toLowerCase() === email) ||
        (phone.length > 9 && digits(l.phone) === phone)),
  )
  if (!match) return null
  return (
    <p className="notice warn" role="status">
      <CircleAlert size={16} />
      <span>
        <b>{match.name}</b> already has an enquiry with this{' '}
        {match.email?.toLowerCase() === email ? 'email' : 'phone number'} ({match.status}). Check it
        before creating another.
      </span>
    </p>
  )
}
export function FormDialog({ spec, close }) {
  const [v, setValues] = useState(spec.initial || {}),
    [dirty, setDirty] = useState(false),
    [busy, b] = useState(false),
    [err, error] = useState('')
  const [step, setStep] = useState(0)
  const heading = useRef(null),
    form = useRef(null)
  const { data } = useCRM()
  const fields = spec.fields.filter((f) => !f.hideOnFailedMock || v.mockResult !== 'Failed')
  const fb = useFeedback(fields, v)
  const set = (next) => {
    setDirty(true)
    error('')
    setValues(next)
  }
  const editingGroups = spec.groups
  const enquiry = spec.layout === 'enquiry',
    application = spec.layout === 'application'
  const steps = enquirySteps.map((s) => s.groups.flatMap(([, , keys]) => keys))
  const scope = enquiry ? steps[step] : null
  const last = !enquiry || step === enquirySteps.length - 1
  useEffect(() => {
    // Start typing straight away with a mouse and keyboard. Phones keep their keyboard closed.
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches)
      form.current?.querySelector('.field :is(input,select,textarea)')?.focus()
  }, [])
  function move(next) {
    error('')
    setStep(next)
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true })
      heading.current?.scrollIntoView({ block: 'nearest' })
    })
  }
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const gaps = fb.attention.filter((f) => !scope || scope.includes(f.key))
    if (gaps.length) {
      fb.reveal(gaps)
      error(
        gaps.length === 1
          ? gaps[0].label + ' — ' + fb.issues[gaps[0].key].text
          : gaps.length + ' fields need attention before you continue',
      )
      jumpTo(gaps[0].key, e.currentTarget)
      return
    }
    // Browser checks catch partly typed dates and numbers that have no readable value yet.
    const native = e.currentTarget.querySelector('input:invalid, select:invalid, textarea:invalid')
    if (native) {
      error((native.getAttribute('aria-label') || 'Field') + ' — ' + native.validationMessage)
      native.focus()
      return
    }
    if (!last) {
      move(step + 1)
      return
    }
    if (spec.canSubmit && !spec.canSubmit(v)) return
    b(true)
    error('')
    try {
      const keys = [...fields.map((f) => f.key), 'org', 'preset', 'status']
      const d = Object.fromEntries(keys.filter((k) => v[k] !== undefined).map((k) => [k, v[k]]))
      for (const f of spec.fields)
        if (
          f.type === 'file' &&
          !f.required &&
          v[f.key]?.path &&
          v[f.key] === spec.initial?.[f.key]
        )
          delete d[f.key]
      for (const [key, value] of Object.entries(d))
        if (value instanceof File) d[key] = await upload(value)
      await spec.save(d)
    } catch (ex) {
      error(ex.message)
    } finally {
      b(false)
    }
  }
  const only = (keys) => keys.map((k) => spec.fields.find((f) => f.key === k))
  return (
    <Modal
      intakeLayout
      wide={!!(spec.layout || editingGroups)}
      title={spec.title}
      kicker={spec.kicker}
      dirty={dirty && !busy}
      busy={busy}
      close={() => !busy && close()}
    >
      <form ref={form} noValidate onSubmit={submit}>
        <div className="intake-scroll">
          {enquiry ? (
            <>
              <ol
                className="intake-progress"
                aria-label="Enquiry progress"
                ref={heading}
                tabIndex={-1}
              >
                {enquirySteps.map(({ label }, i) => (
                  <li
                    key={label}
                    aria-current={i === step ? 'step' : undefined}
                    className={i <= step ? 'reached' : ''}
                  >
                    <span>{i < step ? <Check size={14} /> : i + 1}</span>
                    {label}
                  </li>
                ))}
              </ol>
              {enquirySteps[step].groups.map(([icon, title, keys]) => (
                <FieldGroup key={title} icon={icon} title={title}>
                  <Fields enquiry fields={only(keys)} values={v} set={set} feedback={fb} />
                  {title === 'Contact details' && <Duplicate values={v} leads={data.leads} />}
                </FieldGroup>
              ))}
            </>
          ) : application ? (
            <>
              <div className="application-route">
                <strong>Registered student</strong>
                <ChevronRight size={15} aria-hidden="true" />
                <strong>Programme</strong>
                <ChevronRight size={15} aria-hidden="true" />
                <span>Documents</span>
              </div>
              <FieldGroup icon={UserRound} title="Student">
                <Fields fields={only(['leadId'])} values={v} set={set} feedback={fb} />
                {spec.preview?.(v)}
              </FieldGroup>
              {v.leadId && (
                <>
                  <FieldGroup icon={BookOpen} title="Programme selection">
                    <div data-field="courseIds">
                      <ProgrammePicker
                        key={v.leadId}
                        courses={data.courses}
                        cases={data.cases}
                        leadId={v.leadId}
                        selected={v.courseIds || []}
                        change={(courseIds) => set((old) => ({ ...old, courseIds }))}
                      />
                      {fb.seen.courseIds && fb.issues.courseIds && (
                        <div className="fieldnote bad">
                          <CircleAlert size={13} />
                          <span>Choose at least one programme</span>
                        </div>
                      )}
                    </div>
                  </FieldGroup>
                  <details className="intake-group intake-optional">
                    <summary>
                      Additional admissions circumstances <small>Optional</small>
                    </summary>
                    <Fields
                      fields={only(['admissionsCircumstances'])}
                      values={v}
                      set={set}
                      feedback={fb}
                    />
                  </details>
                </>
              )}
            </>
          ) : editingGroups ? (
            editingGroups.map(([title, keys], i) => (
              <FieldGroup key={title} title={title} icon={i === 0 ? ClipboardList : BookOpen}>
                <Fields fields={only(keys)} values={v} set={set} feedback={fb} />
              </FieldGroup>
            ))
          ) : (
            (spec.fields.length > 0 || spec.preview) && (
              <section className="intake-group">
                <Fields fields={fields} values={v} set={set} feedback={fb} />
                {spec.preview?.(v)}
              </section>
            )
          )}

          {spec.nextHint && last && (
            <div className="nextpreview">
              <strong>Coming next</strong>
              <p>{typeof spec.nextHint === 'function' ? spec.nextHint(v) : spec.nextHint}</p>
            </div>
          )}
        </div>
        <div className="formdock">
          {err && (
            <p className="error" role="alert">
              <CircleAlert size={16} />
              <span>{err}</span>
            </p>
          )}
          <FormStatus
            fb={fb}
            scope={scope}
            ready={last ? 'All required details are in' : 'This step is complete'}
          />
          <div className="modalfoot">
            {enquiry && step > 0 ? (
              <button
                type="button"
                className="secondary"
                onClick={() => move(step - 1)}
                disabled={busy}
              >
                Back
              </button>
            ) : (
              <CancelButton disabled={busy} />
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? 'Saving…'
                : last
                  ? spec.submit || 'Save changes'
                  : 'Continue to ' + enquirySteps[step + 1].label.toLowerCase()}
              {!busy && <ChevronRight size={16} />}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
