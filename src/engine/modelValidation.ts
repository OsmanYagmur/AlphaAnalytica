/**
 * Model doğrulama (R25): ayrıştırma gücü, kalibrasyon ve istikrar.
 *
 * - Ayrıştırma: AUC = P(temerrüde düşmeyen firmanın skoru > temerrüde düşenin skoru) (+ eşitlikte ½),
 *   Gini = 2 × AUC − 1, KS = max(TPR − FPR). Skor yükseldikçe risk azalır.
 * - Kalibrasyon: her notta gözlenen temerrüt sayısı, o nottaki ortalama PD ile binom testine sokulur.
 *   Üst kuyruk P(X ≥ d) uyarı/ret düzeyinin altındaysa model riski düşük tahmin ediyordur.
 * - İstikrar: PSI = Σ (güncel payı − geliştirme payı) × ln(güncel payı / geliştirme payı), not dağılımı üzerinden.
 *
 * Gözlemlerin G, A, S, not ve PD değerleri verilen model konfigürasyonuyla motorun kendi
 * fonksiyonlarından hesaplanır; istatistik düzeyleri ve PSI bantları parametre olarak verilir.
 */

import { combineAlternativeComponents } from './alternativeScore'
import { CREDIT_GRADES, type CreditGrade, type ModelConfig, type TraditionalCategoryId } from './modelConfig'
import { computeFinalScore, gradeFromScore, probabilityOfDefault } from './rating'
import { combineCategoryScores } from './traditionalScore'

export interface ValidationObservation {
  id: number
  /** Değerlendirme yılı. */
  cohort: number
  categories: Record<TraditionalCategoryId, number>
  sp: number
  su: number
  tr: number
  /** Veri kapsama oranı c (0–1). */
  coverage: number
  /** 12 ay içinde temerrüt; güncel başvurularda henüz bilinmez (null). */
  defaulted: boolean | null
}

export interface ValidationConventions {
  /** Binom testi: üst kuyruk olasılığı 1 − warnLevel altında "İzlenmeli", 1 − failLevel altında "Uyumsuz". */
  binomial: { warnLevel: number; failLevel: number }
  /** PSI bantları ve boş kova için alt sınır payı. */
  psi: { stableMax: number; watchMax: number; floorShare: number }
  /** ROC eğrisindeki nokta sayısı. */
  rocPoints: number
}

export interface ScoredObservation {
  cohort: number
  traditional: number
  alternative: number
  score: number
  grade: CreditGrade
  pd: number
  defaulted: boolean | null
}

/** Gözlemi konfigürasyonla puanlar (erken uyarı not tavanı ve Findeks örneklemde yoktur). */
export function scoreObservation(o: ValidationObservation, config: ModelConfig): ScoredObservation {
  const traditional = combineCategoryScores(o.categories, config)
  const alternative = combineAlternativeComponents({ sp: o.sp, su: o.su, tr: o.tr }, o.coverage, config).score
  const score = computeFinalScore(traditional, alternative, config)
  return { cohort: o.cohort, traditional, alternative, score, grade: gradeFromScore(score, config), pd: probabilityOfDefault(score, config), defaulted: o.defaulted }
}

// ---------------------------------------------------------------------------
// Ayrıştırma gücü
// ---------------------------------------------------------------------------

export interface Discrimination {
  n: number
  defaults: number
  auc: number
  gini: number
  ks: number
  /** Riskliden güvenliye sıralı ROC noktaları (FPR: temerrüde düşmeyenler, TPR: temerrüde düşenler). */
  roc: { fpr: number; tpr: number }[]
}

