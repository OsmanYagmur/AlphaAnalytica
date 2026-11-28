/**
 * Beyanname okuyucu (R28, R29). GİB e-beyanname PDF'inin metninden okur:
 * - Kurumlar vergisi beyannamesi (yıllık) ve geçici vergi beyannamesi (kümülatif 3, 6, 9, 12 ay)
 * - Matrah, hesaplanan vergi, ticari bilanço kârı/zararı
 * - Ekteki Tek Düzen gelir tablosu (cari dönem sütunu)
 * Okunan değerler kullanıcıya önizlemede gösterilir ve düzeltilebilir.
 */

import { fold, looksLikeAmount, parseAmount } from './text'
import { splitWords, type TextLine } from './mizan'

export type KvbField = 'netSales' | 'taxBase' | 'taxPaid' | 'commercialProfit'

export type ReturnKind = 'annual' | 'provisional'

/** Beyanname ekindeki Tek Düzen gelir tablosu (cari dönem). Giderler pozitif yazılır. */
export interface ReturnIncomeStatement {
  netSales?: number
  costOfSales?: number
  operatingExpenses?: number
  otherIncome?: number
  otherExpense?: number
  financeExpense?: number
  extraordinaryIncome?: number
  extraordinaryExpense?: number
  taxProvision?: number
  /** Dönem Kârı veya Zararı (vergi öncesi). */
  preTaxProfit?: number
}

export interface ParsedKvb {
  values: Partial<Record<KvbField, number>>
  /** Alan bulunduysa, bulunduğu satırın metni (önizleme için). */
  evidence: Partial<Record<KvbField, string>>
  /** Yıllık kurumlar vergisi veya geçici vergi beyannamesi. */
  kind?: ReturnKind
  /** Beyannamenin kapsadığı ay sayısı (geçici vergide yıl başından itibaren). */
  periodMonths?: number
  /** Geçici vergi dönemi (1–4). */
  quarter?: number
  income: ReturnIncomeStatement
  meta: { firmName?: string; vkn?: string; fiscalYear?: number }
  warnings: string[]
}

interface Pattern {
  field: KvbField
  re: RegExp
  sign: 1 | -1
  /** Küçük olan önceliklidir. */
  rank: number
}

/**
 * Etiketler sadeleştirilmiş (fold) satır başında aranır: "Yurt İçi Asgari Kurumlar Vergisi Matrahı"
 * veya "Safi Geçici Vergi Matrahı" gibi satırlar matrah sayılmaz.
 */
const PATTERNS: Pattern[] = [
  { field: 'taxBase', re: /^kurumlar vergisi matrahi\b/, sign: 1, rank: 1 },
  { field: 'taxBase', re: /^gecici vergi matrahi\b/, sign: 1, rank: 1 },
  { field: 'taxBase', re: /^(?:\d+\s*[.)-]?\s*)?mali zarar\b/, sign: -1, rank: 3 },
  { field: 'taxPaid', re: /^nihai hesaplanan (?:kurumlar|gecici) vergi(?:si)?\b/, sign: 1, rank: 1 },
  { field: 'taxPaid', re: /^hesaplanan (?:kurumlar|gecici) vergi(?:si)?\b/, sign: 1, rank: 2 },
  { field: 'commercialProfit', re: /^ticari bilanco kari\b/, sign: 1, rank: 1 },
  { field: 'commercialProfit', re: /^ticari bilanco zarari\b/, sign: -1, rank: 2 },
]

