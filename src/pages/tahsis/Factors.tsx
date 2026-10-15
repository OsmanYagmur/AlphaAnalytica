import { TrendingDown, TrendingUp } from 'lucide-react'
import { Card } from '../../components/ui'
import type { FirmEvaluation } from '../../engine/evaluate'
import type { ScoreFactor } from '../../engine/factors'
import type { ModelConfig } from '../../engine/modelConfig'
import type { Firm } from '../../data'
import { scoreFactorTexts } from './factorTexts'

function FactorList({ items, tone, empty }: { items: ScoreFactor[]; tone: 'positive' | 'negative'; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-muted">{empty}</p>
  return (
    <ol className="space-y-2.5">
      {items.map((f, i) => (
        <li key={f.id} className="flex gap-3">
          <span
            className={`num mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-[0.6875rem] font-semibold ${
              tone === 'positive' ? 'bg-positive-soft text-positive' : 'bg-negative-soft text-negative'
            }`}
          >
            {i + 1}
          </span>
          <span className="text-sm leading-relaxed text-ink">{f.text}</span>
        </li>
      ))}
    </ol>
  )
}

export function Factors({ firm, evaluation, config }: { firm: Firm; evaluation: FirmEvaluation; config: ModelConfig }) {
  const { positive, negative } = scoreFactorTexts(firm, evaluation, config)

  return (
    <Card title="Skoru etkileyen faktörler">
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-[0.8125rem] font-semibold text-positive">
            <TrendingUp size={16} />
            Skoru en çok yükselten faktörler
          </h3>
          <FactorList items={positive} tone="positive" empty="Skoru belirgin şekilde yükselten faktör yok." />
        </div>
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-[0.8125rem] font-semibold text-negative">
            <TrendingDown size={16} />
            Skoru en çok düşüren faktörler
          </h3>
          <FactorList items={negative} tone="negative" empty="Skoru belirgin şekilde düşüren faktör yok." />
        </div>
      </div>
    </Card>
  )
}