/** Skor yüksek = düşük risk. `defaulted` true olanlar pozitif sınıftır. */
export function discrimination(scores: readonly number[], defaulted: readonly boolean[], rocPoints: number): Discrimination {
  const n = scores.length
  const nd = defaulted.filter(Boolean).length
  const ng = n - nd
  if (nd === 0 || ng === 0) return { n, defaults: nd, auc: Number.NaN, gini: Number.NaN, ks: Number.NaN, roc: [] }

  const order = scores.map((_, i) => i).sort((a, b) => scores[a] - scores[b])
  // Ortalama sıra (eşit skorlar aynı sırayı paylaşır) → Mann–Whitney U
  let goodRankSum = 0
  for (let i = 0; i < n; ) {
    let j = i
    while (j + 1 < n && scores[order[j + 1]] === scores[order[i]]) j++
    const avgRank = (i + j) / 2 + 1
    for (let k = i; k <= j; k++) if (!defaulted[order[k]]) goodRankSum += avgRank
    i = j + 1
  }
  const auc = (goodRankSum - (ng * (ng + 1)) / 2) / (ng * nd)

  // ROC: en riskliden başlayarak birikimli oranlar
  const curve: { fpr: number; tpr: number }[] = [{ fpr: 0, tpr: 0 }]
  let tp = 0
  let fp = 0
  let ks = 0
  for (const idx of order) {
    if (defaulted[idx]) tp++
    else fp++
    const point = { fpr: fp / ng, tpr: tp / nd }
    ks = Math.max(ks, point.tpr - point.fpr)
    curve.push(point)
  }
  const step = Math.max(1, Math.floor(curve.length / Math.max(2, rocPoints - 1)))
  const roc = curve.filter((_, i) => i % step === 0 || i === curve.length - 1)
  return { n, defaults: nd, auc, gini: 2 * auc - 1, ks, roc }
}

// ---------------------------------------------------------------------------
// Kalibrasyon
// ---------------------------------------------------------------------------

const logFactorialCache: number[] = [0]
function logFactorial(k: number): number {
  for (let i = logFactorialCache.length; i <= k; i++) logFactorialCache[i] = logFactorialCache[i - 1] + Math.log(i)
  return logFactorialCache[k]
}

function binomialLogPmf(k: number, n: number, p: number): number {
  if (p <= 0) return k === 0 ? 0 : -Infinity
  if (p >= 1) return k === n ? 0 : -Infinity
  return logFactorial(n) - logFactorial(k) - logFactorial(n - k) + k * Math.log(p) + (n - k) * Math.log(1 - p)
}

/** P(X ≥ k) ve P(X ≤ k), X ~ Binom(n, p). */
export function binomialTails(k: number, n: number, p: number): { upper: number; lower: number } {
  let upper = 0
  let lower = 0
  for (let i = 0; i <= n; i++) {
    const pmf = Math.exp(binomialLogPmf(i, n, p))
    if (i >= k) upper += pmf
    if (i <= k) lower += pmf
  }
  return { upper: Math.min(1, upper), lower: Math.min(1, lower) }
}

export type CalibrationStatus = 'ok' | 'watch' | 'fail' | 'conservative' | 'empty'

export interface GradeCalibration {
  grade: CreditGrade
  count: number
  defaults: number
  /** Nottaki ortalama model PD'si (beklenen temerrüt oranı). */
  expectedRate: number
  observedRate: number
  /** P(X ≥ gözlenen temerrüt) */
  pUpper: number
  /** P(X ≤ gözlenen temerrüt) */
  pLower: number
  status: CalibrationStatus
}

export function calibrationByGrade(observations: readonly ScoredObservation[], conventions: ValidationConventions): GradeCalibration[] {
  const { warnLevel, failLevel } = conventions.binomial
  return CREDIT_GRADES.map((grade) => {
    const inGrade = observations.filter((o) => o.grade === grade && o.defaulted !== null)
    const count = inGrade.length
    if (count === 0) return { grade, count, defaults: 0, expectedRate: Number.NaN, observedRate: Number.NaN, pUpper: Number.NaN, pLower: Number.NaN, status: 'empty' as const }
    const defaults = inGrade.filter((o) => o.defaulted).length
    const expectedRate = inGrade.reduce((a, o) => a + o.pd, 0) / count
    const { upper, lower } = binomialTails(defaults, count, expectedRate)
    const status: CalibrationStatus = upper < 1 - failLevel ? 'fail' : upper < 1 - warnLevel ? 'watch' : lower < 1 - failLevel ? 'conservative' : 'ok'
    return { grade, count, defaults, expectedRate, observedRate: defaults / count, pUpper: upper, pLower: lower, status }
  })
}

