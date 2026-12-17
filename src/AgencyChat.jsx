import React, { useEffect, useRef, useState } from 'react'
import { CaseTools, FileMarks, FormCard } from './ChatTools'
import { Paperclip, Send, MessageCircle } from 'lucide-react'
import { useCRM } from './ui'
import { chatPage, chatBlob, run, upload } from './service'
import { chatAdmin } from '../functions/lib/engine.js'

function Attachment({ message }) {
  const [image, setImage] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const resource = useRef(null),
    mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (resource.current) URL.revokeObjectURL(resource.current)
    }
  }, [])
  const mime = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
  }[message.file.name.split('.').pop().toLowerCase()]
  async function retrieve(preview) {
    setBusy(true)
    setError('')
    try {
      const blob = await chatBlob(message)
      if (!mounted.current) return
      if (preview) {
        const url = URL.createObjectURL(blob.slice(0, blob.size, mime))
        resource.current = url
        setImage(url)
      } else {
        const url = URL.createObjectURL(blob),
          a = document.createElement('a')
        a.href = url
        a.download = message.file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 5000)
      }
    } catch (e) {
      if (mounted.current) setError(e.message)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  return (
    <div className="chatattachment">
      <button disabled={busy} className="link" onClick={() => retrieve(false)}>
        <Paperclip size={14} />
        {message.file.name}
      </button>
      {mime && !image && (
        <button disabled={busy} className="link" onClick={() => retrieve(true)}>
          View image
        </button>
      )}
      {image && <img alt={message.file.name} src={image} />}{' '}
      {error && <small role="alert">{error}</small>}
    </div>
  )
}

