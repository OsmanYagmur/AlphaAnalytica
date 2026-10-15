/**
 * Model doğrulama örneklemi (R25) — SİMÜLASYON VERİSİ.
 *
 * Gerçek bir kredi geçmişi yoktur. Doğrulama yöntemini göstermek için sentetik gözlemler tohumlu
 * (deterministik) üreteçle oluşturulur; rakamlar gerçek bir portföyün performansı değildir.
 *
 * - Geliştirme örneklemi: 2023, 2024 ve 2025 kohortlarında 1.500'er değerlendirme; her birinin
 *   12 ay içinde temerrüde düşüp düşmediği bilinir.
 * - Güncel başvurular: 2026'da değerlendirilen 1.000 başvuru; sonuç henüz bilinmez (istikrar analizi).
 *
 * Her gözlemde 6 geleneksel kategori puanı, SP / SU / TR alt bileşenleri ve veri kapsama oranı
 * saklanır. G, A, nihai skor, not ve PD her seferinde seçili model konfigürasyonuyla yeniden hesaplanır.
 *
 * Üretim: firmanın gerçek finansal gücü (g) ve güncel iş sağlığı (a) birbirine kısmen bağlı iki gizli
 * değişkendir; gözlenen puanlar bunların gürültülü ölçümleridir. Temerrüt olasılığı iki gizli değişkenin
 * eşit ağırlıklı birleşiminden türer, kohortlara göre makro koşul çarpanı uygulanır.
 */

import { DEFAULT_MODEL_CONFIG, TRADITIONAL_CATEGORY_IDS, type TraditionalCategoryId } from '../engine/modelConfig'
import type { ValidationConventions, ValidationObservation } from '../engine/modelValidation'
import { createRng } from './generators'

/** Doğrulama kuralları (model parametresi değildir): binom testi düzeyleri, PSI bantları. */
export const VALIDATION_CONVENTIONS: ValidationConventions = {
  binomial: { warnLevel: 0.95, failLevel: 0.99 },
  psi: { stableMax: 0.1, watchMax: 0.25, floorShare: 0.0001 },
  rocPoints: 60,
}

export const VALIDATION_SAMPLE_INFO = {
  cohorts: [2023, 2024, 2025],
  perCohort: 1500,
  recentCohort: 2026,
  recentCount: 1000,
  outcomeMonths: 12,
} as const

// --- Üretim parametreleri (yalnızca sentetik veri için) ---------------------------------------

const SEED = 20250
/** Gerçek risk eğrisi: p = 1 / (1 + e^((s − merkez) / ölçek)). */
const TRUE_RISK = { center: 31, scale: 8.5 }
/** Kohort makro koşul çarpanı (temerrüt oranı). */
const COHORT_DRIFT: Record<number, number> = { 2023: 0.9, 2024: 1, 2025: 1.2 }
/** Kategorilerin gerçek finansal güce göre ortalama sapması ve ölçüm gürültüsü. */
const CATEGORY_PROFILE: Record<TraditionalCategoryId, { offset: number; noise: number; loading: number }> = {
  liquidity: { offset: -3, noise: 9, loading: 1 },
  leverage: { offset: 1, noise: 8, loading: 1 },
  profitability: { offset: 3, noise: 9, loading: 1 },
  efficiency: { offset: -1, noise: 10, loading: 0.9 },
  debtService: { offset: 4, noise: 11, loading: 1 },
  consistency: { offset: 22, noise: 8, loading: 0.35 },
}
const ALT_PROFILE = {
  sp: { offset: 2, noise: 9, loading: 1 },
  su: { offset: 12, noise: 9, loading: 0.45 },
  tr: { offset: -4, noise: 11, loading: 1 },
}

const clamp = (v: number) => Math.max(0, Math.min(100, v))
const round1 = (v: number) => Math.round(v * 10) / 10

function gaussian(rand: () => number): number {
  const u = Math.max(rand(), 1e-12)
  const v = rand()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

interface Shift {
  g: number
  a: number
}

function generate(rand: () => number, id: number, cohort: number, shift: Shift, withOutcome: boolean): ValidationObservation {
  const z1 = gaussian(rand)
  const z2 = gaussian(rand)
  // Gizli düzeyler (0–100): finansal güç ve güncel iş sağlığı, ρ ≈ 0,35
  const g = 61 + shift.g + 13 * z1
  const a = 64 + shift.a + 13 * (0.35 * z1 + 0.937 * z2)

  const categories = {} as Record<TraditionalCategoryId, number>
  let gSignal = 0
  for (const id of TRADITIONAL_CATEGORY_IDS) {
    const p = CATEGORY_PROFILE[id]
    const expected = clamp(60 + p.offset + p.loading * (g - 60))
    categories[id] = round1(clamp(expected + p.noise * gaussian(rand)))
    gSignal += expected * DEFAULT_MODEL_CONFIG.traditional.categories[id].weight
  }
  const comp = (p: { offset: number; noise: number; loading: number }) => {
    const expected = clamp(64 + p.offset + p.loading * (a - 64))
    return { expected, observed: round1(clamp(expected + p.noise * gaussian(rand))) }
  }
  const sp = comp(ALT_PROFILE.sp)
  const su = comp(ALT_PROFILE.su)
  const tr = comp(ALT_PROFILE.tr)
  const w = DEFAULT_MODEL_CONFIG.alternative.weights
  const aSignal = w.sp * sp.expected + w.su * su.expected + w.tr * tr.expected

  const r = rand()
  const coverage = r < 0.85 ? 1 : r < 0.95 ? 0.8 : 0.6

  let defaulted: boolean | null = null
  if (withOutcome) {
    const s = 0.5 * gSignal + 0.5 * aSignal
    const p = Math.min(0.95, (COHORT_DRIFT[cohort] ?? 1) / (1 + Math.exp((s - TRUE_RISK.center) / TRUE_RISK.scale)))
    defaulted = rand() < p
  }
  return { id, cohort, categories, sp: sp.observed, su: su.observed, tr: tr.observed, coverage, defaulted }
}

function buildSamples(): { development: ValidationObservation[]; recent: ValidationObservation[] } {
  const rand = createRng(SEED)
  const development: ValidationObservation[] = []
  let id = 1
  for (const cohort of VALIDATION_SAMPLE_INFO.cohorts) {
    for (let i = 0; i < VALIDATION_SAMPLE_INFO.perCohort; i++) development.push(generate(rand, id++, cohort, { g: 0, a: 0 }, true))
  }
  // Güncel başvurular: finansal güçte hafif zayıflama, alternatif veride hafif güçlenme
  const recent: ValidationObservation[] = []
  for (let i = 0; i < VALIDATION_SAMPLE_INFO.recentCount; i++) recent.push(generate(rand, id++, VALIDATION_SAMPLE_INFO.recentCohort, { g: -2, a: 1.5 }, false))
  return { development, recent }
}

const SAMPLES = buildSamples()

/** Sonucu bilinen geçmiş değerlendirmeler (2023–2025). */
export const VALIDATION_DEVELOPMENT: readonly ValidationObservation[] = SAMPLES.development
/** Sonucu henüz bilinmeyen güncel başvurular (2026). */
export const VALIDATION_RECENT: readonly ValidationObservation[] = SAMPLES.recent
