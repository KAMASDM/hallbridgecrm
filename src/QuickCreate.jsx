import React, { useEffect, useRef, useState } from 'react'
import { ChevronDown, Plus } from 'lucide-react'

export function QuickCreate({ items }) {
  const [open, toggle] = useState(false)
  const root = useRef(null)
  useEffect(() => {
    if (!open) return
    root.current.querySelector('[role=menuitem]')?.focus()
    const away = (e) => {
      if (!root.current?.contains(e.target)) toggle(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])
  if (!items.length) return null
  function keys(e) {
    if (!open) return
    const rows = [...root.current.querySelectorAll('[role=menuitem]')],
      i = rows.indexOf(document.activeElement)
    if (e.key === 'Escape' || e.key === 'Tab') {
      toggle(false)
      if (e.key === 'Escape') root.current.querySelector('button').focus()
    } else if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault()
      rows[(i + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length].focus()
    }
  }
  return (
    <div className="quickcreate" ref={root} onKeyDown={keys}>
      <button
        className="secondary"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <Plus size={16} />
        Create
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="menu" role="menu" aria-label="Create">
          {items.map(({ name, hint, Icon, run }) => (
            <button
              key={name}
              role="menuitem"
              onClick={() => {
                toggle(false)
                run()
              }}
            >
              <span className="paletteicon">
                <Icon size={17} />
              </span>
              <span>
                {name}
                <small>{hint}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