export function Room({ org, name, admin, actor, app }) {
  const caseId = app?.id || ''
  const [pins, setPins] = useState([]),
    revision = useRef('')
  const [rows, setRows] = useState([]),
    [more, setMore] = useState(false),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [older, setOlder] = useState(false),
    [roomError, setRoomError] = useState(''),
    [error, setError] = useState(''),
    [text, setText] = useState(''),
    [file, setFile] = useState(null),
    [tick, reload] = useState(0)
  const feed = useRef(null),
    stick = useRef(true),
    input = useRef(null),
    mounted = useRef(true),
    history = useRef([]),
    paging = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    let active = true,
      checks = 0,
      timer
    async function refresh() {
      try {
        if (document.hidden || paging.current) return
        const latest = checks++ % 12 === 0 ? null : history.current[0]?.id
        const page = await chatPage(org, null, latest, caseId, revision.current)
        if (!active || paging.current || page.unchanged) return
        const old = revision.current === page.revision ? history.current : []
        revision.current = page.revision
        setPins(page.pins || [])
        const extendsOld =
          page.rows.some((r) => r.id === old[0]?.id) || old.some((r) => r.id === page.rows[0]?.id)
        const next = extendsOld
          ? [...new Map([...old, ...page.rows].map((r) => [r.id, r])).values()].sort((a, b) =>
              b.id.localeCompare(a.id),
            )
          : page.rows
        if (!extendsOld || old.length < 40) setMore(page.more)
        history.current = next
        setRows(next)
        setRoomError('')
        setLoading(false)
        if (stick.current)
          requestAnimationFrame(() => {
            if (feed.current) feed.current.scrollTop = feed.current.scrollHeight
          })
      } catch (e) {
        if (active) {
          setRows([])
          setPins([])
          revision.current = ''
          history.current = []
          setMore(false)
          setRoomError(e.message)
          setLoading(false)
        }
      } finally {
        if (active) timer = setTimeout(refresh, 5000)
      }
    }
    refresh()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [org, caseId, tick])
  async function earlier() {
    paging.current = true
    setOlder(true)
    try {
      const page = await chatPage(org, rows.at(-1).id, null, caseId)
      if (!mounted.current) return
      const height = feed.current.scrollHeight
      history.current = [...history.current, ...page.rows]
      setRows(history.current)
      setMore(page.more)
      stick.current = false
      requestAnimationFrame(() => {
        if (feed.current) feed.current.scrollTop += feed.current.scrollHeight - height
      })
    } catch (e) {
      if (mounted.current) setError(e.message)
    } finally {
      paging.current = false
      if (mounted.current) setOlder(false)
    }
  }
  const changed = () => reload((n) => n + 1)
  async function organize(id, patch) {
    await run({ type: 'chat', op: 'organize', id, data: { org, caseId, ...patch } })
    changed()
  }
  async function send(e) {
    e.preventDefault()
    if (busy || (!text.trim() && !file)) return
    setBusy(true)
    setError('')
    try {
      const attachment = file ? await upload(file, 'agency-chat') : null
      await run({
        type: 'chat',
        op: 'send',
        data: { org, caseId, text: text.trim(), ...(attachment ? { file: attachment } : {}) },
      })
      if (mounted.current) {
        setText('')
        setFile(null)
        if (input.current) input.current.value = ''
        stick.current = true
        reload((n) => n + 1)
      }
    } catch (ex) {
      if (mounted.current) setError(ex.message)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  return (
    <section className="card chatroom">
      <header>
        <MessageCircle size={22} />
        <div>
          <h2>{name}</h2>
          <small>
            {admin ? 'Administrator view' : 'Agency team · visible to Hallbridge administrators'}
          </small>
        </div>
      </header>
      {pins.length > 0 && (
        <details className="chatpins">
          <summary>Pinned documents ({pins.length})</summary>
          {pins.map((m) => (
            <div key={m.id}>
              <Attachment message={m} />
              <FileMarks message={m} pinned admin={admin} change={organize} />
            </div>
          ))}
        </details>
      )}
      <div
        ref={feed}
        className="chatfeed"
        aria-label="Conversation"
        onScroll={(e) => {
          const el = e.currentTarget
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 55
        }}
      >
        {more && (
          <button className="secondary" disabled={older} onClick={earlier}>
            Load earlier messages
          </button>
        )}
        {!rows.length && (
          <p className="chatempty">
            {loading
              ? 'Loading conversation…'
              : roomError
                ? 'Conversation unavailable.'
                : 'No messages yet.'}
          </p>
        )}
        {[...rows].reverse().map((m) => (
          <article key={m.id} className={m.createdBy === actor.email ? 'mine' : ''}>
            <div>
              <strong>{m.sender}</strong>
              <time dateTime={m.created}>
                {new Date(m.created).toLocaleString(undefined, {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
              </time>
            </div>
            {m.text && <p>{m.text}</p>}
            {m.form && app && (
              <FormCard message={m} app={app} actor={actor} admin={admin} changed={changed} />
            )}
            {m.documentLabel && <small>{m.documentLabel}</small>}
            {m.restricted && <small>Document access restricted</small>}
            {m.file && (
              <>
                <Attachment message={m} />
                <FileMarks
                  message={m}
                  pinned={pins.some((p) => p.id === m.id)}
                  admin={admin}
                  change={organize}
                />
              </>
            )}
          </article>
        ))}
      </div>
      {roomError && (
        <p role="alert" className="error">
          {roomError}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {app && !admin && <CaseTools app={app} actor={actor} changed={changed} />}
      {!admin && (
        <form className="chatcompose" onSubmit={send}>
          <textarea
            aria-label="Message"
            placeholder="Message your agency…"
            maxLength={4000}
            value={text}
            disabled={busy}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                e.currentTarget.form.requestSubmit()
              }
            }}
          />
          <div>
            {!app && (
              <label className="secondary">
                <Paperclip size={16} />
                Attach file
                <input
                  ref={input}
                  type="file"
                  disabled={busy}
                  onChange={(e) => {
                    const chosen = e.target.files[0]
                    if (chosen && (!chosen.size || chosen.size > 8388608)) {
                      setError('Choose a non-empty file up to 8 MB.')
                      if (input.current) input.current.value = ''
                      setFile(null)
                    } else {
                      setFile(chosen)
                      setError('')
                    }
                  }}
                />
              </label>
            )}
            {!app && <small>{file ? file.name : 'Up to 8 MB'}</small>}
            {file && (
              <button
                type="button"
                className="link"
                disabled={busy}
                onClick={() => {
                  setFile(null)
                  if (input.current) input.current.value = ''
                }}
              >
                Remove
              </button>
            )}
            <button className="primary" disabled={busy || (!text.trim() && !file)}>
              <Send size={16} />
              {busy ? 'Sending…' : 'Send'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
export default function AgencyChat() {
  const { actor, data } = useCRM(),
    admin = chatAdmin(actor)
  const rooms = data.agencies
    .filter((g) => admin || g.id === actor.org)
    .sort((a, b) => a.name.localeCompare(b.name))
  const [selected, choose] = useState(''),
    [caseId, selectCase] = useState('')
  const room = rooms.find((r) => r.id === selected) || rooms[0]
  const apps = data.cases.filter((a) => !a.disposed && a.org === room?.id),
    app = apps.find((a) => a.id === caseId)
  return (
    <>
      <div className="pagehead">
        <div>
          <div className="eyebrow">Team workspace</div>
          <h1>
            Agency chat<span>.</span>
          </h1>
        </div>
        {admin && !!rooms.length && (
          <label className="roompick">
            Agency room
            <select
              value={room.id}
              onChange={(e) => {
                choose(e.target.value)
                selectCase('')
              }}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {room && (
        <label className="chatcontext">
          Conversation
          <select value={app?.id || ''} onChange={(e) => selectCase(e.target.value)}>
            <option value="">General agency chat</option>
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · {a.id}
              </option>
            ))}
          </select>
        </label>
      )}
      {room ? (
        <Room
          key={actor.email + room.id + (app?.id || '')}
          app={app}
          org={room.id}
          name={app ? app.name + ' · ' + app.id : room.name}
          actor={actor}
          admin={admin}
        />
      ) : (
        <p>No agency rooms available.</p>
      )}
    </>
  )
}
