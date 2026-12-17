import React, {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import { X } from 'lucide-react'

const CloseContext = createContext(() => {})
export const useModalClose = () => useContext(CloseContext)

// A command or history traversal can originate outside the form that owns the draft.
const blockers = new Map()
export function guardNavigation(proceed, stay = () => {}) {
  const dialog = [...document.querySelectorAll('dialog[open]')]
    .reverse()
    .find((node) => blockers.has(node))
  if (dialog) blockers.get(dialog)(proceed, stay)
  else proceed()
}

// A side drawer on larger screens and a swipeable bottom sheet on phones.
// `dirty` protects unsaved input from a stray click, Escape or swipe.
export function Modal({
  title,
  kicker,
  children,
  close,
  wide = false,
  intakeLayout = false,
  variant = '',
  dirty = false,
  busy = false,
}) {
  const ref = useRef(null),
    id = useId(),
    confirmation = useRef(null),
    pressed = useRef(null),
    drag = useRef(null)
  const [pending, setPending] = useState(null)
  const asking = !!pending
  // Read before mount, while focus is still on the control that opened the dialog.
  const [opener] = useState(() => document.activeElement)
  useEffect(() => {
    const node = ref.current
    node.showModal()
    node.querySelector('[data-focus]')?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      node.close()
      document.body.style.overflow = document.querySelector('dialog[open]') ? 'hidden' : ''
      opener?.focus?.({ preventScroll: true })
    }
  }, [opener])
  useEffect(() => {
    if (!dirty && !busy) return
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, busy])
  useLayoutEffect(() => {
    if (!dirty && !busy) return
    const node = ref.current
    blockers.set(node, (proceed, stay) => {
      if (busy) stay()
      else setPending({ proceed, stay })
    })
    return () => blockers.delete(node)
  }, [dirty, busy])
  useLayoutEffect(() => {
    if (!asking) return
    const node = confirmation.current
    node.showModal()
    node.querySelector('.primary').focus()
    return () => node.close()
  }, [asking])
  const request = () => {
    if (busy || asking) return
    if (dirty) setPending({})
    else close()
  }
  const stay = () => {
    setPending(null)
    pending?.stay?.()
  }
  const discard = () => {
    flushSync(() => {
      setPending(null)
      close()
    })
    pending?.proceed?.()
  }
  function settle() {
    const node = ref.current
    if (node) {
      node.style.transition = 'transform .2s ease-out'
      node.style.transform = ''
    }
  }
  const swipe = {
    onTouchStart: (e) => {
      if (e.touches.length !== 1 || !window.matchMedia('(max-width: 650px)').matches) return
      drag.current = { y: e.touches[0].clientY, by: 0 }
      ref.current.style.transition = 'none'
    },
    onTouchMove: (e) => {
      if (!drag.current) return
      drag.current.by = Math.max(0, e.touches[0].clientY - drag.current.y)
      ref.current.style.transform = 'translateY(' + drag.current.by + 'px)'
    },
    onTouchEnd: () => {
      const by = drag.current?.by || 0
      drag.current = null
      settle()
      if (by > 110) request()
    },
    onTouchCancel: () => {
      drag.current = null
      settle()
    },
  }
  return (
    <dialog
      ref={ref}
      className={variant}
      aria-labelledby={id}
      onCancel={(e) => {
        if (e.target !== ref.current) return
        e.preventDefault()
        if (asking) stay()
        else request()
      }}
      onPointerDown={(e) => {
        pressed.current = e.target
      }}
      onClick={(e) => {
        // Ignore drags that begin inside the sheet, such as selecting text.
        if (e.target === ref.current && pressed.current === ref.current) request()
      }}
    >
      <CloseContext.Provider value={request}>
        <section
          className={'modal' + (wide ? ' wide' : '') + (intakeLayout ? ' intake-drawer' : '')}
        >
          <div className="modalhead" {...swipe}>
            <span className="grabber" aria-hidden="true" />
            <div>
              {kicker && <small>{kicker}</small>}
              <h2 id={id}>{title}</h2>
            </div>
            <button type="button" aria-label="Close dialog" className="icon" onClick={request}>
              <X size={19} />
            </button>
          </div>
          {children}
          {asking && (
            <dialog
              ref={confirmation}
              className="discard"
              role="alertdialog"
              aria-label="Unsaved changes"
              onCancel={(e) => {
                e.preventDefault()
                stay()
              }}
            >
              <div>
                <strong>Leave without saving?</strong>
                <p>The details you entered here will be lost.</p>
              </div>
              <div>
                <button type="button" className="secondary danger" onClick={discard}>
                  Discard
                </button>
                <button type="button" className="primary" autoFocus onClick={stay}>
                  Keep editing
                </button>
              </div>
            </dialog>
          )}
        </section>
      </CloseContext.Provider>
    </dialog>
  )
}
export function CancelButton({ children = 'Cancel', ...props }) {
  const request = useModalClose()
  return (
    <button type="button" className="secondary" onClick={request} {...props}>
      {children}
    </button>
  )
}