/** Gelir tablosu ana kalemleri: harf önekli satırlar (ör. "C.Net Satışlar", "H. Finansman Giderleri (-)"). */
const INCOME_LINES: { key: keyof ReturnIncomeStatement; re: RegExp }[] = [
  { key: 'netSales', re: /^c\s*\.?\s*net satislar\b/ },
  { key: 'costOfSales', re: /^d\s*\.?\s*satislarin maliyeti\b/ },
  { key: 'operatingExpenses', re: /^e\s*\.?\s*faaliyet giderleri\b/ },
  { key: 'otherIncome', re: /^f\s*\.?\s*diger faaliyetlerden olagan gelir/ },
  { key: 'otherExpense', re: /^g\s*\.?\s*diger faaliyetlerden olagan gider/ },
  { key: 'financeExpense', re: /^h\s*\.?\s*finansman giderleri\b/ },
  { key: 'extraordinaryIncome', re: /^i\s*\.?\s*olagan ?disi gelir/ },
  { key: 'extraordinaryExpense', re: /^j\s*\.?\s*olagan ?disi gider/ },
  { key: 'taxProvision', re: /^k\s*\.?\s*donem kari,? vergi/ },
  { key: 'preTaxProfit', re: /^donem kari veya zarari\b/ },
]

const strongAmount = (s: string) => looksLikeAmount(s) && /[.,]\d{2}$|^\d{1,3}(?:\.\d{3})+$/.test(s)

function amountsIn(words: { str: string }[]): number[] {
  return words.filter((w) => strongAmount(w.str)).map((w) => parseAmount(w.str)!)
}

