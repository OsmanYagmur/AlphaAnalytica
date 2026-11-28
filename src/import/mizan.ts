/**
 * Mizan okuyucu (R28). PDF metninden (konumlu satırlar) veya tablodan
 * (Excel/CSV satırları) hesap satırlarını çıkarır, alt hesapları ana hesaba
 * toplar ve motorun beklediği `TrialBalanceLine[]` biçimine çevirir.
 *
 * Kurallar
 * - Hesap kodu Tekdüzen Hesap Planı'na göre ilk 3 hanedir; 1–2 haneli grup
 *   satırları ve "toplam" satırları atlanır.
 * - Ana hesap satırı (3 hane) varsa o kullanılır, alt hesaplar yalnızca sayılır.
 *   Ana hesap satırı yoksa en üst alt hesap düzeyindeki satırlar toplanır
 *   (aynı tutarı iki kez saymamak için).
 * - Bakiye sütunları okunabildiyse bakiye oradan; okunamadıysa
 *   Borç − Alacak toplamından hesaplanır.
 */

import type { TrialBalanceLine } from '../engine/types'
import { standardAccountName } from './accountNames'
import { fold, looksLikeAmount, parseAmount, roundKurus } from './text'

export interface TextItem {
  x0: number
  x1: number
  str: string
}

/** PDF sayfasında aynı satıra düşen metin parçaları (soldan sağa). */
export interface TextLine {
  page: number
  y: number
  items: TextItem[]
}

export type Cell = string | number | boolean | Date | null | undefined

/** Dosyadan okunan tek hesap satırı (alt hesaplar dahil). */
export interface MizanRow {
  code: string
  name: string
  debitTotal?: number
  creditTotal?: number
  debitBalance?: number
  creditBalance?: number
}

export interface MizanMeta {
  firmName?: string
  vkn?: string
  fiscalYear?: number
  /** Dönem başı, 'YYYY-MM'. */
  periodStart?: string
  /** Dönem sonu, 'YYYY-MM'. */
  periodEnd?: string
  /** Dönemin ay sayısı (yıllık mizanda 12, ara dönemde 3, 6, 9). */
  periodMonths?: number
  /** Dönem metni, ör. "01.01.2026 – 30.09.2026". */
  periodLabel?: string
  closing?: 'pre' | 'post'
}

/**
 * Gelir tablosu hesaplarının durumu:
 * - open: 600–612 bakiyeli (kapanış öncesi; ara dönem mizanları dahil)
 * - closed: gelir tablosu hesapları 690'a kapatılmış; bakiye sıfır, hareket toplamları var
 * - absent: gelir tablosu hesapları mizanda yok (kapatılıp listeden çıkarılmış)
 */
export type IncomeState = 'open' | 'closed' | 'absent'

export interface ParsedMizan {
  source: 'pdf' | 'xlsx' | 'csv'
  /** Ana hesaplara toplanmış satırlar (motor girdisi). */
  lines: TrialBalanceLine[]
  /** Dosyada tanınan hesap satırı sayısı (alt hesaplar dahil). */
  rowCount: number
  subAccountCount: number
  /** Borç ve alacak bakiyeleri toplamı. */
  totals: { debit: number; credit: number }
  /** |borç − alacak| / büyük olan. */
  imbalanceRatio: number
  /** Dosyadaki "Genel Toplam" satırının bakiye toplamları (bulunursa). */
  reportedTotals?: { debit: number; credit: number }
  income: IncomeState
  meta: MizanMeta
  /** Değerlendirmeyi engelleyen sorunlar. */
  errors: string[]
  warnings: string[]
}

// ---------------------------------------------------------------------------
// Hesap kodu
// ---------------------------------------------------------------------------

const SEPARATED_CODE = /^(\d{3})((?:[.\-_/][A-Za-z0-9]{1,8})*)$/
const COMPACT_CODE = /^(\d{3})(\d{1,9})$/

/** Hesap kodunu çözer: ana hesap (3 hane) ve alt hesap derinliği. Kod değilse null. */
export function parseAccountCode(raw: string): { main: string; depth: number; code: string } | null {
  const t = raw.trim().replace(/\s+/g, '')
  const sep = SEPARATED_CODE.exec(t)
  if (sep) {
    const subs = sep[2] ? sep[2].split(/[.\-_/]/).filter(Boolean).length : 0
    return { main: sep[1], depth: subs + 1, code: t }
  }
  const compact = COMPACT_CODE.exec(t)
  if (compact) return { main: compact[1], depth: 2, code: t }
  return null
}

