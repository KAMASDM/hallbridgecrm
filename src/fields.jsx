import React, { useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AtSign,
  CalendarDays,
  Check,
  CircleAlert,
  CircleCheck,
  Clock3,
  FileCheck2,
  Link2,
  ListFilter,
  Phone,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { MockQuestions } from './MockQuestions'
import { indiaCities } from './enquiryLocations.js'
import { requiredDocs } from '../functions/lib/documents'
import { attendanceDays } from '../functions/lib/people.js'
import { internal, rights, agencyRights } from '../functions/lib/catalog'
import { useCRM, addDays } from './context'
import { Modal } from './modal'
import { blank, fieldAdvice, isVisible, review } from './feedback'

// Choices for a field, resolved from the workspace where they are not fixed.
export function optionsFor(f, values, { data, actor }) {
  if (['course', 'courses'].includes(f.type))
    return data.courses
      .filter((x) => x.status === 'Active')
      .map((x) => [
        x.id,
        [x.name, x.university, x.campus, x.level, x.intake].filter(Boolean).join(' · '),
      ])
  if (f.type === 'role') {
    const org = values.org || actor.org
    return data.roles
      .filter(
        (r) =>
          r.org === org &&
          r.grants.every((p) => (actor.delegableGrants || actor.grants).includes(p)),
      )
      .map((r) => [r.preset || r.id, r.name])
  }
  if (f.type === 'staff' || f.type === 'adviser')
    return data.members
      .filter((r) => r.status === 'Active' && r.org === actor.org)
      .map((r) => [r.id, r.name])
  if (f.type === 'employee') return data.employees.map((r) => [r.id, r.name])
  return f.options
}

// Tracks what the person has passed over, so a gap is flagged while they work.
export function useFeedback(fields, values) {
  const crm = useCRM()
  const [seen, mark] = useState({})
  const result = review(fields, values, (f) => optionsFor(f, values, crm))
  const add = (entries) =>
    mark((old) => {
      const next = { ...old }
      let changed = false
      for (const [key, how] of entries)
        if (next[key] !== how && next[key] !== 'left') {
          next[key] = how
          changed = true
        }
      return changed ? next : old
    })
  return {
    ...result,
    seen,
    enter(key) {
      const at = result.shown.findIndex((f) => f.key === key)
      add(
        result.shown
          .slice(0, Math.max(0, at))
          .filter((f) => result.issues[f.key])
          .map((f) => [f.key, 'skipped']),
      )
    },
    leave: (key) => add([[key, 'left']]),
    reveal: (list) => add(list.map((f) => [f.key, 'left'])),
  }
}
export function jumpTo(key, root = document) {
  const box = [...root.querySelectorAll('[data-field="' + CSS.escape(key) + '"]')].at(-1)
  if (!box) return
  box.scrollIntoView({ block: 'center', behavior: 'smooth' })
  box.querySelector('input,select,textarea,button')?.focus({ preventScroll: true })
}

// Running count of what is complete, with a shortcut to each gap.
export function FormStatus({ fb, scope, ready = 'Ready to save' }) {
  const root = useRef(null)
  const inScope = (f) => !scope || scope.includes(f.key)
  const required = fb.shown.filter((f) => f.required && inScope(f))
  const gaps = fb.attention.filter(inScope)
  if (!required.length && !gaps.length) return null
  const done = required.filter((f) => !fb.issues[f.key]).length
  return (
    <div ref={root} className={'formstatus' + (gaps.length ? '' : ' complete')}>
      <div className="formmeter" aria-hidden="true">
        <i style={{ width: (required.length ? (100 * done) / required.length : 100) + '%' }} />
      </div>
      <p aria-live="polite">
        {gaps.length ? (
          <>
            <b>
              {done} of {required.length}
            </b>{' '}
            required
          </>
        ) : (
          <>
            <CircleCheck size={16} /> {ready}
          </>
        )}
      </p>
      {gaps.length > 0 && (
        <div className="formgaps">
          <span>Still needed</span>
          {gaps.slice(0, 3).map((f) => (
            <button
              type="button"
              key={f.key}
              className={fb.issues[f.key].kind}
              title={f.label + ' · ' + fb.issues[f.key].text}
              onClick={() => {
                fb.reveal([f])
                jumpTo(f.key, root.current.closest('form') || document)
              }}
            >
              {f.label}
            </button>
          ))}
          {gaps.length > 3 && <span>+{gaps.length - 3} more</span>}
        </div>
      )}
    </div>
  )
}

// Searchable list for long menus. The native menu stays available beside it.
function ListPicker({ title, options, value, choose, close }) {
  const [query, setQuery] = useState('')
  const terms = query.toLowerCase().trim().split(/\s+/)
  const rows = options.filter(([, n]) => terms.every((t) => String(n).toLowerCase().includes(t)))
  const pick = (k) => {
    choose(k)
    close()
  }
  return createPortal(
    <Modal title={title} kicker="Choose from list" close={close} variant="picker">
      <div className="pad">
        <label className="search">
          <Search size={17} />
          <input
            autoFocus
            type="search"
            aria-label="Type to narrow the list"
            placeholder="Type to narrow the list"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              if (rows.length) pick(rows[0][0])
            }}
          />
        </label>
        <div className="picklist">
          {rows.map(([k, n]) => (
            <button type="button" key={k} aria-pressed={k === value} onClick={() => pick(k)}>
              <span>{n}</span>
              {k === value && <Check size={17} />}
            </button>
          ))}
          {!rows.length && <p className="programme-empty">Nothing matches “{query}”.</p>}
        </div>
      </div>
    </Modal>,
    document.body,
  )
}

