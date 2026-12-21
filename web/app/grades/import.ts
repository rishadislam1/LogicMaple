import type { components } from '../api/schema'

export function readRows(text: string): components['schemas']['TranscriptLine'][] {
  const rows = text.trim().split(/\r?\n/).filter(row => row.trim())
  if (/^code[,\t]/i.test(rows[0])) rows.shift()
  if (!rows.length || rows.length > 150) throw Error('count')
  return rows.map(row => {
    const cells = row.split(/[,\t]/).map(s => s.trim())
    if (cells.length < 2 || cells.length > 5 || cells.some(c => c.length > 120 || c.includes('"'))) throw Error('format')
    const [code, subject, grade, credits, prerequisite] = cells
    const numeric = (s: string) => /^-?\d+(\.\d+)?$/.test(s) ? s : null
    return { code, subject, grade: numeric(grade), credits: numeric(credits), prerequisite: prerequisite || null }
  })
}

export async function recognize(file: File) {
  if (!['image/jpeg','image/png'].includes(file.type) || file.size > 5000000) throw Error('image')
  const bitmap = await createImageBitmap(file)
  const pixels = bitmap.width * bitmap.height
  bitmap.close()
  if (pixels > 12000000) throw Error('dimensions')
  const { createWorker } = await import('tesseract.js')
  const base = location.origin + '/grade-ocr'
  const worker = await createWorker('eng', 1, { workerPath: base + '/worker.min.js', corePath: base,
    langPath: base, workerBlobURL: false, cacheMethod: 'none' })
  try { return (await worker.recognize(file)).data.text }
  finally { await worker.terminate() }
}
