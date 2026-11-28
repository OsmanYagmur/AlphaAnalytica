/**
 * Dosya okuyucular (R28). Dosyalar yalnızca tarayıcıda okunur; hiçbir sunucuya
 * gönderilmez. PDF ve Excel kütüphaneleri yalnızca bu ekran açıldığında yüklenir.
 */

import type { Cell, TextLine } from './mizan'

export type FileKind = 'pdf' | 'xlsx' | 'csv' | 'unsupported'

export function fileKind(file: { name: string; type?: string }): FileKind {
  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return 'pdf'
  if (name.endsWith('.xlsx') || name.endsWith('.xlsm')) return 'xlsx'
  if (name.endsWith('.csv') || name.endsWith('.txt') || name.endsWith('.tsv')) return 'csv'
  return 'unsupported'
}

/** Aynı satıra düşen metin parçalarını birleştirmek için dikey tolerans (pt). */
const LINE_TOLERANCE = 2.5

interface PdfTextItem {
  str: string
  transform: number[]
  width: number
}

/** pdf.js metin parçalarını sayfa ve satır sırasına dizer. */
export function groupTextItems(pages: { items: PdfTextItem[] }[]): TextLine[] {
  const out: TextLine[] = []
  pages.forEach(({ items }, pageIndex) => {
    const lines: TextLine[] = []
    for (const it of items) {
      if (!it.str || !it.str.trim()) continue
      const x0 = it.transform[4]
      const y = it.transform[5]
      const item = { x0, x1: x0 + it.width, str: it.str }
      const line = lines.find((l) => Math.abs(l.y - y) <= LINE_TOLERANCE)
      if (line) line.items.push(item)
      else lines.push({ page: pageIndex + 1, y, items: [item] })
    }
    // PDF koordinatlarında y aşağıdan yukarı artar: üstten alta sırala
    lines.sort((a, b) => b.y - a.y)
    for (const l of lines) l.items.sort((a, b) => a.x0 - b.x0)
    out.push(...lines)
  })
  return out
}

/** PDF'in metnini konumlu satırlar olarak okur. Taranmış (görüntü) PDF'lerde boş döner. */
export async function readPdfLines(data: ArrayBuffer): Promise<TextLine[]> {
  const pdfjs = await import('pdfjs-dist')
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const task = pdfjs.getDocument({ data: new Uint8Array(data) })
  const doc = await task.promise
  const pages: { items: PdfTextItem[] }[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    pages.push({ items: content.items.filter((i): i is PdfTextItem & typeof i => 'str' in i) as PdfTextItem[] })
  }
  await task.destroy()
  return groupTextItems(pages)
}

/** Excel dosyasının satırları: mizan sayfası, en çok hesap koduna benzeyen hücre içeren sayfadır. */
export async function readXlsxRows(data: ArrayBuffer): Promise<Cell[][]> {
  const { default: readExcelFile } = await import('read-excel-file/universal')
  const sheets = await readExcelFile(data)
  let best: Cell[][] = []
  let bestScore = -1
  for (const s of sheets) {
    const rows = s.data as Cell[][]
    const score = rows.filter((r) => r.some((c) => typeof c === 'string' && /^\d{3}(?:[.-]\d+)*\b/.test(c.trim()))).length +
      rows.filter((r) => r.some((c) => typeof c === 'number' && c >= 100 && c <= 799 && Number.isInteger(c))).length
    if (score > bestScore) {
      best = rows
      bestScore = score
    }
  }
  return best
}

/** Metni çözer: UTF-8 geçersizse Türkçe Windows kod sayfası (1254). */
export function decodeText(data: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data).replace(/^﻿/, '')
  } catch {
    return new TextDecoder('windows-1254').decode(data)
  }
}

/** CSV ayrıştırıcı: ayraç (; , sekme |) kendiliğinden bulunur, tırnaklı alanlar desteklenir. */
export function parseCsv(text: string): Cell[][] {
  const sample = text.split(/\r?\n/).slice(0, 20).join('\n')
  const candidates = [';', '\t', ',', '|']
  const delimiter = candidates.reduce((best, d) => (sample.split(d).length > sample.split(best).length ? d : best), ';')
  const rows: Cell[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === delimiter) {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}
