import React, { useRef, useState } from 'react'
import { ArrowRight, CirclePlay, Search } from 'lucide-react'
import catalogue from './tutorialCatalogue.json'
import { hrCan } from '../functions/lib/people.js'
import { internal } from '../functions/lib/catalog.js'

const clock = (seconds) =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
export function visibleTutorials(actor, groups) {
  const modules = new Set(groups.flatMap(([, items]) => items.map(([id]) => id)))
  return catalogue.filter(
    (lesson) =>
      !['journey-tour', 'enquiry', 'applications'].includes(lesson.id) &&
      modules.has(lesson.module) &&
      lesson.grants.every((grant) => actor.grants.includes(grant)) &&
      (!lesson.hr || hrCan(actor, lesson.hr)) &&
      (!lesson.superAdmin || actor.superAdmin) &&
      (!lesson.audience || (actor.org === internal ? 'internal' : 'agency') === lesson.audience),
  )
}

function Player({ lesson }) {
  const ref = useRef(null)
  const pending = useRef(null)
  const [failed, setFailed] = useState(false)
  const file = '/tutorials/' + lesson.id
  const revision = '?v=' + lesson.mediaVersion
  function jump(start) {
    const player = ref.current
    if (player.readyState >= 1) player.currentTime = start
    else pending.current = start
    player.play().catch(() => {})
  }
  return (
    <div className="tutorial-player">
      <video
        aria-label={lesson.title}
        ref={ref}
        controls
        playsInline
        preload="metadata"
        poster={file + '.jpg'}
        onLoadedMetadata={() => {
          if (pending.current !== null) {
            ref.current.currentTime = pending.current
            pending.current = null
          }
        }}
        onError={() => setFailed(true)}
        src={file + '.mp4' + revision}
      >
        <track kind="captions" src={file + '.vtt' + revision} srcLang="en" label="English" />
      </video>
      {failed && (
        <p role="alert">
          The video could not play here. <a href={file + '.mp4' + revision}>Open the recording</a>{' '}
          or read the transcript below.
        </p>
      )}
      <details className="tutorial-transcript">
        <summary>Transcript and timestamps</summary>
        <ol>
          {lesson.chapters.map((chapter) => (
            <li key={chapter.start}>
              <button
                type="button"
                className="link"
                aria-label={'Play from ' + clock(chapter.start)}
                onClick={() => jump(chapter.start)}
              >
                {clock(chapter.start)}
              </button>
              <span>{chapter.text}</span>
            </li>
          ))}
        </ol>
      </details>
    </div>
  )
}
export function AccountTutorial() {
  const [open, setOpen] = useState(false)
  return (
    <details className="login-tutorial" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Watch the account activation tutorial</summary>
      {open && <Player lesson={catalogue.find((l) => l.id === 'account')} />}
    </details>
  )
}
export function Tutorials({ actor, groups, lessonId, nav }) {
  const [query, setQuery] = useState('')
  const lessons = visibleTutorials(actor, groups)
  const selected = lessons.find((l) => l.id === lessonId) || lessons[0]
  const available = lessons.filter((l) =>
    (l.title + ' ' + l.group + ' ' + l.chapters.map((c) => c.text).join(' '))
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  const next = lessons[lessons.indexOf(selected) + 1]
  const open = (id) => nav('help/' + id)
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Help &amp; tutorials</h1>
          <p>Watch a workflow in the sample workspace, or jump to a step in its transcript.</p>
        </div>
      </div>
      {selected && (
        <label className="tutorial-jump">
          Choose a tutorial
          <select value={selected.id} onChange={(e) => open(e.target.value)}>
            {[...new Set(lessons.map((l) => l.group))].map((group) => (
              <optgroup key={group} label={group}>
                {lessons
                  .filter((l) => l.group === group)
                  .map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
      )}
      {lessonId && selected?.id !== lessonId && (
        <p role="status">
          That tutorial is unavailable for this role. Your available lessons are listed below.
        </p>
      )}
      {selected && (
        <div className="tutorial-layout">
          <section className="card tutorial-screen" aria-label="Selected tutorial">
            <small>
              {selected.group} · {clock(selected.duration)}
            </small>
            <h2>{selected.title}</h2>
            <Player key={selected.id} lesson={selected} />
            {next && (
              <button type="button" className="secondary" onClick={() => open(next.id)}>
                Next · {next.title}
                <ArrowRight size={16} />
              </button>
            )}
          </section>
          <section className="card tutorial-library" aria-label="Tutorial library">
            <label className="search">
              <Search size={17} />
              <input
                type="search"
                aria-label="Search tutorials"
                placeholder="Search tutorials"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {available.length === 0 && <p>No tutorials match this search.</p>}
            {[...new Set(available.map((l) => l.group))].map((group) => (
              <section key={group}>
                <h3>{group}</h3>
                {available
                  .filter((l) => l.group === group)
                  .map((l) => (
                    <button
                      type="button"
                      key={l.id}
                      onClick={() => open(l.id)}
                      aria-current={l.id === selected.id ? 'true' : undefined}
                    >
                      <CirclePlay size={17} />
                      <span>{l.title}</span>
                      <small>{clock(l.duration)}</small>
                    </button>
                  ))}
              </section>
            ))}
          </section>
        </div>
      )}
    </>
  )
}
