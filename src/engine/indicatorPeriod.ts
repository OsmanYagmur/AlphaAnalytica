/**
 * Gösterge dönem görünümü (yalnızca görüntüleme).
 *
 * Seçilen N aylık dönem için: dönem ortalaması, bir önceki eşit uzunluktaki
 * döneme göre değişim, seçili dönemi kapsayan mini grafik ve seçili döneme göre yeniden
 * hesaplanan Güçlü / Orta / Zayıf etiketi. Kredi skoru, not ve limit bu
 * hesaplamayı KULLANMAZ; motor kendi ölçüm pencereleriyle çalışmaya devam eder.
 *
 * Sezon dönemi göstergeleri (ör. okul sezonu, hasat dönemi) dönem seçiminden
 * bağımsızdır (R22): değer son 12 aydaki sezon aylarının ortalaması, değişim önceki
 * yılın aynı sezon aylarına göre, mini grafik son 12 ay.
 */

import { computeIndicatorValue, resolveSourceSeries } from './alternativeScore'
import { strengthLabel, type StrengthLabel } from './factors'
import { MONTHS_PER_YEAR, mean } from './math'
import type { AlternativeIndicatorConfig, IndicatorMeasure, ModelConfig } from './modelConfig'
import { normalize } from './normalize'
import { calendarMonth } from './seasonality'
import type { AlternativeInput } from './types'

/** Eğilimli seviye ölçümünde regresyon için gereken en az ay. */
const MIN_PROJECTION_WINDOW = 3

/**
 * Göstergenin ölçüm yöntemini seçili döneme uyarlar; etiket bu değerden hesaplanır.
 * - Ortalama → dönemin ortalaması
 * - Değişim → dönem uzunluğunda, aynı karşılaştırma aralığıyla (ör. geçen yılın aynı dönemi)
 * - Eğilimli seviye → dönem uzunluğunda regresyon (en az 3 ay)
 * - Son gözlem ve sezon dönemi ölçümleri dönemden bağımsızdır, olduğu gibi kalır.
 */
export function measureForPeriod(measure: IndicatorMeasure, periodMonths: number): IndicatorMeasure {
  switch (measure.kind) {
    case 'mean':
      return { kind: 'mean', window: periodMonths }
    case 'change':
      return { kind: 'change', window: periodMonths, lag: measure.lag }
    case 'projection':
      return { kind: 'projection', window: Math.max(periodMonths, MIN_PROJECTION_WINDOW), horizon: measure.horizon }
    case 'latest':
    case 'periodChange':
      return measure
  }
}

/** Değişimin gösterge açısından olumlu mu olumsuz mu olduğu; kırılım eğrisi monoton değilse `null`. */
function favorability(ind: AlternativeIndicatorConfig, change: number | null): boolean | null {
  if (change === null || change === 0) return null
  const scores = ind.breakpoints.map((b) => b.score)
  const rising = scores.every((s, i) => i === 0 || s >= scores[i - 1])
  const falling = scores.every((s, i) => i === 0 || s <= scores[i - 1])
  if (rising === falling) return null
  return rising ? change > 0 : change < 0
}

export interface IndicatorPeriodStats {
  periodMonths: number
  /**
   * `period`: seçili dönem ve bir önceki eşit dönem. `season`: sezon dönemi göstergesi;
   * son 12 aydaki sezon ayları ve önceki yılın aynı ayları (dönem seçiminden bağımsız).
   */
  basis: 'period' | 'season'
  /** Seçili dönemin (sezonda: son 12 aydaki sezon aylarının) ayları ('YYYY-MM'); veri yetersizse boş. */
  months: string[]
  /** Karşılaştırılan önceki dönemin ayları; veri yetersizse boş. */
  previousMonths: string[]
  /** Aylık kaynak verinin dönem ortalaması (birim: `seriesUnit`). */
  average: number | null
  previousAverage: number | null
  /** Önceki döneme göre göreli değişim (0,05 = %5). */
  change: number | null
  /** Değişim göstergenin yönüne göre olumlu mu (ör. iade oranındaki artış olumsuzdur). */
  favorable: boolean | null
  /** Mini grafik: yalnızca seçili dönemin ayları (1 ayda çizgi için bir önceki ay da eklenir); sezonda son 12 ay. */
  spark: { months: string[]; values: number[] }
  /** Seçili döneme uyarlanmış ölçümle hesaplanan değer ve 0–100 puan. */
  value: number | null
  score: number | null
  /** Seçili döneme göre Güçlü / Orta / Zayıf (sınırlar modelConfig'ten). */
  strength: StrengthLabel | null
}

