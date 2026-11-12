import { describe, expect, it } from 'vitest'
import { createListMemory, nextSort, sortRows } from './sort'

describe('nextSort', () => {
  it('ilk tıklama ilk yön, ikinci ters yön, üçüncü varsayılan sıra', () => {
    const a = nextSort<'x' | 'y'>(null, 'x')
    expect(a).toEqual({ key: 'x', dir: 'asc' })
    const b = nextSort(a, 'x')
    expect(b).toEqual({ key: 'x', dir: 'desc' })
    expect(nextSort(b, 'x')).toBeNull()
    expect(nextSort(b, 'y', 'desc')).toEqual({ key: 'y', dir: 'desc' })
    expect(nextSort({ key: 'y', dir: 'desc' }, 'y', 'desc')).toEqual({ key: 'y', dir: 'asc' })
  })
})

describe('sortRows', () => {
  const rows = [
    { name: 'Çınar', n: 3 as number | null },
    { name: 'Anadolu', n: null },
    { name: 'Şifa', n: 1 },
    { name: 'Defne', n: 3 },
  ]
  const acc = { name: (r: (typeof rows)[number]) => r.name, n: (r: (typeof rows)[number]) => r.n }

  it('sıralama yoksa satırlar olduğu gibi kalır', () => {
    expect(sortRows(rows, null, acc)).toEqual(rows)
  })

  it('metinler Türkçe sırayla karşılaştırılır', () => {
    expect(sortRows(rows, { key: 'name', dir: 'asc' }, acc).map((r) => r.name)).toEqual(['Anadolu', 'Çınar', 'Defne', 'Şifa'])
  })

  it('sayılar sıralanır, eşitlikte ilk sıra korunur, boşlar her iki yönde sonda kalır', () => {
    expect(sortRows(rows, { key: 'n', dir: 'asc' }, acc).map((r) => r.name)).toEqual(['Şifa', 'Çınar', 'Defne', 'Anadolu'])
    expect(sortRows(rows, { key: 'n', dir: 'desc' }, acc).map((r) => r.name)).toEqual(['Çınar', 'Defne', 'Şifa', 'Anadolu'])
  })
})

describe('createListMemory', () => {
  it('durumu saklar; kaydırma konumu bir kez alınır', () => {
    const m = createListMemory({ q: '' })
    m.set({ q: 'defne' })
    expect(m.get()).toEqual({ q: 'defne' })
    expect(m.takeScroll()).toBeNull()
  })
})
