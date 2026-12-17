// Live form feedback. These rules mirror `validate` in functions/lib/engine.js, which
// remains the authority when a form is saved. Keeping them pure makes them testable.
import { internal } from '../functions/lib/catalog.js'

const MAX_FILE = 8388608
const isFile = (v) => typeof File !== 'undefined' && v instanceof File
export const blank = (v) =>
  v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length)

// A field can depend on an earlier answer. Hidden fields are never reported as missing.
export function isVisible(f, values) {
  if (f.after && !values[f.after]) return false
  if (f.key === 'alsoInternal' && (!values.org || values.org === internal)) return false
  return true
}

const choices = ['select', 'course', 'courses', 'staff', 'adviser', 'employee', 'role']
export function fieldIssue(f, value, options) {
  if (blank(value)) {
    if (!f.required) return null
    return {
      kind: 'missing',
      text:
        f.type === 'file'
          ? 'Attach a file to continue'
          : choices.includes(f.type)
            ? 'Choose an option'
            : ['multi', 'permissions'].includes(f.type)
              ? 'Select at least one'
              : 'This is required',
    }
  }
  const bad = (text) => ({ kind: 'invalid', text })
  if (isFile(value)) {
    if (!value.size) return bad('This file is empty. Choose another one.')
    if (value.size > MAX_FILE)
      return bad('This file is ' + (value.size / 1048576).toFixed(1) + ' MB. The limit is 8 MB.')
    return null
  }
  if (Array.isArray(value) || typeof value === 'object') return null
  const s = String(value).trim()
  if (s.length > 8000) return bad('Shorten this to 8,000 characters or fewer')
  if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))
    return bad(
      s.includes('@') ? 'Finish the address, for example name@example.com' : 'Add the @ and domain',
    )
  if (f.type === 'url' && !/^https:\/\/[^\s/]+\/.+$/i.test(s))
    return bad('Use the full page address, starting with https://')
  if (f.type === 'tel' && !/^\+[\d ()-]{7,20}$/.test(s))
    return bad(
      s.startsWith('+')
        ? 'Use 7 to 20 digits after the +'
        : 'Start with the country code, for example +91',
    )
  if (f.type === 'number') {
    if (!Number.isFinite(+s) || +s < 0) return bad('Enter zero or a positive number')
    if (/\(1–5\)/.test(f.label) && (+s < 1 || +s > 5)) return bad('Score from 1 to 5')
  }
  if (f.type === 'date') {
    const time = Date.parse(s)
    if (
      !/^\d{4}-\d\d-\d\d$/.test(s) ||
      !Number.isFinite(time) ||
      new Date(time).toISOString().slice(0, 10) !== s
    )
      return bad('Enter a complete date')
  }
  if (options && choices.includes(f.type)) {
    const known = options.some((o) => String(Array.isArray(o) ? o[0] : o) === s)
    if (!known && (f.required || f.type === 'select'))
      return bad('Choose one of the listed options')
  }
  return null
}

const domains = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.in': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'hotmial.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
}
const deadlines = ['due', 'nextRun', 'followUp', 'expiry']
// Optional advice. `value` is a one-tap correction when one is clear.
export function fieldAdvice(f, value, now = new Date().toLocaleDateString('en-CA')) {
  if (blank(value) || typeof value !== 'string') return null
  const s = value.trim()
  if (f.type === 'email') {
    const [name, domain = ''] = s.split('@'),
      fixed = domains[domain.toLowerCase()]
    return fixed
      ? { text: 'Did you mean ' + name + '@' + fixed + '?', value: name + '@' + fixed }
      : null
  }
  if (f.type === 'tel') {
    const digits = s.replace(/[\s()-]/g, '')
    const fixed = /^[6-9]\d{9}$/.test(digits)
      ? '+91 ' + digits
      : /^91[6-9]\d{9}$/.test(digits)
        ? '+' + digits
        : /^00\d{7,18}$/.test(digits)
          ? '+' + digits.slice(2)
          : ''
    return fixed ? { text: 'Use ' + fixed + '?', value: fixed } : null
  }
  if (f.type === 'url' && /^http:\/\//i.test(s))
    return { text: 'Use the secure https:// address?', value: s.replace(/^http:/i, 'https:') }
  if (f.type === 'date' && deadlines.includes(f.key) && /^\d{4}/.test(s) && s < now)
    return { text: 'This date has already passed' }
  if (f.key === 'birthDate' && s > now) return { text: 'Date of birth is in the future' }
  return null
}

// Summarises a form for the progress strip.
export function review(fields, values, optionsOf = () => undefined) {
  const shown = fields.filter((f) => isVisible(f, values))
  const issues = {}
  for (const f of shown) {
    const issue = fieldIssue(f, values[f.key], optionsOf(f))
    if (issue) issues[f.key] = issue
  }
  const required = shown.filter((f) => f.required)
  return {
    shown,
    issues,
    required: required.length,
    complete: required.filter((f) => !issues[f.key]).length,
    attention: shown.filter((f) => issues[f.key]),
  }
}
