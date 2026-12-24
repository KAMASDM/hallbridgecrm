async function recognizeImage(image) {
  const [
    { createWorker },
    { default: workerPath },
    { default: corePath },
    { default: languagePath },
  ] = await Promise.all([
    import('tesseract.js'),
    import('tesseract.js/dist/worker.min.js?url'),
    import('tesseract.js-core/tesseract-core-lstm.wasm.js?url'),
    import('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url'),
  ])
  const langPath = new URL('.', new URL(languagePath, location.href)).href
  const worker = await createWorker('eng', 1, { workerPath, corePath, langPath })
  try {
    return (await worker.recognize(image)).data.text
  } finally {
    await worker.terminate()
  }
}
export async function readDocxText(file) {
  const { unzipSync, strFromU8 } = await import('fflate')
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => f.name === 'word/document.xml' && f.originalSize < 4000000,
  })
  if (!files['word/document.xml']) return ''
  const doc = new DOMParser().parseFromString(
    strFromU8(files['word/document.xml']),
    'application/xml',
  )
  return Array.from(doc.getElementsByTagNameNS('*', 'p'), (p) =>
    Array.from(p.getElementsByTagNameNS('*', 't'), (n) => n.textContent).join(''),
  ).join('\n')
}
export async function readDocumentText(file) {
  const ext = file.name.split('.').at(-1).toLowerCase()
  if (ext === 'txt') return await file.slice(0, 32000).text()
  if (ext === 'docx') return (await readDocxText(file)).slice(0, 8000)
  if (ext === 'pdf' || file.type === 'application/pdf') {
    const [pdf, { default: workerSrc }] = await Promise.all([
      import('pdfjs-dist/build/pdf.mjs'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
    pdf.GlobalWorkerOptions.workerSrc = workerSrc
    const loading = pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
      useSystemFonts: true,
    })
    try {
      const doc = await loading.promise,
        page = await doc.getPage(1)
      const text = (await page.getTextContent()).items.map((i) => i.str || '').join(' ')
      if (text.trim().length > 16) return text.slice(0, 8000)
      const size = page.getViewport({ scale: 1 }),
        viewport = page.getViewport({
          scale: Math.min(2, 1500 / Math.max(size.width, size.height)),
        })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      await page.render({ canvas, viewport }).promise
      return await recognizeImage(canvas)
    } finally {
      await loading.destroy()
    }
  }
  if (['jpg', 'jpeg', 'png', 'webp', 'bmp'].includes(ext)) {
    const bitmap = await createImageBitmap(file)
    try {
      const ratio = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height)),
        canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      return await recognizeImage(canvas)
    } finally {
      bitmap.close()
    }
  }
  return ''
}
