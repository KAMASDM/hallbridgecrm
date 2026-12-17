import { MockQuestions } from './MockQuestions'
import { validate } from '../functions/lib/engine.js'
import ProgrammePicker from './ProgrammePicker'
import { indiaCities } from './enquiryLocations.js'
import { requiredDocs } from '../functions/lib/documents'
import { attendanceDays } from '../functions/lib/people.js'
import React, { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import {
  X,
  ChevronRight,
  Inbox,
  ArrowUpRight,
  UserRound,
  GraduationCap,
  CalendarCheck,
  MapPin,
  BookOpen,
  ClipboardList,
  Check,
} from 'lucide-react'
import { internal, rights, agencyRights } from '../functions/lib/catalog'
import { upload } from './service'
export const C = createContext(null),
  useCRM = () => useContext(C)
export const date = (s) =>
  s
    ? new Date(s.length === 10 ? s + 'T12:00:00' : s).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
      })
    : '—'
export const human = (s) =>
  String(s || '')
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase())
export const initials = (n) =>
  (n || '')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
export function Avatar({ name, size = 34 }) {
  const n = (name || 'A').charCodeAt(0) % 5
  return (
    <span className={'avatar av' + n} style={{ width: size, height: size }}>
      {initials(name)}
    </span>
  )
}
export function Badge({ value }) {
  const s = String(value || '')
  return (
    <span
      className={
        'badge ' +
        (/refused|Failed|Blocked|Declined|Rejected|Overdue/i.test(s)
          ? 'red'
          : /await|pending|due|Draft|review|Mock/i.test(s)
            ? 'amber'
            : /offer|CAS|Approved|Enrolled|Active|Done|Passed|granted|Accepted/i.test(s)
              ? 'green'
              : 'blue')
      }
    >
      <i />
      {s || 'Open'}
    </span>
  )
}
export function Empty({ text = 'No records match this view.' }) {
  return (
    <div className="empty">
      <Inbox size={25} />
      <span>{text}</span>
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
export function Modal({ title, kicker, children, close, wide = false, intakeLayout = false }) {
  const ref = useRef(null),
    id = useId()
  useEffect(() => {
    const prev = document.activeElement,
      node = ref.current
    node.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      node.close()
      document.body.style.overflow = document.querySelector('dialog[open]') ? 'hidden' : ''
      prev?.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section className={'modal ' + (wide ? 'wide' : '') + (intakeLayout ? ' intake-drawer' : '')}>
        <div className="modalhead">
          <div>
            {kicker && <small>{kicker}</small>}
            <h2 id={id}>{title}</h2>
          </div>
          <button aria-label="Close dialog" className="icon" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}
export function Fields({ fields, values, set, enquiry = false }) {
  const { data, actor } = useCRM()
  const locationId = useId()
  const change = (k, v) =>
    set((old) => {
      const next = { ...old, [k]: v }
      if (k === 'leadId' && old.leadId !== v) {
        delete next.courseIds
        delete next.admissionsCircumstances
      }
      if (k === 'org' && v !== old.org) {
        delete next.alsoInternal
        delete next.roleId
        delete next.grants
      }
      if (
        fields.some((f) => f.key === 'paidDays') &&
        ['employee', 'month'].includes(k) &&
        next.month &&
        next.employee
      ) {
        const emp = data.employees.find((e) => e.id === next.employee)
        Object.assign(
          next,
          attendanceDays(
            emp,
            next.month,
            data.attendance.filter((a) => a.employee === emp.id),
          ),
        )
      }
      return next
    })
  return (
    <div className="fields">
      {fields.map((f) => {
        if (f.after && !values[f.after]) return null
        if (f.key === 'alsoInternal' && (!values.org || values.org === internal)) return null
        const suggestions =
          enquiry &&
          ((f.key === 'currentEducation' && [
            'Secondary school',
            'Higher secondary',
            'Diploma',
            'Bachelor’s degree',
            'Master’s degree',
            'Doctorate',
          ]) ||
            (values.country?.trim().toLowerCase() === 'india' &&
              (f.key === 'state'
                ? Object.keys(indiaCities)
                : f.key === 'city' && indiaCities[values.state])))
        let opts = f.options
        if (['course', 'courses'].includes(f.type))
          opts = data.courses
            .filter((x) => x.status === 'Active')
            .map((x) => [
              x.id,
              [x.name, x.university, x.campus, x.level, x.intake].filter(Boolean).join(' · '),
            ])
        if (f.type === 'role') {
          const org = values.org || actor.org
          opts = data.roles
            .filter((r) => r.org === org && r.grants.every((p) => actor.grants.includes(p)))
            .map((r) => [r.preset || r.id, r.name])
        }
        if (f.type === 'courses')
          return (
            <fieldset key={f.key} className="checkgrid">
              <legend>{f.label}</legend>
              {opts
                .filter(
                  ([id]) =>
                    !f.exclude?.includes(id) &&
                    !(
                      values.leadId &&
                      data.cases.some(
                        (app) =>
                          app.leadId === values.leadId && !app.disposed && app.courseId === id,
                      )
                    ),
                )
                .map(([id, label]) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      checked={(values[f.key] || []).includes(id)}
                      onChange={(e) =>
                        change(
                          f.key,
                          e.target.checked
                            ? [...(values[f.key] || []), id]
                            : values[f.key].filter((x) => x !== id),
                        )
                      }
                    />
                    {label}
                  </label>
                ))}
            </fieldset>
          )
        if (f.type === 'staff' || f.type === 'adviser')
          opts = data.members
            .filter((r) => r.status === 'Active' && r.org === actor.org)
            .map((r) => [r.id, r.name])
        if (f.type === 'employee') opts = data.employees.map((r) => [r.id, r.name])
        if (f.type === 'permissions' || f.type === 'multi') {
          const choices =
            f.type === 'permissions'
              ? Object.keys(rights).filter(
                  (k) =>
                    actor.grants.includes(k) &&
                    ((values.org || actor.org) === internal ||
                      (agencyRights.includes(k) &&
                        (
                          data.agencies.find((g) => g.id === (values.org || actor.org))
                            ?.allowedRights || agencyRights
                        ).includes(k))),
                )
              : opts
          return (
            <fieldset key={f.key} className="checkgrid">
              <legend>{f.label}</legend>
              {f.key === 'required' && (
                <p className="span2">
                  Standard checklist{values.level ? ' (' + values.level + ')' : ''} ·{' '}
                  {requiredDocs({ level: values.level }).join(', ')}
                </p>
              )}
              {choices.map((k) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={(values[f.key] || []).includes(k)}
                    onChange={(e) =>
                      change(
                        f.key,
                        e.target.checked
                          ? [...(values[f.key] || []), k]
                          : (values[f.key] || []).filter((x) => x !== k),
                      )
                    }
                  />
                  {f.type === 'permissions' ? rights[k] : k}
                </label>
              ))}
            </fieldset>
          )
        }
        return (
          <React.Fragment key={f.key}>
            {f.mockRound && <MockQuestions round={f.mockRound} expanded />}
            <label
              key={f.key}
              className={['textarea', 'course', 'file'].includes(f.type) ? 'span2' : ''}
            >
              <span>
                {f.label} {!f.required && <em>Optional</em>}
              </span>
              {opts ? (
                <select
                  aria-label={f.label}
                  required={f.required}
                  value={values[f.key] || ''}
                  onChange={(e) => change(f.key, e.target.value)}
                >
                  <option value="">
                    {f.type === 'adviser' ? 'Assign automatically' : 'Select…'}
                  </option>
                  {opts.map((o) => {
                    const [k, n] = Array.isArray(o) ? o : [o, o]
                    return (
                      <option key={k} value={k}>
                        {n}
                      </option>
                    )
                  })}
                </select>
              ) : f.type === 'textarea' ? (
                <textarea
                  aria-label={f.label}
                  required={f.required}
                  value={values[f.key] || ''}
                  onChange={(e) => change(f.key, e.target.value)}
                />
              ) : f.type === 'file' ? (
                <>
                  <input
                    aria-label={f.label}
                    type="file"
                    aria-description="Maximum file size is 8 MB."
                    required={f.required && !values[f.key]}
                    onChange={(e) => change(f.key, e.target.files[0])}
                  />
                  <small>Maximum file size 8 MB</small>
                </>
              ) : (
                <input
                  aria-label={f.label}
                  list={suggestions ? locationId + f.key : undefined}
                  type={f.type || 'text'}
                  required={f.required}
                  min={f.type === 'number' ? 0 : undefined}
                  step={f.type === 'number' ? 'any' : undefined}
                  value={values[f.key] ?? ''}
                  onChange={(e) => change(f.key, e.target.value)}
                />
              )}
              {suggestions && (
                <datalist id={locationId + f.key}>
                  {suggestions.map((value) => (
                    <option value={value} key={value} />
                  ))}
                </datalist>
              )}
            </label>
          </React.Fragment>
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
        ['currentEducation', 'destination', 'interest', 'enquiryNotes'],
      ],
      [
        ClipboardList,
        'Personal background',
        ['nationality', 'birthDate', 'passportNumber', 'married', 'visaRefusal'],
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
export function FormDialog({ spec, close }) {
  const [v, set] = useState(spec.initial || {}),
    [busy, b] = useState(false),
    [err, error] = useState('')
  const [step, setStep] = useState(0)
  const heading = useRef(null)
  const { data } = useCRM()
  const editingGroups = spec.groups
  const intakeLayout = !!(spec.layout || editingGroups)
  const enquiry = spec.layout === 'enquiry',
    application = spec.layout === 'application'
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
    if (enquiry) {
      for (const [, , keys] of enquirySteps[step].groups) {
        for (const key of keys) {
          const field = spec.fields.find((f) => f.key === key)
          try {
            validate([field], v)
          } catch (ex) {
            error(field.label + ' — ' + ex.message)
            e.currentTarget.querySelector('[aria-label="' + CSS.escape(field.label) + '"]')?.focus()
            return
          }
        }
      }
    }
    if (enquiry && step < enquirySteps.length - 1) {
      move(step + 1)
      return
    }
    b(true)
    error('')
    try {
      const keys = [...spec.fields.map((f) => f.key), 'org', 'preset', 'status']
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
  return (
    <Modal
      intakeLayout={intakeLayout}
      wide={intakeLayout}
      title={spec.title}
      kicker={spec.kicker}
      close={() => !busy && close()}
    >
      <form
        onSubmit={submit}
        onInvalidCapture={(e) => {
          const field = e.currentTarget.querySelector(':invalid')
          if (field !== e.target) return
          const label =
            field.getAttribute('aria-label') ||
            field.labels?.[0]?.childNodes[0]?.textContent ||
            'Field'
          error(label + ' — ' + field.validationMessage)
        }}
      >
        <div className={intakeLayout ? 'intake-scroll' : undefined}>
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
                  <Fields
                    enquiry
                    fields={keys.map((k) => spec.fields.find((f) => f.key === k))}
                    values={v}
                    set={set}
                  />
                </FieldGroup>
              ))}
            </>
          ) : application ? (
            <>
              <div className="application-route">
                <strong>Registered student</strong>
                <span>→</span>
                <strong>Programme</strong>
                <span>→</span>
                <span>Documents</span>
              </div>
              <FieldGroup icon={UserRound} title="Student">
                <Fields
                  fields={spec.fields.filter((f) => f.key === 'leadId')}
                  values={v}
                  set={set}
                />
                {spec.preview?.(v)}
              </FieldGroup>
              {v.leadId && (
                <>
                  <FieldGroup icon={BookOpen} title="Programme selection">
                    <ProgrammePicker
                      key={v.leadId}
                      courses={data.courses}
                      cases={data.cases}
                      leadId={v.leadId}
                      selected={v.courseIds || []}
                      change={(courseIds) => set((old) => ({ ...old, courseIds }))}
                    />
                  </FieldGroup>
                  <details className="intake-group intake-optional">
                    <summary>
                      Additional admissions circumstances <small>Optional</small>
                    </summary>
                    <Fields
                      fields={spec.fields.filter((f) => f.key === 'admissionsCircumstances')}
                      values={v}
                      set={set}
                    />
                  </details>
                </>
              )}
            </>
          ) : editingGroups ? (
            editingGroups.map(([title, keys], i) => (
              <FieldGroup key={title} title={title} icon={i === 0 ? ClipboardList : BookOpen}>
                <Fields
                  fields={keys.map((k) => spec.fields.find((f) => f.key === k))}
                  values={v}
                  set={set}
                />
              </FieldGroup>
            ))
          ) : (
            <>
              <Fields fields={spec.fields} values={v} set={set} />
              {spec.preview?.(v)}
            </>
          )}

          {spec.nextHint && (!enquiry || step === enquirySteps.length - 1) && (
            <div className="nextpreview">
              <strong>Coming next</strong>
              <p>{typeof spec.nextHint === 'function' ? spec.nextHint(v) : spec.nextHint}</p>
            </div>
          )}
        </div>
        {err && (
          <p className="error" role="alert">
            {err}
          </p>
        )}
        <div className="modalfoot">
          <button
            type="button"
            className="secondary"
            onClick={enquiry && step > 0 ? () => move(step - 1) : close}
            disabled={busy}
          >
            {enquiry && step > 0 ? 'Back' : 'Cancel'}
          </button>
          <button className="primary" disabled={busy || (spec.canSubmit && !spec.canSubmit(v))}>
            {busy
              ? 'Saving…'
              : enquiry && step < enquirySteps.length - 1
                ? 'Continue to ' + enquirySteps[step + 1].label.toLowerCase()
                : spec.submit || 'Save changes'}
            <ChevronRight size={16} />
          </button>
        </div>
      </form>
    </Modal>
  )
}