/** Mini grafikte çizgi çizebilmek için gereken en az nokta. */
const MIN_SPARK_POINTS = 2

/** Bir göstergenin seçili dönem istatistikleri. Veri, firmanın 24 aylık serilerinden okunur. */
export function computeIndicatorPeriod(
  ind: AlternativeIndicatorConfig,
  input: AlternativeInput,
  periodMonths: number,
  config: ModelConfig,
): IndicatorPeriodStats {
  const seasonal = ind.measure.kind === 'periodChange'
  const empty: IndicatorPeriodStats = {
    periodMonths,
    basis: seasonal ? 'season' : 'period',
    months: [],
    previousMonths: [],
    average: null,
    previousAverage: null,
    change: null,
    favorable: null,
    spark: { months: [], values: [] },
    value: null,
    score: null,
    strength: null,
  }
  const series = periodMonths >= 1 ? resolveSourceSeries(ind.source, input) : null
  if (!series || series.length === 0) return empty

  const n = series.length
  const months = input.months.slice(input.months.length - n)
  if (ind.measure.kind === 'periodChange') return seasonStats(ind, ind.measure.calendarMonths, series, months, empty, config)
  const cur = n >= periodMonths ? series.slice(n - periodMonths) : null
  const prev = n >= 2 * periodMonths ? series.slice(n - 2 * periodMonths, n - periodMonths) : null

  const average = cur ? mean(cur) : null
  const previousAverage = prev ? mean(prev) : null
  const change =
    average !== null && previousAverage !== null && previousAverage > 0 && Number.isFinite(average / previousAverage)
      ? average / previousAverage - 1
      : null

  const sparkLength = Math.min(n, Math.max(periodMonths, MIN_SPARK_POINTS))
  const value = computeIndicatorValue(series, months, measureForPeriod(ind.measure, periodMonths))
  const score = value === null ? null : normalize(value, ind.breakpoints)

  return {
    periodMonths,
    basis: 'period',
    months: cur ? months.slice(n - periodMonths) : [],
    previousMonths: prev ? months.slice(n - 2 * periodMonths, n - periodMonths) : [],
    average,
    previousAverage,
    change,
    favorable: favorability(ind, change),
    spark: { months: months.slice(n - sparkLength), values: series.slice(n - sparkLength) },
    value,
    score,
    strength: score === null ? null : strengthLabel(score, config),
  }
}

/** Sezon dönemi göstergesi: son 12 aydaki sezon ayları, önceki 12 aydaki aynı aylarla karşılaştırılır. */
function seasonStats(
  ind: AlternativeIndicatorConfig,
  calendarMonths: readonly number[],
  series: readonly number[],
  months: readonly string[],
  empty: IndicatorPeriodStats,
  config: ModelConfig,
): IndicatorPeriodStats {
  const n = series.length
  if (n < MONTHS_PER_YEAR) return empty
  const selected = new Set(calendarMonths)
  const seasonIndices = (from: number, to: number) => {
    const out: number[] = []
    for (let i = Math.max(0, from); i < to; i++) if (selected.has(calendarMonth(months[i]))) out.push(i)
    return out
  }
  const cur = seasonIndices(n - MONTHS_PER_YEAR, n)
  const prev = n >= 2 * MONTHS_PER_YEAR ? seasonIndices(n - 2 * MONTHS_PER_YEAR, n - MONTHS_PER_YEAR) : []
  const average = cur.length > 0 ? mean(cur.map((i) => series[i])) : null
  const previousAverage = prev.length > 0 ? mean(prev.map((i) => series[i])) : null
  const change =
    average !== null && previousAverage !== null && previousAverage > 0 && Number.isFinite(average / previousAverage)
      ? average / previousAverage - 1
      : null
  const value = computeIndicatorValue(series, months, ind.measure)
  const score = value === null ? null : normalize(value, ind.breakpoints)
  return {
    ...empty,
    months: cur.map((i) => months[i]),
    previousMonths: prev.map((i) => months[i]),
    average,
    previousAverage,
    change,
    favorable: favorability(ind, change),
    spark: { months: months.slice(n - MONTHS_PER_YEAR), values: series.slice(n - MONTHS_PER_YEAR) },
    value,
    score,
    strength: score === null ? null : strengthLabel(score, config),
  }
}