const leading = {
  email: AtSign,
  tel: Phone,
  url: Link2,
  date: CalendarDays,
  month: CalendarDays,
  'datetime-local': Clock3,
}
const rupees = ['basic', 'hra', 'special', 'pf', 'tax', 'tds']
const prefix = (f) =>
  f.type !== 'number'
    ? ''
    : /GBP/.test(f.label)
      ? '£'
      : /INR/.test(f.label) || rupees.includes(f.key)
        ? '₹'
        : ''
const placeholders = { email: 'name@example.com', tel: '+91 98765 43210', url: 'https://' }
const modes = { email: 'email', tel: 'tel', url: 'url', number: 'decimal' }
function shortcuts(f) {
  if (f.type !== 'date') return []
  if (['due', 'nextRun', 'followUp'].includes(f.key))
    return [
      ['Today', 0],
      ['Tomorrow', 1],
      ['In 3 days', 3],
      ['In a week', 7],
    ]
  return ['birthDate', 'planned', 'deadline', 'expiry', 'effective'].includes(f.key)
    ? []
    : [
        ['Today', 0],
        ['Yesterday', -1],
      ]
}

export function FieldNote({ id, tone = '', children }) {
  return (
    <div id={id} className={'fieldnote ' + tone}>
      {children}
    </div>
  )
}

function FileControl({ f, id, note, value, change, invalid }) {
  const input = useRef(null)
  const chosen = value?.name
  return (
    <div className={'filebox' + (chosen ? ' chosen' : '')}>
      {chosen ? <FileCheck2 size={20} /> : <Upload size={20} />}
      <div>
        <strong>{chosen || 'Choose a file or drop it here'}</strong>
        <small>
          {value?.size
            ? (value.size / 1048576 < 0.1
                ? Math.max(1, Math.round(value.size / 1024)) + ' KB'
                : (value.size / 1048576).toFixed(1) + ' MB') + ' · select to replace'
            : chosen
              ? 'Saved file · select to replace'
              : 'Maximum file size 8 MB'}
        </small>
      </div>
      <input
        ref={input}
        id={id}
        aria-label={f.label}
        type="file"
        aria-description="Maximum file size is 8 MB."
        aria-describedby={note}
        aria-invalid={invalid || undefined}
        required={f.required && !value}
        onChange={(e) => change(f.key, e.target.files[0])}
      />
      {value?.size > 0 && (
        <button
          type="button"
          className="icon"
          aria-label="Remove chosen file"
          onClick={() => {
            input.current.value = ''
            change(f.key, undefined)
          }}
        >
          <Trash2 size={16} />
        </button>
      )}
    </div>
  )
}

