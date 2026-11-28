/**
 * Yüklenen mizan ve beyannameden motorun değerlendirebileceği başvuru kaydı (R28).
 * Alternatif veri ve KKB yoktur; motor bunları "eksik veri" olarak ele alır:
 * veri kapsama düzeltmesiyle alternatif skor nötr değere çekilir, KKB adımları atlanır.
 */

import { DEMO_DATE } from '../data/generators'
import type { Firm, FirmSegment, ImportInfo } from '../data/types'
import { sumAccountGroup, ACCOUNT_GROUPS } from '../engine/financials'
import type { SectorId } from '../engine/modelConfig'
import type { TaxReturn, TrialBalanceLine } from '../engine/types'

export interface ApplicationForm {
  name: string
  vkn: string
  city: string
  sectorId: SectorId
  foundedYear: number
  employees: number
  fiscalYear: number
  requestedAmount: number
  /** Dönem amortisman gideri (TL). */
  depreciation: number
  /** Önümüzdeki 12 ayda ödenecek vadeli kredi anaparası (TL). */
  annualDebtService: number
  bouncedCheque: boolean
  taxOrSgkDebt: boolean
}

export function segmentFromEmployees(employees: number): FirmSegment {
  if (employees < 10) return 'micro'
  if (employees < 50) return 'small'
  if (employees < 250) return 'medium'
  return 'large'
}

/** Mizandan öneriler: 796 Amortisman ve Tükenme Payları (7/B kullanılıyorsa) ve 303 UVKKAT bakiyesi. */
export function suggestSupplement(lines: readonly TrialBalanceLine[]): { depreciation: number | null; annualDebtService: number } {
  const line796 = lines.find((l) => l.code === '796')
  const depreciation = line796 ? Math.max(0, line796.debit - line796.credit) : null
  const annualDebtService = Math.max(0, sumAccountGroup(lines, { ranges: [[303, 303]], side: 'credit' }))
  return { depreciation, annualDebtService }
}

/** Mizan net satışı (600–612). */
export function mizanNetSales(lines: readonly TrialBalanceLine[]): number {
  return sumAccountGroup(lines, ACCOUNT_GROUPS.netSales)
}

export function buildImportedFirm(
  id: string,
  form: ApplicationForm,
  trialBalance: TrialBalanceLine[],
  taxReturn: TaxReturn,
  info: ImportInfo,
): Firm {
  return {
    id,
    name: form.name.trim(),
    vkn: form.vkn.trim(),
    city: form.city.trim(),
    foundedYear: form.foundedYear,
    employees: form.employees,
    segment: segmentFromEmployees(form.employees),
    fiscalYear: form.fiscalYear,
    requestedAmount: form.requestedAmount,
    applicationDate: DEMO_DATE,
    sectorId: form.sectorId,
    traditional: {
      trialBalance,
      taxReturn,
      supplement: { depreciation: form.depreciation, annualDebtService: form.annualDebtService },
    },
    alternative: { months: [], revenue: [], series: {} },
    riskFlags: { bouncedCheque: form.bouncedCheque, taxOrSgkDebt: form.taxOrSgkDebt },
    imported: info,
  }
}
