import type { Firm } from '../../data'
import type { FirmEvaluation } from '../../engine/evaluate'
import { computeScoreFactors, type ScoreFactor } from '../../engine/factors'
import type { AlternativeIndicatorConfig, ModelConfig } from '../../engine/modelConfig'
import { formatIndicatorValue } from '../../lib/format'

/** Skoru en çok yükselten ve düşüren faktörler; gösterge faktörlerinde ölçülen değer cümleye eklenir. */
export function scoreFactorTexts(firm: Firm, evaluation: FirmEvaluation, config: ModelConfig): { positive: ScoreFactor[]; negative: ScoreFactor[] } {
  const { positive, negative } = computeScoreFactors(evaluation, config)
  const indicators = config.sectors[firm.sectorId].indicators as Record<string, AlternativeIndicatorConfig>
  const withValue = (list: ScoreFactor[]) =>
    list.map((f) => {
      if (f.kind !== 'indicator') return f
      const value = evaluation.alternative.indicators[f.id]?.value ?? null
      return { ...f, text: `${f.text.replace(/\.$/, '')} (${formatIndicatorValue(value, indicators[f.id].unit)}).` }
    })
  return { positive: withValue(positive), negative: withValue(negative) }
}