// ---------------------------------------------------------------------------
// Sütunlar
// ---------------------------------------------------------------------------

type AmountKind = 'debitTotal' | 'creditTotal' | 'debitBalance' | 'creditBalance'

interface Column {
  kind: AmountKind
  /** Başlığın sağ kenarı (sağa yaslı tutarlar için). */
  x1: number
  /** Başlığın ortası (ortalanmış başlıklar için). */
  xc: number
}

function sideOf(word: string): 'debit' | 'credit' | null {
  if (word.startsWith('borc')) return 'debit'
  if (word.startsWith('alacak')) return 'credit'
  return null
}

/** Başlıkta ikinci kez geçen Borç/Alacak çifti bakiye sütunudur ("Toplam" ve "Bakiye" grupları). */
function promoteSecondPair<T extends { kind: AmountKind }>(cols: T[]): T[] {
  if (cols.some((c) => c.kind === 'debitBalance' || c.kind === 'creditBalance')) return cols
  const seen: Record<string, number> = {}
  return cols.map((c) => {
    seen[c.kind] = (seen[c.kind] ?? 0) + 1
    if (seen[c.kind] === 2) return { ...c, kind: c.kind === 'debitTotal' ? 'debitBalance' : 'creditBalance' }
    return c
  })
}

// ---------------------------------------------------------------------------
// PDF (konumlu metin)
// ---------------------------------------------------------------------------

const GLUED_AMOUNT = /^(.*?\p{L}.*?)(\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,3},\d{2})$/u

/** Metin parçalarını kelimelere böler; kelime konumu parça genişliğiyle orantılı tahmin edilir. */
export function splitWords(items: readonly TextItem[]): TextItem[] {
  const out: TextItem[] = []
  for (const it of items) {
    const s = it.str
    if (!s.trim()) continue
    const len = s.length
    const width = it.x1 - it.x0
    const re = /\S+/g
    let m: RegExpExecArray | null
    const push = (start: number, text: string) =>
      out.push({ x0: it.x0 + (start / len) * width, x1: it.x0 + ((start + text.length) / len) * width, str: text })
    while ((m = re.exec(s))) {
      // Uzun hesap adı tutar sütununa taşıp tutara yapışabilir: "GİD.YAN.HES.1.234.567,89"
      const glued = GLUED_AMOUNT.exec(m[0])
      if (glued) {
        push(m.index, glued[1])
        push(m.index + glued[1].length, glued[2])
      } else push(m.index, m[0])
    }
  }
  return out.sort((a, b) => a.x0 - b.x0)
}

function lineText(words: readonly TextItem[]): string {
  return words.map((w) => w.str).join(' ')
}

/** Satır başlık satırıysa tutar sütunlarını döner. */
function pdfHeaderColumns(words: readonly TextItem[]): Column[] | null {
  const folded = words.map((w) => fold(w.str))
  if (!folded.some((w) => w.startsWith('borc')) || !folded.some((w) => w.startsWith('alacak'))) return null
  const cols: Column[] = []
  for (let i = 0; i < words.length; i++) {
    const side = sideOf(folded[i])
    if (!side) continue
    const next = folded[i + 1] ?? ''
    const prev = folded[i - 1] ?? ''
    // "Borç Bakiye" (bakiye sonra) veya "Bak. Borç" / "Bakiye Borç" (kısaltma önce)
    if (next.startsWith('bakiye')) {
      cols.push({ kind: side === 'debit' ? 'debitBalance' : 'creditBalance', x1: words[i + 1].x1, xc: (words[i].x0 + words[i + 1].x1) / 2 })
      i++
    } else if (prev.startsWith('bak')) {
      cols.push({ kind: side === 'debit' ? 'debitBalance' : 'creditBalance', x1: words[i].x1, xc: (words[i - 1].x0 + words[i].x1) / 2 })
    } else {
      cols.push({ kind: side === 'debit' ? 'debitTotal' : 'creditTotal', x1: words[i].x1, xc: (words[i].x0 + words[i].x1) / 2 })
    }
  }
  return cols.length >= 2 ? promoteSecondPair(cols) : null
}

/** Sütunlar arası en küçük açıklığın yarısı: bir tutarın bir sütuna ait sayılacağı tolerans. */
function columnTolerance(cols: readonly Column[]): number {
  const xs = cols.map((c) => c.x1).sort((a, b) => a - b)
  let gap = Infinity
  for (let i = 1; i < xs.length; i++) gap = Math.min(gap, xs[i] - xs[i - 1])
  return Number.isFinite(gap) ? Math.max(8, gap / 2) : 40
}

