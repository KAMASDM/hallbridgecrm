import DocumentPreview from './DocumentPreview'
import React, { useEffect, useRef, useState } from 'react'
import { CloudUpload, FileText, Check, Trash2, FolderOpen } from 'lucide-react'
import { useCRM } from './ui'
import { upload, run } from './service'
import { documentFields } from '../functions/lib/documents'
import { actions } from '../functions/lib/catalog'
import { identifyDocument } from './documentRecognition'

export default function DocumentIntake({ record: r, submit }) {
  const { allowed, refresh, data } = useCRM()
  const [rows, setRows] = useState([]),
    [preview, setPreview] = useState(null),
    [drag, setDrag] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('')
  const picker = useRef(null),
    active = useRef(true),
    saving = useRef(false),
    chain = useRef(Promise.resolve()),
    seen = useRef(new Set())
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const options = documentFields(actions.upload.fields, r)[0].options
  const done = r.required.filter((k) =>
    (r.studentIntake
      ? ['Uploaded', 'Accepted']
      : ['Uploaded', 'Accepted', 'Not applicable']
    ).includes(r.docs[k]?.status),
  ).length
  const patch = (id, values) =>
    setRows((old) => old.map((row) => (row.id === id ? { ...row, ...values } : row)))
  function choose(files) {
    if (saving.current) return
    const added = []
    let skipped = 0
    for (const file of files) {
      const key = JSON.stringify([file.name, file.size, file.lastModified])
      if (seen.current.has(key)) {
        skipped++
        continue
      }
      seen.current.add(key)
      const invalid = !file.size || file.size > 8388608
      added.push({
        id: crypto.randomUUID(),
        key,
        file,
        type: '',
        state: invalid ? 'Invalid' : 'Reading',
        error: invalid ? 'Choose a non-empty file up to 8 MB.' : '',
      })
    }
    setRows((old) => [...old, ...added])
    setNotice(skipped ? 'Duplicate selections were skipped.' : '')
    for (const row of added.filter((x) => x.state === 'Reading')) {
      chain.current = chain.current.then(async () => {
        if (!active.current || !seen.current.has(row.key)) return
        let type = ''
        try {
          type = await identifyDocument(row.file)
        } catch {
          /* Unreadable files can still be classified by staff. */
        }
        if (active.current)
          setRows((old) =>
            old.map((x) =>
              x.id === row.id && x.state === 'Reading'
                ? { ...x, type, state: type ? 'Suggested' : 'Choose category' }
                : x,
            ),
          )
      })
    }
  }
  const ready = rows.filter((x) => x.type && ['Suggested', 'Ready', 'Retry'].includes(x.state))
  async function save() {
    if (saving.current || !ready.length) return
    saving.current = true
    setBusy(true)
    setNotice('')
    let saved = 0,
      failed = 0
    for (const row of ready) {
      if (!active.current) break
      patch(row.id, { state: 'Uploading', error: '' })
      try {
        const file = row.stored || (await upload(row.file))
        patch(row.id, { stored: file })
        const result = await run({
          type: 'cases',
          id: r.id,
          op: 'upload',
          data: { document: row.type, file },
        })
        patch(row.id, { state: result === r.id ? 'Filed' : 'Awaiting approval' })
        saved++
      } catch (e) {
        patch(row.id, { state: 'Retry', error: e.message })
        failed++
      }
    }
    await refresh()
    if (active.current) {
      setBusy(false)
      setNotice(
        [saved ? saved + ' processed' : '', failed ? failed + ' to retry' : '']
          .filter(Boolean)
          .join(' · '),
      )
    }
    saving.current = false
  }
  const approval = data.controls.some(
    (c) => c.operation === 'upload' && c.secondReview === 'Required',
  )
  return (
    <section className="intake-desk" aria-label="Application document intake">
      {preview && <DocumentPreview file={preview} close={() => setPreview(null)} />}
      <header>
        <div>
          <span className="desk-context">
            <FolderOpen size={16} />
            {r.course} {r.intake && ' · ' + r.intake}
          </span>
          <h2>Application documents</h2>
        </div>
        <div className="desk-count">
          <b>
            {done} / {r.required.length}
          </b>
          <small>admission items supplied</small>
        </div>
      </header>
      <progress
        max={r.required.length || 1}
        value={done}
        aria-label="Admission documents supplied"
      />
      {allowed('upload') && !r.disposed && (
        <>
          <div
            className={'desk-drop' + (drag ? ' dragging' : '')}
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              choose(e.dataTransfer.files)
            }}
          >
            <CloudUpload size={30} />
            <div>
              <h3>Drop student documents here</h3>
              <p>
                Select several files at once. Review suggested categories or choose one for each
                file. Up to 8 MB each.
              </p>
            </div>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => picker.current.click()}
            >
              Choose files
            </button>
            <input
              hidden
              ref={picker}
              aria-label="Select multiple documents"
              type="file"
              multiple
              onChange={(e) => {
                choose(e.target.files)
                e.target.value = ''
              }}
            />
          </div>
          {rows.length > 0 && (
            <div className="desk-batch">
              <h3>Review files</h3>
              {rows.map((row) => {
                const finished = ['Filed', 'Awaiting approval'].includes(row.state)
                return (
                  <div className="desk-file" key={row.id}>
                    {finished ? <Check size={19} /> : <FileText size={19} />}
                    <div>
                      <strong>{row.file.name}</strong>
                      {row.state !== 'Invalid' && (
                        <button
                          type="button"
                          className="action-chip"
                          aria-label={'Preview ' + row.file.name}
                          onClick={() => setPreview(row.file)}
                        >
                          Preview
                        </button>
                      )}
                      <small>
                        {row.error || row.state}
                        {!finished && row.type && r.docs[row.type]?.versions?.length
                          ? ' · Adds a new version'
                          : ''}
                      </small>
                    </div>
                    {row.state !== 'Invalid' && (
                      <select
                        aria-label={'Category for ' + row.file.name}
                        value={row.type}
                        disabled={busy || finished}
                        onChange={(e) =>
                          patch(row.id, { type: e.target.value, state: 'Ready', error: '' })
                        }
                      >
                        <option value="">Choose category…</option>
                        {options.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    )}
                    {!finished && (
                      <button
                        className="icon"
                        aria-label={'Remove ' + row.file.name}
                        disabled={busy}
                        onClick={() => {
                          seen.current.delete(row.key)
                          setRows((old) => old.filter((x) => x.id !== row.id))
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                )
              })}
              <button className="primary" disabled={!ready.length || busy} onClick={save}>
                {busy
                  ? 'Filing documents…'
                  : (approval ? 'Request review for ' : 'File ') +
                    ready.length +
                    ' document' +
                    (ready.length === 1 ? '' : 's')}
              </button>
            </div>
          )}
          <p role="status" className="desk-status">
            {notice}
          </p>
        </>
      )}
      {['Draft', 'Application Received'].includes(r.stage) &&
        done === r.required.length &&
        submit && (
          <div className="desk-submit">
            <span>
              <Check size={17} /> Admission checklist complete
            </span>
            <button className="primary" onClick={submit}>
              Submit application
            </button>
          </div>
        )}
    </section>
  )
}
