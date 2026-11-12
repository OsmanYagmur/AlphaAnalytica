/**
 * Tablo sıralaması (R27): saf yardımcılar. Başlığa ilk tıklama artan (ya da sütunun doğal ilk yönü),
 * ikincisi ters yön, üçüncüsü varsayılan sıraya döner.
 */

export type SortDir = 'asc' | 'desc'

export interface SortState<K extends string> {
  key: K
  dir: SortDir
}

export function nextSort<K extends string>(current: SortState<K> | null, key: K, firstDir: SortDir = 'asc'): SortState<K> | null {
  if (!current || current.key !== key) return { key, dir: firstDir }
  if (current.dir === firstDir) return { key, dir: firstDir === 'asc' ? 'desc' : 'asc' }
  return null
}

export type SortValue = string | number | null | undefined

/** Kararlı sıralama; boş değerler her iki yönde de sonda kalır. Metinler Türkçe kurallarıyla karşılaştırılır. */
export function sortRows<T, K extends string>(rows: readonly T[], sort: SortState<K> | null, accessors: Record<K, (row: T) => SortValue>): T[] {
  if (!sort) return [...rows]
  const get = accessors[sort.key]
  const sign = sort.dir === 'asc' ? 1 : -1
  return rows
    .map((row, index) => ({ row, index, value: get(row) }))
    .sort((a, b) => {
      const an = a.value === null || a.value === undefined || (typeof a.value === 'number' && !Number.isFinite(a.value))
      const bn = b.value === null || b.value === undefined || (typeof b.value === 'number' && !Number.isFinite(b.value))
      if (an || bn) return an === bn ? a.index - b.index : an ? 1 : -1
      const cmp = typeof a.value === 'number' && typeof b.value === 'number' ? a.value - b.value : String(a.value).localeCompare(String(b.value), 'tr')
      return cmp !== 0 ? sign * cmp : a.index - b.index
    })
    .map((x) => x.row)
}

/**
 * Liste ekranının oturum içi belleği: filtreler, sıralama ve kaydırma konumu. Firmaya girip
 * geri dönünce liste kaldığı yerden devam eder (sayfa yenilenince sıfırlanır).
 */
export function createListMemory<S>(initial: S) {
  let state = initial
  let scrollY: number | null = null
  return {
    get: (): S => state,
    set: (next: S): void => {
      state = next
    },
    /** Detaya gitmeden önce çağrılır. */
    rememberScroll: (): void => {
      scrollY = window.scrollY
    },
    /** Listeye dönüldüğünde bir kez uygulanır. */
    takeScroll: (): number | null => {
      const y = scrollY
      scrollY = null
      return y
    },
  }
}
