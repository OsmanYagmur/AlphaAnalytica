/**
 * Kredi Teklif Özeti (R24) yardımcıları: belge numarası ve sistem önerisi ↔ tahsis kararı
 * şart karşılaştırması. Yalnızca sonuç ve şartlar gösterilir; formül, ağırlık veya eşik içermez.
 */

import type { CreditTerms } from '../../engine/collateral'
import type { Firm } from '../../data'
import { formatPercent, formatTL } from '../../lib/format'
import type { TermsSummary } from './TermsView'

/** Başvuru tarihi ve VKN'den türeyen kalıcı belge numarası (ör. KT-20260921-8391). */
export function memoDocumentNo(firm: Pick<Firm, 'applicationDate' | 'vkn'>): string {
  return `KT-${firm.applicationDate.slice(0, 10).replaceAll('-', '')}-${firm.vkn.slice(-4)}`
}

/** Motorun kredi şartlarını gösterim özetine çevirir (sistem önerisi). */
export function summarizeSystemTerms(terms: CreditTerms): TermsSummary {
  return {
    limit: terms.limit,
    products: terms.products,
    collateral: terms.collateral,
    tenorMonths: terms.tenor.months,
    revolving: terms.tenor.revolving,
    referenceRate: terms.pricing.referenceRate,
    spreadBp: terms.pricing.spreadBp,
  }
}

export type TermsGroup = 'limit' | 'products' | 'collateral' | 'tenor'

export interface TermsRow {
  key: string
  group: TermsGroup
  label: string
  /** Sistem önerisindeki değer; öneri yoksa null. */
  system: string | null
  /** Tahsis kararındaki değer; karar yoksa (bekleyen veya red) null. */
  final: string | null
  /** Karar sistem önerisinden farklı mı. */
  changed: boolean
}

type Cell = { key: string; group: TermsGroup; label: string; text: string }

function cells(t: TermsSummary): Cell[] {
  const c = t.collateral
  return [
    { key: 'limit', group: 'limit', label: 'Limit', text: formatTL(t.limit) },
    ...t.products.map((p) => ({ key: `product:${p.product}`, group: 'products' as const, label: p.label, text: `${formatTL(p.amount)} (${formatPercent(p.share, 0)})` })),
    { key: 'collateralType', group: 'collateral', label: 'Teminat türü', text: c.typeLabel },
    { key: 'collateralRatio', group: 'collateral', label: 'Teminat oranı', text: formatPercent(c.ratio, 0) },
    { key: 'mortgage', group: 'collateral', label: 'İpotek tutarı', text: c.mortgageRequired ? formatTL(c.mortgageAmount) : 'Gerekmiyor' },
    { key: 'appraisal', group: 'collateral', label: 'Gerekli ekspertiz değeri', text: c.mortgageRequired ? formatTL(c.requiredAppraisalValue) : '—' },
    { key: 'tenor', group: 'tenor', label: 'Vade', text: `${t.tenorMonths} ay${t.revolving ? ' · rotatif' : ''}` },
    { key: 'pricing', group: 'tenor', label: 'Fiyatlama bandı', text: `${t.referenceRate} + ${t.spreadBp} bp` },
  ]
}

const GROUP_ORDER: TermsGroup[] = ['limit', 'products', 'collateral', 'tenor']

/**
 * Şart satırları: sistem önerisi ve (varsa) tahsis kararı yan yana. Ürünler iki taraftaki
 * ürünlerin birleşimidir; bir tarafta olmayan ürün o sütunda boş kalır.
 */
export function compareTerms(system: TermsSummary | null, final: TermsSummary | null): TermsRow[] {
  const sys = system ? cells(system) : []
  const fin = final ? cells(final) : []
  const keys: Cell[] = []
  for (const c of [...sys, ...fin]) if (!keys.some((k) => k.key === c.key)) keys.push(c)
  keys.sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group))
  return keys.map(({ key, group, label }) => {
    const s = sys.find((c) => c.key === key)?.text ?? null
    const f = fin.find((c) => c.key === key)?.text ?? null
    return { key, group, label, system: s, final: f, changed: final !== null && f !== s }
  })
}
