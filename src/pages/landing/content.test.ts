import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FIRMS, PENDING_FIRM_IDS, SEED_DECISIONS } from '../../data'
import { CONTACT_EMAIL, FLOW_FIRM_ID, FLOW_STEPS, INTERFACES, SCENARIOS, TEAM } from './content'

const TAB_SLUGS = ['geleneksel', 'alternatif', 'kkb', 'piyasa']

describe('tanıtım sayfası demo senaryoları', () => {
  it('her senaryo var olan bir firmaya ve rolüne uygun bir yola gider', () => {
    for (const s of SCENARIOS) {
      expect(FIRMS.some((f) => f.id === s.firmId), s.firmId).toBe(true)
      expect(s.path.startsWith(`/${s.role}/firma/${s.firmId}`), s.path).toBe(true)
      const tab = s.path.split('/')[4]
      if (tab !== undefined) expect(TAB_SLUGS, s.path).toContain(tab)
    }
  })

  it('tahsis senaryoları bekleyen başvurular, portföy senaryoları onaylanmış firmalar', () => {
    for (const s of SCENARIOS) {
      if (s.role === 'tahsis') expect(PENDING_FIRM_IDS, s.firmId).toContain(s.firmId)
      else expect(SEED_DECISIONS.find((d) => d.firmId === s.firmId)?.status, s.firmId).toMatch(/approved|revisedApproved/)
    }
  })

  it('ekip kayıtlarında ad ve unvan dolu, bağlantılar https ile başlar', () => {
    expect(TEAM.length).toBeGreaterThan(0)
    for (const m of TEAM) {
      expect(m.name.trim()).not.toBe('')
      expect(m.role.trim()).not.toBe('')
      for (const url of Object.values(m.links ?? {})) expect(url, m.name).toMatch(/^https:\/\//)
    }
  })

  it('CV tanımlı her ekip üyesinin PDF dosyası public/cv altında var', () => {
    for (const m of TEAM.filter((t) => t.cv)) {
      expect(m.cv, m.name).toMatch(/^[a-z0-9-]+\.pdf$/)
      expect(existsSync(resolve(__dirname, '../../../public/cv', m.cv!)), m.cv).toBe(true)
    }
  })

  it('değerlendirme akışı var olan bir firmayı ve geçerli sekmeleri kullanır', () => {
    expect(PENDING_FIRM_IDS).toContain(FLOW_FIRM_ID)
    expect(FLOW_STEPS).toHaveLength(5)
    for (const step of FLOW_STEPS) expect(TAB_SLUGS, step.id).toContain(step.tab)
  })
})

describe('ürün ekranları ve iletişim (R23)', () => {
  it('her arayüzün 1x ve 2x ekran görüntüsü vardır', () => {
    for (const name of ['tahsis', 'portfoy', 'model']) {
      for (const width of [1440, 2880]) expect(existsSync(resolve(__dirname, `../../assets/screens/${name}-${width}.webp`)), `${name}-${width}`).toBe(true)
    }
    for (const it of INTERFACES) {
      expect(it.screen.caption.length).toBeGreaterThan(0)
      expect(it.screen.alt.length).toBeGreaterThan(0)
    }
  })

  it('paylaşım görseli public/ altındadır', () => {
    expect(existsSync(resolve(__dirname, '../../../public/og-image.png'))).toBe(true)
  })

  it('iletişim adresi tanımlıysa geçerli bir e-postadır', () => {
    if (CONTACT_EMAIL !== null) expect(CONTACT_EMAIL).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)
  })
})