// ---------------------------------------------------------------------------
// İstikrar
// ---------------------------------------------------------------------------

export type StabilityStatus = 'stable' | 'watch' | 'shift'

export interface PopulationStability {
  psi: number
  status: StabilityStatus
  buckets: { grade: CreditGrade; developmentShare: number; recentShare: number; contribution: number }[]
}

export function populationStability(
  development: readonly ScoredObservation[],
  recent: readonly ScoredObservation[],
  conventions: ValidationConventions,
): PopulationStability {
  const { stableMax, watchMax, floorShare } = conventions.psi
  const share = (list: readonly ScoredObservation[], g: CreditGrade) => (list.length ? list.filter((o) => o.grade === g).length / list.length : 0)
  const buckets = CREDIT_GRADES.map((grade) => {
    const developmentShare = share(development, grade)
    const recentShare = share(recent, grade)
    const b = Math.max(developmentShare, floorShare)
    const a = Math.max(recentShare, floorShare)
    return { grade, developmentShare, recentShare, contribution: developmentShare === 0 && recentShare === 0 ? 0 : (a - b) * Math.log(a / b) }
  })
  const psi = buckets.reduce((acc, b) => acc + b.contribution, 0)
  return { psi, status: psi < stableMax ? 'stable' : psi < watchMax ? 'watch' : 'shift', buckets }
}

// ---------------------------------------------------------------------------
// Toplu doğrulama
// ---------------------------------------------------------------------------

export interface CohortValidation {
  cohort: number
  n: number
  defaults: number
  observedRate: number
  expectedRate: number
  giniFinal: number
  giniTraditional: number
  giniAlternative: number
}

export interface ModelValidationResult {
  n: number
  defaults: number
  observedRate: number
  /** Ortalama model PD'si. */
  expectedRate: number
  final: Discrimination
  traditional: Discrimination
  alternative: Discrimination
  cohorts: CohortValidation[]
  calibration: GradeCalibration[]
  stability: PopulationStability
}

export function validateModel(
  development: readonly ValidationObservation[],
  recent: readonly ValidationObservation[],
  config: ModelConfig,
  conventions: ValidationConventions,
): ModelValidationResult {
  const dev = development.filter((o) => o.defaulted !== null).map((o) => scoreObservation(o, config))
  const now = recent.map((o) => scoreObservation(o, config))
  const flags = dev.map((o) => o.defaulted === true)
  const disc = (pick: (o: ScoredObservation) => number, list: readonly ScoredObservation[] = dev, f: readonly boolean[] = flags) =>
    discrimination(list.map(pick), f, conventions.rocPoints)
  const defaults = flags.filter(Boolean).length

  const cohorts = [...new Set(dev.map((o) => o.cohort))].sort((a, b) => a - b).map((cohort) => {
    const list = dev.filter((o) => o.cohort === cohort)
    const f = list.map((o) => o.defaulted === true)
    const d = f.filter(Boolean).length
    return {
      cohort,
      n: list.length,
      defaults: d,
      observedRate: d / list.length,
      expectedRate: list.reduce((a, o) => a + o.pd, 0) / list.length,
      giniFinal: disc((o) => o.score, list, f).gini,
      giniTraditional: disc((o) => o.traditional, list, f).gini,
      giniAlternative: disc((o) => o.alternative, list, f).gini,
    }
  })

  return {
    n: dev.length,
    defaults,
    observedRate: dev.length ? defaults / dev.length : Number.NaN,
    expectedRate: dev.length ? dev.reduce((a, o) => a + o.pd, 0) / dev.length : Number.NaN,
    final: disc((o) => o.score),
    traditional: disc((o) => o.traditional),
    alternative: disc((o) => o.alternative),
    cohorts,
    calibration: calibrationByGrade(dev, conventions),
    stability: populationStability(dev, now, conventions),
  }
}