export function Fields({ fields, values, set, enquiry = false, feedback }) {
  const crm = useCRM(),
    { data, actor } = crm
  const own = useFeedback(fields, values),
    fb = feedback || own
  const base = useId()
  const [picking, setPicking] = useState(null)
  const programmes = useMemo(
    () =>
      enquiry
        ? [...new Set(data.courses.filter((c) => c.status === 'Active').map((c) => c.name))].sort()
        : [],
    [enquiry, data.courses],
  )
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
  const suggest = (f) => {
    if (!enquiry) return null
    if (f.key === 'currentEducation')
      return [
        'Secondary school',
        'Higher secondary',
        'Diploma',
        'Bachelor’s degree',
        'Master’s degree',
        'Doctorate',
      ]
    if (f.key === 'source')
      return ['Direct enquiry', 'Website', 'Referral', 'Walk-in', 'Education fair', 'Social media']
    if (f.key === 'interest') return programmes
    if (values.country?.trim().toLowerCase() !== 'india') return null
    if (f.key === 'state') return Object.keys(indiaCities)
    return (f.key === 'city' && indiaCities[values.state]) || null
  }
  return (
    <div
      className="fields"
      onFocus={(e) => {
        const key = e.target.closest('[data-field]')?.dataset.field
        if (key) fb.enter(key)
      }}
      onBlur={(e) => {
        const box = e.target.closest('[data-field]')
        if (box && !box.contains(e.relatedTarget)) fb.leave(box.dataset.field)
      }}
    >
      {fields.map((f) => {
        if (!isVisible(f, values)) return null
        const id = base + f.key,
          noteId = id + '-note',
          value = values[f.key],
          issue = fb.issues[f.key],
          how = fb.seen[f.key],
          invalid = !!(issue && how),
          advice = fieldAdvice(f, value)
        const note = (
          <FieldNote
            id={noteId}
            tone={invalid ? (how === 'skipped' ? 'skipped' : 'bad') : advice ? 'advice' : ''}
          >
            {invalid && (
              <>
                <CircleAlert size={13} />
                <span>
                  {how === 'skipped' && issue.kind === 'missing'
                    ? 'You missed this one. It’s required'
                    : issue.text}
                </span>
              </>
            )}
            {advice &&
              (advice.value ? (
                <button type="button" onClick={() => change(f.key, advice.value)}>
                  {advice.text}
                </button>
              ) : (
                !invalid && <span>{advice.text}</span>
              ))}
          </FieldNote>
        )
        const state =
          (invalid ? (how === 'skipped' ? ' skipped' : ' bad') : '') +
          (!issue && !blank(value) ? ' good' : '')
        const opts = optionsFor(f, values, crm)
        if (['courses', 'permissions', 'multi'].includes(f.type)) {
          const choices =
            f.type === 'courses'
              ? opts.filter(
                  ([key]) =>
                    !f.exclude?.includes(key) &&
                    !(
                      values.leadId &&
                      data.cases.some(
                        (app) =>
                          app.leadId === values.leadId && !app.disposed && app.courseId === key,
                      )
                    ),
                )
              : (f.type === 'permissions'
                  ? Object.keys(rights).filter(
                      (k) =>
                        k !== 'leads' &&
                        actor.grants.includes(k) &&
                        ((values.org || actor.org) === internal ||
                          (agencyRights.includes(k) &&
                            (
                              data.agencies.find((g) => g.id === (values.org || actor.org))
                                ?.allowedRights || agencyRights
                            ).includes(k))),
                    )
                  : opts
                ).map((k) => [k, f.type === 'permissions' ? rights[k] : k])
          const picked = value || [],
            keys = choices.map(([k]) => k),
            all = keys.length > 0 && keys.every((k) => picked.includes(k))
          return (
            <div key={f.key} className={'field span2' + state} data-field={f.key}>
              <fieldset className="checkgrid" aria-describedby={noteId}>
                <legend>
                  {f.label} {!f.required && <em>Optional</em>}
                </legend>
                <div className="checktools span2">
                  <small>{picked.length ? picked.length + ' selected' : 'None selected'}</small>
                  {keys.length > 4 && (
                    <button
                      type="button"
                      className="link"
                      onClick={() =>
                        change(
                          f.key,
                          all
                            ? picked.filter((k) => !keys.includes(k))
                            : [...new Set([...picked, ...keys])],
                        )
                      }
                    >
                      {all ? 'Clear all' : 'Select all'}
                    </button>
                  )}
                </div>
                {f.key === 'required' && (
                  <p className="span2">
                    Standard checklist{values.level ? ' (' + values.level + ')' : ''} ·{' '}
                    {requiredDocs({ level: values.level }).join(', ')}
                  </p>
                )}
                {choices.map(([k, n]) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={picked.includes(k)}
                      onChange={(e) =>
                        change(
                          f.key,
                          e.target.checked ? [...picked, k] : picked.filter((x) => x !== k),
                        )
                      }
                    />
                    {n}
                  </label>
                ))}
              </fieldset>
              {note}
            </div>
          )
        }
        const pairs = opts?.map((o) => (Array.isArray(o) ? o : [o, o]))
        const suggestions = suggest(f)
        const Icon = leading[f.type],
          money = prefix(f)
        const common = {
          id,
          'aria-label': f.label,
          'aria-describedby': noteId,
          'aria-invalid': invalid || undefined,
          required: f.required,
        }
        return (
          <React.Fragment key={f.key}>
            {f.mockRound && <MockQuestions round={f.mockRound} expanded />}
            <div
              className={
                'field' + (['textarea', 'course', 'file'].includes(f.type) ? ' span2' : '') + state
              }
              data-field={f.key}
            >
              <label htmlFor={id}>
                {f.label} {!f.required && <em>Optional</em>}
              </label>
              {f.type === 'file' ? (
                <FileControl
                  f={f}
                  id={id}
                  note={noteId}
                  value={value}
                  change={change}
                  invalid={invalid}
                />
              ) : (
                <div className={'control' + (pairs ? ' menu' : '')}>
                  {Icon && <Icon className="lead" size={16} aria-hidden="true" />}
                  {money && (
                    <span className="lead" aria-hidden="true">
                      {money}
                    </span>
                  )}
                  {pairs ? (
                    <select
                      {...common}
                      value={value || ''}
                      onChange={(e) => change(f.key, e.target.value)}
                    >
                      <option value="">
                        {f.type === 'adviser' ? 'Assign automatically' : 'Select…'}
                      </option>
                      {pairs.map(([k, n]) => (
                        <option key={k} value={k}>
                          {n}
                        </option>
                      ))}
                    </select>
                  ) : f.type === 'textarea' ? (
                    <textarea
                      {...common}
                      value={value || ''}
                      onChange={(e) => change(f.key, e.target.value)}
                    />
                  ) : (
                    <input
                      {...common}
                      list={suggestions ? id + '-list' : undefined}
                      type={f.type || 'text'}
                      inputMode={modes[f.type]}
                      placeholder={placeholders[f.type]}
                      autoComplete="off"
                      min={f.type === 'number' ? 0 : undefined}
                      step={f.type === 'number' ? 'any' : undefined}
                      value={value ?? ''}
                      onChange={(e) => change(f.key, e.target.value)}
                    />
                  )}
                  {!issue && !advice && !blank(value) && (
                    <CircleCheck className="tick" size={16} aria-hidden="true" />
                  )}
                  {pairs?.length > 8 && (
                    <button
                      type="button"
                      className="icon pick"
                      aria-label="Search this list"
                      title="Search this list"
                      onClick={() => setPicking(f.key)}
                    >
                      <ListFilter size={16} />
                    </button>
                  )}
                </div>
              )}
              {suggestions && (
                <datalist id={id + '-list'}>
                  {suggestions.map((s) => (
                    <option value={s} key={s} />
                  ))}
                </datalist>
              )}
              {shortcuts(f).length > 0 && (
                <div className="quickpicks">
                  {shortcuts(f).map(([name, days]) => (
                    <button
                      type="button"
                      key={name}
                      aria-pressed={value === addDays(days)}
                      onClick={() => change(f.key, addDays(days))}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
              {note}
              {picking === f.key && (
                <ListPicker
                  title={f.label}
                  options={pairs}
                  value={value}
                  choose={(k) => change(f.key, k)}
                  close={() => setPicking(null)}
                />
              )}
            </div>
          </React.Fragment>
        )
      })}
    </div>
  )
}