function assignByOrder(values: number[], row: MizanRow): void {
  if (values.length >= 4) {
    const [dT, cT, dB, cB] = values.slice(-4)
    Object.assign(row, { debitTotal: dT, creditTotal: cT, debitBalance: dB, creditBalance: cB })
  } else if (values.length >= 2) {
    const [dT, cT] = values
    Object.assign(row, { debitTotal: dT, creditTotal: cT })
  }
}

/** PDF metninden mizan satırlarını okur. */
export function rowsFromPdfLines(lines: readonly TextLine[]): { rows: MizanRow[]; header: boolean; reportedTotals?: { debit: number; credit: number } } {
  const rows: MizanRow[] = []
  let reportedTotals: { debit: number; credit: number } | undefined
  let cols: Column[] | null = null
  let page = -1
  let headerSeen = false
  for (const line of lines) {
    if (line.page !== page) {
      page = line.page
      cols = null
    }
    const words = splitWords(line.items)
    if (words.length === 0) continue
    const header = pdfHeaderColumns(words)
    if (header) {
      cols = header
      headerSeen = true
      continue
    }
    const code = parseAccountCode(words[0].str)
    if (!code) {
      reportedTotals = grandTotalOf(words.map((w) => w.str)) ?? reportedTotals
      continue
    }
    const rest = words.slice(1)
    const row: MizanRow = { code: code.code, name: '' }
    const nameWords: string[] = []
    if (cols) {
      const tol = columnTolerance(cols)
      const taken = new Set<AmountKind>()
      for (const w of rest) {
        const amount = looksLikeAmount(w.str) ? parseAmount(w.str) : null
        if (amount !== null) {
          let best: Column | null = null
          let bestDist = Infinity
          const center = (w.x0 + w.x1) / 2
          for (const c of cols) {
            // Tutar sütun başlığına ya sağdan hizalı ya da ortalıdır: ikisinden yakın olanı
            const d = Math.min(Math.abs(c.x1 - w.x1), Math.abs(c.xc - center))
            if (d < bestDist) {
              best = c
              bestDist = d
            }
          }
          if (best && bestDist <= tol && !taken.has(best.kind)) {
            row[best.kind] = amount
            taken.add(best.kind)
            continue
          }
        }
        nameWords.push(w.str)
      }
    } else {
      const values: number[] = []
      // Başlık yoksa: sondaki tutarlar sırayla Borç, Alacak, (Borç Bakiye, Alacak Bakiye)
      let i = rest.length - 1
      while (i >= 0 && looksLikeAmount(rest[i].str) && /[.,]\d{2}$/.test(rest[i].str)) {
        values.unshift(parseAmount(rest[i].str)!)
        i--
      }
      for (let j = 0; j <= i; j++) nameWords.push(rest[j].str)
      assignByOrder(values, row)
    }
    row.name = nameWords.join(' ').trim()
    if (/toplam/.test(fold(row.name))) continue
    rows.push(row)
  }
  return { rows, header: headerSeen, reportedTotals }
}

/** "Genel Toplam" satırındaki son iki tutar: borç ve alacak bakiyeleri toplamı. */
function grandTotalOf(texts: readonly string[]): { debit: number; credit: number } | undefined {
  if (!/genel toplam/.test(fold(texts.join(' ')))) return undefined
  const amounts = texts.filter((t) => looksLikeAmount(t) && /,\d{2}$/.test(t)).map((t) => parseAmount(t)!)
  if (amounts.length < 2) return undefined
  return { debit: amounts[amounts.length - 2], credit: amounts[amounts.length - 1] }
}

// ---------------------------------------------------------------------------
// Tablo (Excel / CSV)
// ---------------------------------------------------------------------------

function cellText(c: Cell): string {
  if (c === null || c === undefined) return ''
  if (c instanceof Date) return c.toISOString().slice(0, 10)
  return String(c).trim()
}

interface TableLayout {
  headerRow: number
  codeCol: number
  nameCol: number | null
  amountCols: { col: number; kind: AmountKind }[]
  signedBalanceCol: number | null
  indicatorCol: number | null
}

