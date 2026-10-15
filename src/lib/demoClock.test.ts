/**
 * R22: sabit demo günü. Bekleme süreleri ve yeni kayıtların tarihi gerçek takvimden bağımsızdır.
 */

import { describe, expect, it } from 'vitest'
import { DATA_MONTHS, DEFAULT_MARKET_INTEL, DEMO_DATE, FIRMS, PENDING_FIRM_IDS, SEED_DECISIONS } from '../data'
import { demoNow } from './demoClock'
import { daysSince } from './format'

describe('demo saati', () => {
  it('tarih demo günü, saat gerçek yerel saat', () => {
    const d = demoNow(new Date(2027, 2, 14, 15, 42, 7))
    expect([d.getFullYear(), d.getMonth() + 1, d.getDate()]).toEqual(DEMO_DATE.split('-').map(Number))
    expect([d.getHours(), d.getMinutes(), d.getSeconds()]).toEqual([15, 42, 7])
  })

  it('bekleme süresi demo gününe göre sayılır', () => {
    expect(daysSince(DEMO_DATE)).toBe(0)
    expect(daysSince('2026-09-28')).toBe(1)
  })

  it('bekleyen başvurular demo gününden önce ve en fazla iki hafta bekliyor', () => {
    for (const id of PENDING_FIRM_IDS) {
      const firm = FIRMS.find((f) => f.id === id)!
      const days = daysSince(firm.applicationDate)
      expect(days, id).toBeGreaterThanOrEqual(1)
      expect(days, id).toBeLessThanOrEqual(14)
    }
  })

  it('veri ayları, başlangıç kararları ve piyasa araştırması demo gününden öncedir', () => {
    expect(DATA_MONTHS[DATA_MONTHS.length - 1] < DEMO_DATE.slice(0, 7)).toBe(true)
    for (const d of SEED_DECISIONS) expect(d.decidedAt.slice(0, 10) < DEMO_DATE, d.firmId).toBe(true)
    for (const sector of Object.values(DEFAULT_MARKET_INTEL)) {
      expect(sector.lastUpdated <= DEMO_DATE).toBe(true)
      for (const item of sector.items) expect(item.date <= DEMO_DATE, item.id).toBe(true)
    }
  })
})
