import { studentFields } from '../functions/lib/student.js'
import React, { useState } from 'react'
import { Fields, FormStatus, jumpTo, useCRM, useFeedback } from './ui'
import { run, upload } from './service'
import { actions } from '../functions/lib/catalog'
import { forms } from '../functions/lib/forms'
import { documentFields } from '../functions/lib/documents'
import { caseFiles } from '../functions/lib/chat'

const labels = {
  editDraft: 'Edit application details',
  upload: 'Upload application document',
  submit: 'Submit application',
}
function options(app, actor) {
  return Object.keys(labels).filter((op) =>
    op === 'upload'
      ? actor.grants.includes('upload')
      : ['Draft', 'Application Received'].includes(app.stage) && actor.grants.includes('intake'),
  )
}
export function InlineCaseForm({ op, app, actor, done, onCancel }) {
  const { refresh } = useCRM()
  const [values, setValues] = useState(op === 'editDraft' ? { ...app } : {}),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const [version] = useState(app.updated)
  const fields =
    op === 'editDraft'
      ? app.studentIntake
        ? studentFields
        : forms.cases.filter((f) => f.key !== 'studentId')
      : documentFields(actions[op].fields, app)
  const fb = useFeedback(fields, values)
  if (!options(app, actor).includes(op))
    return <small>This form is unavailable at the current stage or for your role.</small>
  return (
    <form
      className="chatinline"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        if (fb.attention.length) {
          fb.reveal(fb.attention)
          return jumpTo(fb.attention[0].key, e.currentTarget)
        }
        wait(true)
        fail('')
        try {
          const data = {}
          for (const field of fields) {
            const value = values[field.key]
            if (value !== undefined)
              data[field.key] = value instanceof File ? await upload(value) : value
          }
          await run({
            type: 'chat',
            op: 'caseAction',
            data: { org: app.org, caseId: app.id, action: op, values: data, version },
          })
          done()
          await refresh()
        } catch (err) {
          fail(err.message)
        } finally {
          wait(false)
        }
      }}
    >
      <h3>{labels[op]}</h3>
      <Fields fields={fields} values={values} set={setValues} feedback={fb} />
      {op === 'submit' && <p>Submit {app.id} to the assessment team with its current documents.</p>}
      {op === 'upload' && (
        <small>Already in the checklist? Use Share existing document to reuse that version.</small>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <FormStatus fb={fb} />
      <div>
        <button disabled={busy} className="primary">
          {busy ? 'Saving…' : 'Confirm ' + labels[op].toLowerCase()}
        </button>{' '}
        <button type="button" disabled={busy} className="secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
export function FormCard({ message, app, actor, admin, changed }) {
  const [open, toggle] = useState(false)
  return (
    <div>
      <b>Application form · {labels[message.form]}</b>
      {!admin &&
        options(app, actor).includes(message.form) &&
        (open ? (
          <InlineCaseForm
            op={message.form}
            app={app}
            actor={actor}
            done={() => {
              toggle(false)
              changed()
            }}
            onCancel={() => toggle(false)}
          />
        ) : (
          <button className="link" onClick={() => toggle(true)}>
            Fill in form
          </button>
        ))}
    </div>
  )
}
export function CaseTools({ app, actor, changed }) {
  const { refresh } = useCRM()
  const [mode, setMode] = useState(''),
    [choice, choose] = useState(''),
    [source, select] = useState(''),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const files = caseFiles(app),
    ops = options(app, actor)
  function reset() {
    setMode('')
    choose('')
    select('')
    fail('')
  }
  async function post(data) {
    wait(true)
    fail('')
    try {
      await run({ type: 'chat', op: 'send', data: { org: app.org, caseId: app.id, ...data } })
      reset()
      changed()
    } catch (e) {
      fail(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <section className="chattools">
      <div>
        {ops.length > 0 && (
          <button
            className="secondary"
            onClick={() => {
              reset()
              setMode('form')
            }}
          >
            Application forms
          </button>
        )}
        <button
          className="secondary"
          onClick={() => {
            reset()
            setMode('share')
            refresh()
          }}
        >
          Share existing document
        </button>
      </div>
      {mode === 'share' && (
        <div>
          <label>
            Document version
            <select value={source} onChange={(e) => select(e.target.value)}>
              <option value="">Select a document</option>
              {[...files].map(([path, entry]) => (
                <option key={path} value={path}>
                  {entry.label} · {entry.file.name}
                </option>
              ))}
            </select>
          </label>
          {!files.size && <p>No shareable documents yet.</p>}
          <button className="primary" disabled={!source || busy} onClick={() => post({ source })}>
            Share version
          </button>{' '}
          <button className="link" onClick={reset}>
            Cancel
          </button>
        </div>
      )}
      {mode === 'form' && (
        <div>
          <label>
            Application form
            <select value={choice} onChange={(e) => choose(e.target.value)}>
              <option value="">Choose a form</option>
              {ops.map((op) => (
                <option key={op} value={op}>
                  {labels[op]}
                </option>
              ))}
            </select>
          </label>
          {choice && (
            <>
              <button className="secondary" disabled={busy} onClick={() => post({ form: choice })}>
                Post form for a colleague
              </button>
              <InlineCaseForm
                key={choice}
                op={choice}
                app={app}
                actor={actor}
                done={() => {
                  reset()
                  changed()
                }}
                onCancel={reset}
              />
            </>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  )
}
export function FileMarks({ message, pinned, admin, change }) {
  const [edit, setEdit] = useState(false),
    [value, setValue] = useState(''),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  async function save(patch) {
    wait(true)
    fail('')
    try {
      await change(message.id, patch)
      setEdit(false)
    } catch (e) {
      fail(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="chatmarks">
      {(message.tags || []).map((t) => (
        <span key={t}>#{t}</span>
      ))}
      {!admin && (
        <>
          <button disabled={busy} className="link" onClick={() => save({ pin: !pinned })}>
            {pinned ? 'Unpin' : 'Pin document'}
          </button>
          <button
            className="link"
            onClick={() => {
              setValue((message.tags || []).join(', '))
              setEdit(!edit)
            }}
          >
            Edit tags
          </button>
        </>
      )}
      {edit && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save({
              tags: value
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean),
            })
          }}
        >
          <label>
            Tags, separated by commas
            <input value={value} onChange={(e) => setValue(e.target.value)} />
          </label>
          <button className="secondary" disabled={busy}>
            Save tags
          </button>
        </form>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  )
}