function detectTableLayout(rows: readonly Cell[][]): TableLayout | null {
  const limit = Math.min(rows.length, 40)
  for (let r = 0; r < limit; r++) {
    const folded = rows[r].map((c) => fold(cellText(c)))
    const codeCol = folded.findIndex((t) => /kod|hesap no|hesap numarasi/.test(t))
    const hasDebit = folded.some((t) => /borc/.test(t))
    const hasCredit = folded.some((t) => /alacak/.test(t))
    const signedBalanceCol = folded.findIndex((t) => /^bakiye(si)?$/.test(t))
    if (codeCol < 0 || (!(hasDebit && hasCredit) && signedBalanceCol < 0)) continue
    const nameCol = folded.findIndex((t, i) => i !== codeCol && /hesap ad|hesap ismi|aciklama|^adi?$|hesap tanimi/.test(t))
    let amountCols: { col: number; kind: AmountKind }[] = []
    folded.forEach((t, col) => {
      const side = /borc/.test(t) ? 'debit' : /alacak/.test(t) ? 'credit' : null
      if (!side) return
      const balance = /bakiye/.test(t)
      amountCols.push({ col, kind: side === 'debit' ? (balance ? 'debitBalance' : 'debitTotal') : balance ? 'creditBalance' : 'creditTotal' })
    })
    // Üst satırda "Bakiye" grup başlığı varsa (birleştirilmiş hücre) ikinci çift bakiyedir
    amountCols = promoteSecondPair(amountCols)
    const indicatorCol = folded.findIndex((t) => /^(b\/a|ba|b-a|durum|bakiye turu|b\/a durumu)$/.test(t))
    return {
      headerRow: r,
      codeCol,
      nameCol: nameCol >= 0 ? nameCol : null,
      amountCols,
      signedBalanceCol: signedBalanceCol >= 0 && !amountCols.some((a) => a.col === signedBalanceCol) ? signedBalanceCol : null,
      indicatorCol: indicatorCol >= 0 ? indicatorCol : null,
    }
  }
  return null
}

/** Başlık bulunamazsa: hesap kodu sütunu, kodlu satırların çoğunun bulunduğu sütundur; tutarlar sağdaki sayısal sütunlar. */
function fallbackTableRows(rows: readonly Cell[][]): MizanRow[] {
  const out: MizanRow[] = []
  for (const r of rows) {
    const texts = r.map(cellText)
    const ci = texts.findIndex((t) => parseAccountCode(t.split(/\s+/)[0] ?? '') !== null)
    if (ci < 0) continue
    const [first, ...nameParts] = texts[ci].split(/\s+/)
    const code = parseAccountCode(first)!
    const values: number[] = []
    let name = nameParts.join(' ')
    for (let i = ci + 1; i < r.length; i++) {
      const v = typeof r[i] === 'number' ? (r[i] as number) : looksLikeAmount(texts[i]) ? parseAmount(texts[i]) : null
      if (v !== null) values.push(v)
      else if (!name && texts[i]) name = texts[i]
    }
    const row: MizanRow = { code: code.code, name }
    assignByOrder(values, row)
    if (!/toplam/.test(fold(name))) out.push(row)
  }
  return out
}

/** Excel/CSV satırlarından mizan satırlarını okur. */
export function rowsFromTable(rows: readonly Cell[][]): { rows: MizanRow[]; header: boolean; reportedTotals?: { debit: number; credit: number } } {
  const layout = detectTableLayout(rows)
  if (!layout) return { rows: fallbackTableRows(rows), header: false }
  const out: MizanRow[] = []
  let reportedTotals: { debit: number; credit: number } | undefined
  for (let r = layout.headerRow + 1; r < rows.length; r++) {
    const cells = rows[r]
    const codeText = cellText(cells[layout.codeCol])
    const [first, ...inlineName] = codeText.split(/\s+/)
    const code = parseAccountCode(first ?? '')
    if (!code) {
      const texts = cells.map((c) => (typeof c === 'number' ? c.toFixed(2).replace('.', ',') : cellText(c)))
      reportedTotals = grandTotalOf(texts) ?? reportedTotals
      continue
    }
    const name = (layout.nameCol !== null ? cellText(cells[layout.nameCol]) : '') || inlineName.join(' ')
    if (/toplam/.test(fold(name))) continue
    const row: MizanRow = { code: code.code, name }
    for (const { col, kind } of layout.amountCols) {
      const v = parseAmount(cells[col] as string | number | null)
      if (v !== null) row[kind] = v
    }
    if (layout.signedBalanceCol !== null) {
      const v = parseAmount(cells[layout.signedBalanceCol] as string | number | null)
      if (v !== null) {
        const ind = layout.indicatorCol !== null ? fold(cellText(cells[layout.indicatorCol])) : ''
        const creditSide = ind ? ind.startsWith('a') : v < 0
        row.debitBalance = creditSide ? 0 : Math.abs(v)
        row.creditBalance = creditSide ? Math.abs(v) : 0
      }
    }
    out.push(row)
  }
  return { rows: out, header: true, reportedTotals }
}

