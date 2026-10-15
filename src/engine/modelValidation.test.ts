/**
 * Model doğrulama (R25): istatistik fonksiyonları ve sentetik örneklem.
 */

import { describe, expect, it } from 'vitest'
import { VALIDATION_CONVENTIONS, VALIDATION_DEVELOPMENT, VALIDATION_RECENT, VALIDATION_SAMPLE_INFO } from '../data/validationSample'
import { combineAlternativeComponents } from './alternativeScore'
import { createDefaultModelConfig, DEFAULT_MODEL_CONFIG, TRADITIONAL_CATEGORY_IDS, type ModelConfig } from './modelConfig'
import {
  binomialTails,
  calibrationByGrade,
  discrimination,
  populationStability,
  scoreObservation,
  validateModel,
  type ScoredObservation,
} from './modelValidation'
import { computeFinalScore, gradeFromScore } from './rating'
import { combineCategoryScores } from './traditionalScore'

const cfg = DEFAULT_MODEL_CONFIG as ModelConfig
const conv = VALIDATION_CONVENTIONS

describe('ayrıştırma gücü', () => {
  it('tam ayrışmada AUC = 1, Gini = 1, KS = 1; ters sıralamada AUC = 0', () => {
    const scores = [10, 20, 30, 70, 80, 90]
    const bad = [true, true, true, false, false, false]
    const d = discrimination(scores, bad, 10)
    expect(d.auc).toBe(1)
    expect(d.gini).toBe(1)
    expect(d.ks).toBe(1)
    expect(discrimination(scores, bad.map((b) => !b), 10).auc).toBe(0)
  })

  it('tüm skorlar eşitse AUC = 0,5; elle hesaplanan örnekle aynıdır', () => {
    expect(discrimination([5, 5, 5, 5], [true, false, true, false], 5).auc).toBe(0.5)
    // Kötüler 10 ve 40, iyiler 30 ve 50 → iyi > kötü çiftleri: (30>10), (50>10), (50>40) = 3 / 4
    expect(discrimination([10, 30, 40, 50], [true, false, true, false], 5).auc).toBe(0.75)
  })

  it('temerrüt yoksa ölçüler tanımsızdır, hata vermez', () => {
    const d = discrimination([1, 2, 3], [false, false, false], 5)
    expect(Number.isNaN(d.auc)).toBe(true)
    expect(d.roc).toEqual([])
  })

  it('ROC eğrisi (0,0)dan (1,1)e monoton ilerler', () => {
    const d = discrimination([10, 30, 40, 50, 60, 70], [true, false, true, false, false, true], 4)
    expect(d.roc[0]).toEqual({ fpr: 0, tpr: 0 })
    expect(d.roc.at(-1)).toEqual({ fpr: 1, tpr: 1 })
    for (let i = 1; i < d.roc.length; i++) {
      expect(d.roc[i].fpr).toBeGreaterThanOrEqual(d.roc[i - 1].fpr)
      expect(d.roc[i].tpr).toBeGreaterThanOrEqual(d.roc[i - 1].tpr)
    }
  })
})

describe('kalibrasyon', () => {
  it('binom kuyrukları bilinen değerleri verir', () => {
    const t = binomialTails(5, 10, 0.5)
    expect(t.upper).toBeCloseTo(0.623046875, 12)
    expect(t.lower).toBeCloseTo(0.623046875, 12)
    expect(binomialTails(0, 10, 0.5).lower).toBeCloseTo(1 / 1024, 12)
    expect(binomialTails(0, 10, 0.5).upper).toBeCloseTo(1, 12)
  })

  it('beklenenden çok fazla temerrüt "Uyumsuz", çok az temerrüt "İhtiyatlı", yakın değer "Uygun"', () => {
    const make = (n: number, d: number, pd: number): ScoredObservation[] =>
      Array.from({ length: n }, (_, i) => ({ cohort: 2025, traditional: 0, alternative: 0, score: 75, grade: 'A', pd, defaulted: i < d }))
    const status = (n: number, d: number, pd: number) => calibrationByGrade(make(n, d, pd), conv).find((g) => g.grade === 'A')!.status
    expect(status(1000, 10, 0.01)).toBe('ok')
    expect(status(1000, 30, 0.01)).toBe('fail')
    expect(status(1000, 17, 0.01)).toBe('watch')
    expect(status(1000, 0, 0.02)).toBe('conservative')
    expect(calibrationByGrade(make(10, 0, 0.01), conv).find((g) => g.grade === 'AAA')!.status).toBe('empty')
  })
})

