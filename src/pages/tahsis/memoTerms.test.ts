/**
 * Kredi Teklif Özeti (R24): belge numarası ve sistem önerisi ↔ tahsis kararı karşılaştırması.
 */

import { beforeEach, describe, expect, it } from 'vitest'
import { FIRMS } from '../../data'
import { actions, getState } from '../../store/appStore'
import { buildFirmViews } from '../../store/evaluations'
import { compareTerms, memoDocumentNo, summarizeSystemTerms } from './memoTerms'

beforeEach(() => actions.resetDemo())

const views = () => buildFirmViews(getState())

describe('belge numarası', () => {
  it('başvuru tarihi ve VKN son dört hanesinden türer, firmalar arasında tekildir', () => {
    expect(memoDocumentNo({ applicationDate: '2026-09-21', vkn: '2710458391' })).toBe('KT-20260921-8391')
    const all = FIRMS.map(memoDocumentNo)
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('şart karşılaştırması', () => {
  it('bekleyen başvuruda yalnızca sistem önerisi vardır, hiçbir satır değişmiş sayılmaz', () => {
    const defne = views().find((v) => v.firm.id === 'defne-kirtasiye')!
    const rows = compareTerms(summarizeSystemTerms(defne.evaluation.terms!), null)
    expect(rows[0]).toMatchObject({ key: 'limit', system: '1.150.000 ₺', final: null, changed: false })
    expect(rows.map((r) => r.group)).toEqual([...rows.map((r) => r.group)].sort((a, b) => ['limit', 'products', 'collateral', 'tenor'].indexOf(a) - ['limit', 'products', 'collateral', 'tenor'].indexOf(b)))
    expect(rows.some((r) => r.changed)).toBe(false)
    expect(rows.find((r) => r.key === 'pricing')!.system).toMatch(/^TLREF \+ \d+ bp$/)
  })

  it('aynen onayda karar sistem önerisiyle aynıdır', () => {
    for (const v of views().filter((x) => x.status === 'approved')) {
      const rows = compareTerms(summarizeSystemTerms(v.evaluation.terms!), v.decision!.final)
      expect(rows.some((r) => r.changed), v.firm.id).toBe(false)
    }
  })

  it('revize onayda farklı şartlar işaretlenir, diğerleri işaretlenmez', () => {
    const revised = views().filter((x) => x.status === 'revisedApproved')
    expect(revised.length).toBeGreaterThan(0)
    for (const v of revised) {
      const system = v.evaluation.terms ? summarizeSystemTerms(v.evaluation.terms) : null
      const final = v.decision!.final!
      const rows = compareTerms(system, final)
      const limit = rows.find((r) => r.key === 'limit')!
      expect(limit.changed, v.firm.id).toBe(system === null || system.limit !== final.limit)
      for (const r of rows) expect(r.changed, `${v.firm.id} ${r.key}`).toBe(r.final !== r.system)
    }
  })

  it('bir tarafta olmayan ürün o sütunda boş kalır', () => {
    const defne = views().find((v) => v.firm.id === 'defne-kirtasiye')!
    const system = summarizeSystemTerms(defne.evaluation.terms!)
    const final = { ...system, products: system.products.slice(0, 1) }
    const rows = compareTerms(system, final)
    const dropped = rows.find((r) => r.key === `product:${system.products[1].product}`)!
    expect(dropped.final).toBeNull()
    expect(dropped.changed).toBe(true)
  })

  it('sistem önerisi ve karar yoksa satır yoktur', () => {
    expect(compareTerms(null, null)).toEqual([])
  })
})