// ---------------------------------------------------------------------------
// Ana hesaplara toplama ve kontroller
// ---------------------------------------------------------------------------

function balanceOf(row: MizanRow): { debit: number; credit: number } {
  if (row.debitBalance !== undefined || row.creditBalance !== undefined) {
    const net = (row.debitBalance ?? 0) - (row.creditBalance ?? 0)
    return { debit: Math.max(0, net), credit: Math.max(0, -net) }
  }
  if (row.debitTotal !== undefined || row.creditTotal !== undefined) {
    const net = (row.debitTotal ?? 0) - (row.creditTotal ?? 0)
    return { debit: Math.max(0, net), credit: Math.max(0, -net) }
  }
  return { debit: 0, credit: 0 }
}

/** Alt hesapları ana hesaba toplar. */
export function consolidate(rows: readonly MizanRow[]): { lines: TrialBalanceLine[]; subAccountCount: number } {
  const groups = new Map<string, { row: MizanRow; depth: number }[]>()
  let subAccountCount = 0
  for (const row of rows) {
    const code = parseAccountCode(row.code)
    if (!code) continue
    if (code.depth > 1) subAccountCount++
    const list = groups.get(code.main) ?? []
    list.push({ row, depth: code.depth })
    groups.set(code.main, list)
  }
  const lines: TrialBalanceLine[] = []
  for (const [main, list] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const minDepth = Math.min(...list.map((l) => l.depth))
    const top = list.filter((l) => l.depth === minDepth).map((l) => l.row)
    let debit = 0
    let credit = 0
    let debitTotal = 0
    let creditTotal = 0
    let hasTotals = false
    for (const r of top) {
      const b = balanceOf(r)
      debit += b.debit
      credit += b.credit
      if (r.debitTotal !== undefined || r.creditTotal !== undefined) {
        hasTotals = true
        debitTotal += r.debitTotal ?? 0
        creditTotal += r.creditTotal ?? 0
      }
    }
    const net = roundKurus(debit - credit)
    const fileName = minDepth === 1 ? top[0].name : ''
    lines.push({
      code: main,
      name: fileName || standardAccountName(main) || `Hesap ${main}`,
      debit: Math.max(0, net),
      credit: Math.max(0, -net),
      ...(hasTotals ? { debitTotal: roundKurus(debitTotal), creditTotal: roundKurus(creditTotal) } : {}),
    })
  }
  return { lines, subAccountCount }
}

/** Başlık metninden firma adı, VKN, dönem ve kapanış durumu. */
export function extractMizanMeta(texts: readonly string[]): MizanMeta {
  const meta: MizanMeta = {}
  for (const raw of texts) {
    const t = fold(raw)
    if (!meta.vkn) {
      const m = /(?:vergi (?:kimlik )?(?:no|numarasi)|vkn|v\.k\.n\.?|tckn)\s*[:.]?\s*(\d{10,11})/.exec(t)
      if (m) meta.vkn = m[1]
    }
    if (!meta.periodEnd) {
      const m = /(\d{2})[./](\d{2})[./](\d{4})\s*[-–]\s*(\d{2})[./](\d{2})[./](\d{4})/.exec(raw)
      if (m) {
        meta.periodStart = `${m[3]}-${m[2]}`
        meta.periodEnd = `${m[6]}-${m[5]}`
        meta.fiscalYear = Number(m[6])
        const months = Number(m[6]) * 12 + Number(m[5]) - (Number(m[3]) * 12 + Number(m[2])) + 1
        if (months >= 1 && months <= 12) meta.periodMonths = months
        meta.periodLabel = `${m[1]}.${m[2]}.${m[3]} – ${m[4]}.${m[5]}.${m[6]}`
      }
    }
    if (!meta.closing) {
      if (/kapanis (?:fisi )?oncesi|gecici mizan/.test(t)) meta.closing = 'pre'
      else if (/kapanis (?:fisi )?sonrasi|kesin mizan/.test(t)) meta.closing = 'post'
    }
    if (!meta.firmName && /\b(ltd|sti|a\.s|anonim|limited|koop|ticaret|sanayi)\b/.test(t) && !/tarihleri arasi/.test(t)) {
      const cleaned = raw
        .replace(/\b(GENEL\s+)?(GEÇİCİ\s+)?M[İI]ZAN[İI]?\b/gi, '')
        .replace(/Sayfa\s*\d+\s*\/\s*\d+/gi, '')
        .replace(/\s+/g, ' ')
        .trim()
      if (cleaned.length >= 4 && cleaned.length <= 120) meta.firmName = cleaned
    }
  }
  return meta
}

