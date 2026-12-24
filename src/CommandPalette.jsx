import React, { useEffect, useMemo, useRef, useState } from 'react'
import { CornerDownLeft, Plus, Search, SearchX } from 'lucide-react'
import { titles } from '../functions/lib/forms'
import { useCRM, Avatar, Badge } from './ui'

// Finds records, opens workspaces and starts new work from the keyboard or by touch.
export function CommandPalette({ groups, creates, execute }) {
  const { data, actor, open, nav } = useCRM()
  const [q, setQ] = useState(''),
    [at, setAt] = useState(0)
  const list = useRef(null)
  const items = useMemo(() => {
    const text = q.trim().toLowerCase(),
      has = (s) =>
        String(s || '')
          .toLowerCase()
          .includes(text)
    const actions = creates
      .filter((c) => !text || has(c.name))
      .map((c) => ({ ...c, group: 'Start something new', key: 'new-' + c.name, Icon: Plus }))
    const pages = groups
      .flatMap(([, links]) => links)
      .filter(([, name]) => !text || has(name))
      .map(([key, name, Icon]) => ({
        group: 'Go to',
        key: 'go-' + key,
        name,
        Icon,
        run: () => nav(key),
      }))
    if (!text) return [...actions, ...pages]
    const destinations = new Set(groups.flatMap(([, links]) => links.map(([id]) => id)))
    const records = Object.entries(data)
      .filter(
        ([type]) =>
          type !== 'leads' &&
          (actor.org === 'hallbridge' ||
            destinations.has(['members', 'roles'].includes(type) ? 'access' : type)),
      )
      .flatMap(([t, rows]) =>
        rows
          .filter((r) => [r.id, r.name, r.course, r.subject, r.email].some(has))
          .map((r) => ({
            group: 'Records',
            key: t + r.id,
            name: r.name || r.subject || r.id,
            note: [titles[t] || t, r.id, r.course].filter(Boolean).join(' · '),
            status: r.stage || r.status,
            person: ['cases', 'leads', 'members', 'employees'].includes(t),
            run: () => open(t, r.id),
          })),
      )
      .slice(0, 30)
    return [...records, ...pages, ...actions]
  }, [q, data, actor.org, groups, creates])
  const index = Math.min(at, Math.max(0, items.length - 1))
  useEffect(() => {
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [index, q])
  return (
    <div className="palettebody">
      <label className="search">
        <Search size={19} />
        <input
          data-focus
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-results"
          aria-activedescendant={items[index] ? 'palette-' + index : undefined}
          aria-label="Search names, references and courses"
          placeholder="Search names, references and courses"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setAt(0)
          }}
          onKeyDown={(e) => {
            if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
              e.preventDefault()
              const n = items.length
              if (n) setAt((index + (e.key === 'ArrowDown' ? 1 : n - 1)) % n)
            } else if (e.key === 'Enter') {
              e.preventDefault()
              if (items[index]) execute(items[index].run)
            }
          }}
        />
      </label>
      <div className="paletteresults" id="palette-results" role="listbox" ref={list}>
        {items.map((item, i) => (
          <React.Fragment key={item.key}>
            {item.group !== items[i - 1]?.group && <h3 role="presentation">{item.group}</h3>}
            <button
              id={'palette-' + i}
              role="option"
              aria-selected={i === index}
              tabIndex={-1}
              onMouseMove={() => i !== index && setAt(i)}
              onClick={() => execute(item.run)}
            >
              {item.Icon ? (
                <span className="paletteicon">
                  <item.Icon size={17} />
                </span>
              ) : item.person ? (
                <Avatar name={item.name} />
              ) : (
                <span className="paletteicon">
                  <Search size={16} />
                </span>
              )}
              <span>
                {item.name}
                {item.note && <small>{item.note}</small>}
              </span>
              {item.status && <Badge value={item.status} />}
            </button>
          </React.Fragment>
        ))}
        {!items.length && (
          <div className="empty">
            <span className="emptyicon">
              <SearchX size={22} />
            </span>
            <span>
              No matches for “{q}”. Try a surname, a reference such as HB-27090, or a course.
            </span>
          </div>
        )}
      </div>
      <p className="palettehelp">
        <kbd>↑</kbd> <kbd>↓</kbd> to move · <CornerDownLeft size={13} /> to open · <kbd>esc</kbd> to
        close
      </p>
    </div>
  )
}
