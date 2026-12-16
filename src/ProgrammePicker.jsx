import React, { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'

const pageSize = 8

export default function ProgrammePicker({ courses, cases, leadId, selected, change }) {
  const [query, setQuery] = useState('')
  const [campus, setCampus] = useState('')
  const [intake, setIntake] = useState('')
  const [limit, setLimit] = useState(pageSize)
  const available = useMemo(() => {
    const existing = new Set(
      cases.filter((c) => c.leadId === leadId && !c.disposed).map((c) => c.courseId),
    )
    return courses
      .filter((c) => c.status === 'Active' && !existing.has(c.id))
      .sort((a, b) => a.name.localeCompare(b.name) || a.intake.localeCompare(b.intake))
  }, [courses, cases, leadId])
  const selectedIds = new Set(selected)
  const terms = query.toLowerCase().trim().split(/\s+/)
  const results = available.filter((c) => {
    const text = [c.name, c.university, c.campus, c.intake, c.level].join(' ').toLowerCase()
    return (
      (!campus || campus === c.campus) &&
      (!intake || intake === c.intake) &&
      terms.every((term) => text.includes(term))
    )
  })
  const toggle = (id) =>
    change(selectedIds.has(id) ? selected.filter((key) => key !== id) : [...selected, id])
  return (
    <section className="programme-picker" aria-label="University programmes and intakes">
      <label className="programme-search">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          aria-label="Search programmes"
          placeholder="Search course or university"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setLimit(pageSize)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault()
          }}
        />
      </label>
      <div className="programme-filters">
        {[
          ['Campus', campus, setCampus, 'campus'],
          ['Intake', intake, setIntake, 'intake'],
        ].map(([label, value, set, key]) => (
          <label key={key}>
            {label}
            <select
              value={value}
              aria-label={label}
              onChange={(e) => {
                set(e.target.value)
                setLimit(pageSize)
              }}
            >
              <option value="">All {label === 'Campus' ? 'campuses' : 'intakes'}</option>
              {[...new Set(available.map((c) => c[key]).filter(Boolean))].sort().map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {selected.length > 0 && (
        <ul className="programme-shortlist" aria-label="Selected programmes">
          {available
            .filter((c) => selectedIds.has(c.id))
            .map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  aria-label={
                    'Remove ' +
                    [c.name, c.university, c.campus, c.intake].filter(Boolean).join(' · ')
                  }
                  onClick={() => toggle(c.id)}
                >
                  {[c.name, c.university, c.campus, c.intake].filter(Boolean).join(' · ')}
                  <X size={14} />
                </button>
              </li>
            ))}
        </ul>
      )}
      <p className="programme-count" aria-live="polite">
        {results.length} {results.length === 1 ? 'programme' : 'programmes'} · {selected.length}{' '}
        selected
      </p>
      <div className="programme-results">
        {results.slice(0, limit).map((c) => (
          <label key={c.id} className={selectedIds.has(c.id) ? 'chosen' : ''}>
            <input type="checkbox" checked={selectedIds.has(c.id)} onChange={() => toggle(c.id)} />
            <span>
              <strong>{c.name}</strong>
              <small>
                {[c.university, c.campus, c.level, c.intake].filter(Boolean).join(' · ')}
              </small>
            </span>
          </label>
        ))}
      </div>
      {!results.length && (
        <p className="programme-empty">
          {available.length
            ? 'No programmes match these filters.'
            : 'There are no additional active programmes for this enquiry.'}
        </p>
      )}
      {!results.length && available.length > 0 && (
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setQuery('')
            setCampus('')
            setIntake('')
            setLimit(pageSize)
          }}
        >
          Clear filters
        </button>
      )}
      {results.length > limit && (
        <button
          type="button"
          className="secondary more-programmes"
          onClick={() => setLimit(limit + pageSize)}
        >
          Show more programmes
        </button>
      )}
    </section>
  )
}