function groupSum(lines: readonly TrialBalanceLine[], lo: number, hi: number, side: 'debit' | 'credit'): number {
  let total = 0
  for (const l of lines) {
    const code = Number(l.code)
    if (code >= lo && code <= hi) total += side === 'debit' ? l.debit - l.credit : l.credit - l.debit
  }
  return total
}

/** Satırları ana hesaplara toplar ve tutarlılık kontrollerini yapar. */
export function finalizeMizan(
  rows: readonly MizanRow[],
  texts: readonly string[],
  source: ParsedMizan['source'],
  headerFound: boolean,
  reportedTotals?: { debit: number; credit: number },
): ParsedMizan {
  const errors: string[] = []
  const warnings: string[] = []
  const { lines, subAccountCount } = consolidate(rows)
  const meta = extractMizanMeta(texts)
  const totals = {
    debit: roundKurus(lines.reduce((a, l) => a + l.debit, 0)),
    credit: roundKurus(lines.reduce((a, l) => a + l.credit, 0)),
  }
  const big = Math.max(totals.debit, totals.credit)
  const imbalanceRatio = big > 0 ? Math.abs(totals.debit - totals.credit) / big : 0
  const income = incomeStateOf(lines)

  if (lines.length === 0) {
    errors.push('Dosyada hesap kodlu mizan satırı bulunamadı. Hesap kodu, hesap adı, borç ve alacak sütunları olan bir mizan yükleyin.')
  } else {
    if (!headerFound) warnings.push('Sütun başlıkları (Borç, Alacak, Bakiye) bulunamadı; tutarlar satırdaki sırasına göre okundu. Önizlemeyi kontrol edin.')
    if (imbalanceRatio > 0.005) {
      warnings.push(`Mizan denk değil: borç bakiyeleri ile alacak bakiyeleri arasında %${(imbalanceRatio * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} fark var. Eksik sayfa veya okunamayan satır olabilir.`)
    }
    if (reportedTotals) {
      const gap = Math.max(Math.abs(reportedTotals.debit - totals.debit), Math.abs(reportedTotals.credit - totals.credit))
      if (gap > 1) warnings.push('Okunan bakiyeler dosyadaki genel toplamla tutmuyor; bazı satırlar eksik veya hatalı okunmuş olabilir. Hesap tablosunu kontrol edin.')
    }
    const assets = groupSum(lines, 100, 299, 'debit')
    if (assets <= 0) errors.push('Mizanda varlık hesapları (100–299) bulunamadı.')
    if (!lines.some((l) => l.code.startsWith('5'))) warnings.push('Mizanda özkaynak hesabı (500–599) yok.')
  }

  return { source, lines, rowCount: rows.length, subAccountCount, totals, imbalanceRatio, reportedTotals, income, meta, errors, warnings }
}

const isIncomeCode = (code: string) => {
  const n = Number(code)
  return n >= 600 && n <= 689
}

function incomeStateOf(lines: readonly TrialBalanceLine[]): IncomeState {
  if (groupSum(lines, 600, 612, 'credit') > 0) return 'open'
  const hasTotals = lines.some((l) => isIncomeCode(l.code) && ((l.debitTotal ?? 0) > 0 || (l.creditTotal ?? 0) > 0))
  return hasTotals ? 'closed' : 'absent'
}

/** PDF metninden mizan. */
export function parseMizanPdf(lines: readonly TextLine[]): ParsedMizan {
  const { rows, header, reportedTotals } = rowsFromPdfLines(lines)
  const texts = lines.slice(0, 40).map((l) => lineText(splitWords(l.items)))
  return finalizeMizan(rows, texts, 'pdf', header, reportedTotals)
}

/** Excel veya CSV satırlarından mizan. */
export function parseMizanTable(rows: readonly Cell[][], source: 'xlsx' | 'csv'): ParsedMizan {
  const { rows: parsed, header, reportedTotals } = rowsFromTable(rows)
  const texts = rows.slice(0, 15).map((r) => r.map(cellText).filter(Boolean).join(' '))
  return finalizeMizan(parsed, texts, source, header, reportedTotals)
}
