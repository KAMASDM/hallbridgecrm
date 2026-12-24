import React, { useEffect, useRef, useState } from 'react'
import { Modal } from './ui'
import { readDocxText } from './readDocumentText'

function PdfPreview({ file }) {
  const canvas = useRef(null)
  const [doc, setDoc] = useState(null),
    [page, setPage] = useState(1),
    [error, setError] = useState('')
  useEffect(() => {
    let active = true,
      loading
    async function load() {
      const [pdf, worker, data] = await Promise.all([
        import('pdfjs-dist/build/pdf.mjs'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
        file.arrayBuffer(),
      ])
      if (!active) return
      pdf.GlobalWorkerOptions.workerSrc = worker.default
      loading = pdf.getDocument({ data, isEvalSupported: false, useSystemFonts: true })
      const result = await loading.promise
      if (active) setDoc(result)
    }
    load().catch(
      () =>
        active &&
        setError('This PDF could not be opened. It may be password-protected or damaged.'),
    )
    return () => {
      active = false
      loading?.destroy()
    }
  }, [file])
  useEffect(() => {
    if (!doc) return
    let active = true,
      task
    async function draw() {
      const p = await doc.getPage(page)
      if (!active) return
      const size = p.getViewport({ scale: 1 })
      const viewport = p.getViewport({
        scale: Math.min(2, 1600 / Math.max(size.width, size.height)),
      })
      canvas.current.width = Math.ceil(viewport.width)
      canvas.current.height = Math.ceil(viewport.height)
      task = p.render({ canvas: canvas.current, viewport })
      await task.promise
    }
    draw().catch(() => active && setError('This page could not be displayed.'))
    return () => {
      active = false
      task?.cancel()
    }
  }, [doc, page])
  if (error) return <p role="alert">{error}</p>
  if (!doc) return <p role="status">Loading PDF…</p>
  return (
    <>
      {doc.numPages > 1 && (
        <div className="preview-pages">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous page
          </button>
          <span>
            Page {page} of {doc.numPages}
          </span>
          <button disabled={page === doc.numPages} onClick={() => setPage(page + 1)}>
            Next page
          </button>
        </div>
      )}
      <canvas ref={canvas} aria-label={'PDF page ' + page} />
    </>
  )
}
export default function DocumentPreview({ file, close }) {
  const ext = file.name.split('.').pop().toLowerCase()
  const image =
    /^image\//.test(file.type) || ['jpeg', 'jpg', 'png', 'gif', 'webp', 'bmp', 'avif'].includes(ext)
  const pdf = ext === 'pdf' || file.type === 'application/pdf'
  const [url, setUrl] = useState(''),
    [text, setText] = useState(null),
    [error, setError] = useState('')
  useEffect(() => {
    let active = true
    if (image) {
      const url = URL.createObjectURL(file)
      setUrl(url)
      return () => URL.revokeObjectURL(url)
    }
    if (!pdf) {
      const contents =
        ext === 'docx'
          ? readDocxText(file)
          : file.type.startsWith('text/') || ['txt', 'csv', 'md'].includes(ext)
            ? file.slice(0, 64000).text()
            : null
      if (contents)
        contents
          .then((s) => active && setText(s))
          .catch(() => active && setError('This document could not be displayed.'))
      else setError('A preview is unavailable for this file type.')
    }
    return () => {
      active = false
    }
  }, [file, image, pdf, ext])
  return (
    <Modal title="Document preview" kicker={file.name} close={close} wide>
      <div className="pad document-preview">
        {error ? (
          <p role="status">{error}</p>
        ) : pdf ? (
          <PdfPreview file={file} />
        ) : image ? (
          url && (
            <img
              src={url}
              alt={file.name}
              onError={() => setError('This image format could not be displayed.')}
            />
          )
        ) : text === null ? (
          <p>Loading text…</p>
        ) : (
          <>
            <h3>
              {ext !== 'docx' && file.size > 64000 ? 'Text preview · first 64 KB' : 'Text preview'}
            </h3>
            <pre>{text || 'No readable text found.'}</pre>
          </>
        )}
      </div>
    </Modal>
  )
}