describe('istikrar (PSI)', () => {
  const at = (grades: string[]): ScoredObservation[] =>
    grades.map((g) => ({ cohort: 2025, traditional: 0, alternative: 0, score: 0, grade: g as ScoredObservation['grade'], pd: 0, defaulted: null }))

  it('aynı dağılımda PSI = 0 ve stabil', () => {
    const p = populationStability(at(['A', 'BBB', 'BB']), at(['BB', 'A', 'BBB']), conv)
    expect(p.psi).toBeCloseTo(0, 12)
    expect(p.status).toBe('stable')
  })

  it('belirgin kaymada PSI büyür', () => {
    const p = populationStability(at([...Array(80).fill('A'), ...Array(20).fill('BB')]), at([...Array(20).fill('A'), ...Array(80).fill('BB')]), conv)
    // (0,2 − 0,8) ln(0,2/0,8) + (0,8 − 0,2) ln(0,8/0,2) = 1,2 × ln 4
    expect(p.psi).toBeCloseTo(1.2 * Math.log(4), 9)
    expect(p.status).toBe('shift')
  })
})

describe('sentetik doğrulama örneklemi (simülasyon verisi)', () => {
  it('boyutlar ve sonuç alanı tanımla uyumludur', () => {
    expect(VALIDATION_DEVELOPMENT).toHaveLength(VALIDATION_SAMPLE_INFO.cohorts.length * VALIDATION_SAMPLE_INFO.perCohort)
    expect(VALIDATION_RECENT).toHaveLength(VALIDATION_SAMPLE_INFO.recentCount)
    expect(VALIDATION_DEVELOPMENT.every((o) => o.defaulted !== null)).toBe(true)
    expect(VALIDATION_RECENT.every((o) => o.defaulted === null)).toBe(true)
    for (const o of [...VALIDATION_DEVELOPMENT, ...VALIDATION_RECENT]) {
      for (const id of TRADITIONAL_CATEGORY_IDS) expect(o.categories[id]).toBeGreaterThanOrEqual(0)
      expect(Math.max(o.sp, o.su, o.tr, ...Object.values(o.categories))).toBeLessThanOrEqual(100)
    }
  })

  it('gözlem puanı motorun kendi birleştirme formülleriyle hesaplanır', () => {
    const o = VALIDATION_DEVELOPMENT[0]
    const s = scoreObservation(o, cfg)
    const G = combineCategoryScores(o.categories, cfg)
    const A = combineAlternativeComponents({ sp: o.sp, su: o.su, tr: o.tr }, o.coverage, cfg).score
    expect(s.traditional).toBe(G)
    expect(s.alternative).toBe(A)
    expect(s.score).toBe(computeFinalScore(G, A, cfg))
    expect(s.grade).toBe(gradeFromScore(s.score, cfg))
  })

  it('v1.0: birleşik skor her iki bileşenden de iyi ayrıştırır; kalibrasyonda ret yoktur; nüfus stabildir', () => {
    const r = validateModel(VALIDATION_DEVELOPMENT, VALIDATION_RECENT, cfg, conv)
    expect(r.observedRate).toBeGreaterThan(0.02)
    expect(r.observedRate).toBeLessThan(0.06)
    expect(r.final.gini).toBeGreaterThan(r.traditional.gini)
    expect(r.final.gini).toBeGreaterThan(r.alternative.gini)
    expect(r.calibration.some((g) => g.status === 'fail')).toBe(false)
    expect(r.stability.status).toBe('stable')
    expect(r.cohorts.map((c) => c.cohort)).toEqual([...VALIDATION_SAMPLE_INFO.cohorts])
  })

  it('METODOLOJI.md Bölüm 16 ile aynı değerler (v1.0 ve alternatif %30)', () => {
    const r = validateModel(VALIDATION_DEVELOPMENT, VALIDATION_RECENT, cfg, conv)
    expect(r.final.auc).toBeCloseTo(0.777, 3)
    expect(r.final.gini).toBeCloseTo(0.554, 3)
    expect(r.traditional.gini).toBeCloseTo(0.473, 3)
    expect(r.alternative.gini).toBeCloseTo(0.47, 3)
    expect(r.final.ks).toBeCloseTo(0.427, 3)
    expect(r.observedRate).toBeCloseTo(0.0391, 4)
    expect(r.expectedRate).toBeCloseTo(0.034, 3)
    expect(r.stability.psi).toBeCloseTo(0.011, 3)
    expect(r.calibration.filter((g) => g.status !== 'ok').map((g) => [g.grade, g.status])).toEqual([['BBB', 'watch']])
    const c = createDefaultModelConfig()
    c.final.weights = { traditional: 0.7, alternative: 0.3 }
    const alt30 = validateModel(VALIDATION_DEVELOPMENT, VALIDATION_RECENT, c, conv)
    expect(alt30.final.gini).toBeCloseTo(0.54, 3)
    expect(alt30.final.ks).toBeCloseTo(0.41, 3)
  })

  it('ağırlık değişince ölçüler yeniden hesaplanır (alternatif %30 → Gini düşer)', () => {
    const base = validateModel(VALIDATION_DEVELOPMENT, VALIDATION_RECENT, cfg, conv)
    const c = createDefaultModelConfig()
    c.final.weights = { traditional: 0.7, alternative: 0.3 }
    const alt30 = validateModel(VALIDATION_DEVELOPMENT, VALIDATION_RECENT, c, conv)
    expect(alt30.final.gini).toBeLessThan(base.final.gini)
    expect(alt30.traditional.gini).toBeCloseTo(base.traditional.gini, 12)
  })
})
