/**
 * Kurumlar Vergisi Beyannamesi okuyucu (R28). GİB e-beyanname PDF'inin
 * metninden net satış, kurumlar vergisi matrahı, hesaplanan kurumlar vergisi
 * ve ticari bilanço kârını etiketlerine göre bulur. Okunan değerler kullanıcıya
 * önizlemede gösterilir ve düzeltilebilir.
 */

import { fold, looksLikeAmount, parseAmount } from './text'
import { splitWords, type TextLine } from './mizan'

export type KvbField = 'netSales' | 'taxBase' | 'taxPaid' | 'commercialProfit'

export interface ParsedKvb {
  values: Partial<Record<KvbField, number>>
  /** Alan bulunduysa, bulunduğu satırın metni (önizleme için). */
  evidence: Partial<Record<KvbField, string>>
  meta: { firmName?: string; vkn?: string; fiscalYear?: number }
  warnings: string[]
}

interface Pattern {
  field: KvbField
  re: RegExp
  sign: 1 | -1
}

/** Etiketler sadeleştirilmiş (fold) metinde aranır. Sıra önemlidir: ilk eşleşen kazanır. */
const PATTERNS: Pattern[] = [
  { field: 'taxBase', re: /kurumlar vergisi matrahi/, sign: 1 },
  { field: 'taxBase', re: /^(?:\d+\s*[.)-]?\s*)?mali zarar\b/, sign: -1 },
  { field: 'taxPaid', re: /hesaplanan kurumlar vergisi/, sign: 1 },
  { field: 'commercialProfit', re: /ticari bilanco kari/, sign: 1 },
  { field: 'commercialProfit', re: /ticari bilanco zarari/, sign: -1 },
  { field: 'netSales', re: /(?:^|\b[a-z]\.?\s*)net satislar\b/, sign: 1 },
]

function amountsIn(words: { str: string }[]): number[] {
  return words.filter((w) => looksLikeAmount(w.str) && /[.,]\d{2}$|^\d{1,3}(?:\.\d{3})+$/.test(w.str)).map((w) => parseAmount(w.str)!)
}

/** Beyanname metninden alanları okur. `expectedNetSales` verilirse birden çok sütunda (önceki/cari dönem) mizana en yakın değer seçilir. */
export function parseKvbLines(lines: readonly TextLine[], expectedNetSales?: number): ParsedKvb {
  const values: ParsedKvb['values'] = {}
  const evidence: ParsedKvb['evidence'] = {}
  const meta: ParsedKvb['meta'] = {}
  const warnings: string[] = []
  const texts = lines.map((l) => splitWords(l.items))
  // Gelir tablosunda "Önceki Dönem / Cari Dönem" sütun sırası
  let currentFirst: boolean | null = null

  for (let i = 0; i < texts.length; i++) {
    const words = texts[i]
    const raw = words.map((w) => w.str).join(' ')
    const t = fold(raw)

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
      const m = /(?:yili|donem(?:i)?|hesap donemi)\D{0,25}(20\d{2})/.exec(t)
      if (m) meta.fiscalYear = Number(m[1])
    }
    if (!meta.firmName && /(?:unvani|ticaret unvani|soyadi \(unvani\))/.test(t)) {
      const after = raw.replace(/.*unvan[ıi]\)?\s*[:]?/i, '').trim()
      const candidate = after.length >= 4 ? after : (texts[i + 1]?.map((w) => w.str).join(' ') ?? '').trim()
      if (candidate.length >= 4 && candidate.length <= 120) meta.firmName = candidate
    }

    for (const p of PATTERNS) {
      if (values[p.field] !== undefined || !p.re.test(t)) continue
      let amounts = amountsIn(words)
      let source = raw
      if (amounts.length === 0 && texts[i + 1]) {
        amounts = amountsIn(texts[i + 1])
        source = `${raw} ${texts[i + 1].map((w) => w.str).join(' ')}`
      }
      if (amounts.length === 0) {
        // "Matrah doğmamıştır" gibi satırlar
        if (p.field === 'taxBase' && /dogmamistir|olusmamistir/.test(t)) {
          values.taxBase = 0
          evidence.taxBase = raw
        }
        continue
      }
      let value: number
      if (p.field === 'netSales' && amounts.length > 1) {
        if (expectedNetSales && expectedNetSales > 0) {
          value = amounts.reduce((best, a) => (Math.abs(a - expectedNetSales) < Math.abs(best - expectedNetSales) ? a : best))
        } else {
          value = currentFirst === true ? amounts[0] : amounts[amounts.length - 1]
          warnings.push('Beyannamedeki net satışlar satırında birden çok dönem var; cari dönem sütunu varsayımla seçildi.')
        }
      } else {
        value = amounts[amounts.length - 1]
      }
      // Zarar etiketlerinde (mali zarar, ticari bilanço zararı) tutar negatif yazılır
      values[p.field] = p.sign === -1 ? -Math.abs(value) : value
      evidence[p.field] = source
    }
  }

  // Matrah bulunamadı ama ticari zarar varsa: zarar beyanı
  if (values.taxBase === undefined && values.commercialProfit !== undefined && values.commercialProfit < 0) {
    values.taxBase = values.commercialProfit
    warnings.push('Kurumlar vergisi matrahı satırı bulunamadı; ticari bilanço zararı matrah olarak alındı.')
  }
  if (values.taxPaid === undefined && values.taxBase !== undefined && values.taxBase <= 0) values.taxPaid = 0

  return { values, evidence, meta, warnings }
}

export const KVB_FIELD_LABELS: Record<KvbField, string> = {
  netSales: 'Net satışlar (gelir tablosu)',
  taxBase: 'Kurumlar vergisi matrahı',
  taxPaid: 'Hesaplanan kurumlar vergisi',
  commercialProfit: 'Ticari bilanço kârı / zararı',
}
