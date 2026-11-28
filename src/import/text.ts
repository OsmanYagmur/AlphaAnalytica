/**
 * Dosya okuma yardımcıları: Türkçe metin karşılaştırma ve tutar ayrıştırma.
 * Mizan ve beyanname okuyucuları (R28) bu fonksiyonları kullanır.
 */

const FOLD_MAP: Record<string, string> = {
  ç: 'c', ğ: 'g', ı: 'i', i̇: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u',
}

/** Karşılaştırma için sadeleştirir: küçük harf, Türkçe karakterler ASCII, fazla boşluk tek. */
export function fold(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .normalize('NFC')
    .replace(/i̇/g, 'i')
    .replace(/[çğıöşüâîû]/g, (ch) => FOLD_MAP[ch] ?? ch)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Tutar gibi görünen metin (binlik ayraçlı, ondalıklı, parantezli veya eksi işaretli). */
const AMOUNT_RE = /^[-−]?\(?[-−]?(?:\d{1,3}(?:[.\s ]\d{3})+|\d+)(?:[.,]\d{1,2})?\)?[-−]?$/

export function looksLikeAmount(text: string): boolean {
  const t = text.trim().replace(/(?:₺|TL)$/i, '').trim()
  return t.length > 0 && AMOUNT_RE.test(t)
}

/**
 * Metindeki tutarı sayıya çevirir. Türkçe (1.234.567,89) ve İngilizce
 * (1,234,567.89) yazımları, parantez veya eksi ile negatif değerleri tanır.
 * Tutar değilse `null` döner.
 */
export function parseAmount(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  let t = raw.trim().replace(/(?:₺|TL|TRY)$/i, '').replace(/^(?:₺|TL)/i, '').trim()
  if (t === '' || t === '-' || t === '−') return null
  let negative = false
  if (/^\(.*\)$/.test(t)) {
    negative = true
    t = t.slice(1, -1)
  }
  if (/^[-−]/.test(t)) {
    negative = !negative
    t = t.slice(1)
  } else if (/[-−]$/.test(t)) {
    negative = !negative
    t = t.slice(0, -1)
  }
  t = t.replace(/[\s ']/g, '')
  if (!/^[\d.,]+$/.test(t) || !/\d/.test(t)) return null

  const lastDot = t.lastIndexOf('.')
  const lastComma = t.lastIndexOf(',')
  let normalized: string
  if (lastDot >= 0 && lastComma >= 0) {
    // İkisi birden varsa sonda olan ondalık ayracıdır
    normalized = lastComma > lastDot ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')
  } else if (lastComma >= 0) {
    const parts = t.split(',')
    // Tek virgül ve ardından 1–2 hane: Türkçe ondalık; birden çok virgül: binlik ayracı
    normalized = parts.length === 2 && parts[1].length <= 2 ? t.replace(',', '.') : parts.length === 2 && parts[1].length !== 3 ? t.replace(',', '.') : t.replace(/,/g, '')
  } else if (lastDot >= 0) {
    const parts = t.split('.')
    // Birden çok nokta veya tek nokta + 3 hane: Türkçe binlik; aksi halde ondalık
    normalized = parts.length > 2 || parts[1].length === 3 ? t.replace(/\./g, '') : t
  } else {
    normalized = t
  }
  const value = Number(normalized)
  if (!Number.isFinite(value)) return null
  return negative ? -value : value
}

/** Kuruş hassasiyetinde yuvarlar. */
export function roundKurus(value: number): number {
  return Math.round(value * 100) / 100
}