/** Beyanname metninden alanları okur. `expectedNetSales` verilirse birden çok sütunda (önceki/cari dönem) mizana en yakın değer seçilir. */
export function parseKvbLines(lines: readonly TextLine[], expectedNetSales?: number): ParsedKvb {
  const found: Partial<Record<KvbField, { value: number; rank: number; source: string }>> = {}
  const income: ReturnIncomeStatement = {}
  const meta: ParsedKvb['meta'] = {}
  const warnings: string[] = []
  const texts = lines.map((l) => splitWords(l.items))
  let kind: ReturnKind | undefined
  let quarter: number | undefined
  // Gelir tablosunda "Önceki Dönem / Cari Dönem" sütun sırası
  let currentFirst: boolean | null = null
  let assumedColumn = false

  /** Birden çok sütun varsa cari dönem değeri. */
  const currentValue = (amounts: number[], preferNear?: number): number => {
    if (amounts.length === 1) return amounts[0]
    if (preferNear && preferNear > 0) {
      return amounts.reduce((best, a) => (Math.abs(a - preferNear) < Math.abs(best - preferNear) ? a : best))
    }
    if (currentFirst === null) assumedColumn = true
    return currentFirst === true ? amounts[0] : amounts[amounts.length - 1]
  }

  for (let i = 0; i < texts.length; i++) {
    const words = texts[i]
    const raw = words.map((w) => w.str).join(' ')
    const t = fold(raw)
    const lineStart = t.replace(/^\.?\s*/, '')

    if (!kind) {
      if (/gecici vergi beyannamesi/.test(t)) kind = 'provisional'
      else if (/kurumlar vergisi beyannamesi/.test(t)) kind = 'annual'
    }
    if (quarter === undefined) {
      const q = /donem\s+([1-4])\s*\.\s*donem/.exec(t)
      if (q) quarter = Number(q[1])
    }
    if (currentFirst === null && /cari donem/.test(t) && /onceki donem/.test(t)) {
      currentFirst = t.indexOf('cari donem') < t.indexOf('onceki donem')
    }
    if (!meta.vkn) {
      const m = /(?:vergi kimlik (?:no|numarasi)|vkn)\D{0,12}(\d{10,11})/.exec(t)
      if (m) meta.vkn = m[1]
      else if (/vergi kimlik/.test(t)) {
        const next = fold(texts[i + 1]?.map((w) => w.str).join(' ') ?? '')
        const n = /\b(\d{10,11})\b/.exec(next)
        if (n) meta.vkn = n[1]
      }
    }
    if (!meta.fiscalYear) {
      const m = /(?:yili|yil|donem(?:i)?|hesap donemi)\D{0,25}(20\d{2})/.exec(t)
      if (m) meta.fiscalYear = Number(m[1])
    }
    if (!meta.firmName && /(?:unvani|ticaret unvani|soyadi \(unvani\))/.test(t)) {
      const after = raw.replace(/.*unvan[ıi]\)?\s*[:]?/i, '').trim()
      let candidate = after.length >= 2 ? after : (texts[i + 1]?.map((w) => w.str).join(' ') ?? '').trim()
      // "Adı (Unvanın Devamı)" satırı unvanı tamamlar
      const nextRaw = texts[i + 1]?.map((w) => w.str).join(' ') ?? ''
      if (/unvanin devami/.test(fold(nextRaw))) candidate = `${candidate} ${nextRaw.replace(/.*devam[ıi]\)?\s*[:]?/i, '').trim()}`.trim()
      if (candidate.length >= 4 && candidate.length <= 160) meta.firmName = candidate
    }

    for (const p of PATTERNS) {
      if (!p.re.test(lineStart)) continue
      const prev = found[p.field]
      if (prev && prev.rank <= p.rank && prev.value !== 0) continue
      let amounts = amountsIn(words)
      let source = raw
      if (amounts.length === 0 && texts[i + 1]) {
        amounts = amountsIn(texts[i + 1])
        source = `${raw} ${texts[i + 1].map((w) => w.str).join(' ')}`
      }
      if (amounts.length === 0) {
        // "Matrah doğmamıştır" gibi satırlar
        if (p.field === 'taxBase' && /dogmamistir|olusmamistir/.test(t)) found.taxBase = { value: 0, rank: p.rank, source: raw }
        continue
      }
      const value = amounts[amounts.length - 1]
      // Öncelikli satır sıfırsa (ör. kâr 0,00) dolu olan zarar satırı geçerlidir; sıfır satır doluyu ezmez
      if (prev && (value === 0 || prev.rank <= p.rank) && !(prev.value === 0 && value !== 0)) continue
      found[p.field] = { value: p.sign === -1 ? -Math.abs(value) : value, rank: p.rank, source }
    }

    for (const l of INCOME_LINES) {
      if (income[l.key] !== undefined || !l.re.test(lineStart)) continue
      const amounts = amountsIn(words)
      if (amounts.length === 0) continue
      const value = currentValue(amounts, l.key === 'netSales' ? expectedNetSales : undefined)
      income[l.key] = l.key === 'preTaxProfit' ? value : Math.abs(value)
      if (l.key === 'netSales') found.netSales = { value, rank: 1, source: raw }
    }
  }

  const values: ParsedKvb['values'] = {}
  const evidence: ParsedKvb['evidence'] = {}
  for (const [field, f] of Object.entries(found) as [KvbField, { value: number; source: string }][]) {
    values[field] = f.value
    evidence[field] = f.source
  }
  if (values.taxBase === undefined && values.commercialProfit !== undefined && values.commercialProfit < 0) {
    values.taxBase = values.commercialProfit
    warnings.push('Matrah satırı bulunamadı; ticari bilanço zararı matrah olarak alındı.')
  }
  if (values.taxPaid === undefined && values.taxBase !== undefined && values.taxBase <= 0) values.taxPaid = 0
  if (assumedColumn) warnings.push('Beyanname gelir tablosunda birden çok dönem sütunu var; cari dönem sütunu varsayımla seçildi.')

  const periodMonths = kind === 'provisional' ? (quarter ? quarter * 3 : undefined) : kind === 'annual' ? 12 : undefined
  return { values, evidence, kind, quarter, periodMonths, income, meta, warnings }
}

export const KVB_FIELD_LABELS: Record<KvbField, string> = {
  netSales: 'Net satışlar (gelir tablosu)',
  taxBase: 'Vergi matrahı',
  taxPaid: 'Hesaplanan vergi',
  commercialProfit: 'Ticari bilanço kârı / zararı',
}

export function returnKindLabel(k: ParsedKvb): string {
  if (k.kind === 'provisional') return k.quarter ? `Geçici vergi beyannamesi · ${k.quarter}. dönem` : 'Geçici vergi beyannamesi'
  if (k.kind === 'annual') return 'Kurumlar vergisi beyannamesi'
  return 'Beyanname'
}
