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
import { returnKindLabel, type ParsedKvb, type ReturnIncomeStatement } from './kvb'
import type { ParsedMizan } from './mizan'
import { roundKurus } from './text'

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
  /** Mizanın kapsadığı ay sayısı (ara dönemde gelir tablosu yıllıklandırılır). */
  periodMonths: number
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
      supplement: {
        depreciation: form.depreciation,
        annualDebtService: form.annualDebtService,
        ...(form.periodMonths < 12 ? { periodMonths: form.periodMonths } : {}),
      },
    },
    alternative: { months: [], revenue: [], series: {} },
    riskFlags: { bouncedCheque: form.bouncedCheque, taxOrSgkDebt: form.taxOrSgkDebt },
    imported: info,
  }
}

// ---------------------------------------------------------------------------
// Mizan + beyanname birleştirme (R29)
// ---------------------------------------------------------------------------

export type IncomeSource = 'mizan' | 'return' | 'movements'

export interface ResolvedTrialBalance {
  /** Motora verilecek mizan satırları. */
  lines: TrialBalanceLine[]
  incomeSource: IncomeSource
  warnings: string[]
  errors: string[]
}

const between = (code: string, lo: number, hi: number) => {
  const n = Number(code)
  return n >= lo && n <= hi
}

/** Gelir tablosu hesaplarının doğal yönü: gelirler alacak, giderler ve indirimler borç. */
function creditNatural(code: string): boolean {
  return between(code, 600, 602) || between(code, 640, 649) || between(code, 670, 679)
}

/** Beyanname ekindeki gelir tablosundan Tek Düzen gelir tablosu hesapları. */
function linesFromReturn(is: ReturnIncomeStatement, label: string): TrialBalanceLine[] {
  const row = (code: string, name: string, amount: number | undefined, side: 'debit' | 'credit'): TrialBalanceLine | null =>
    amount && amount > 0 ? { code, name: `${name} (${label})`, debit: side === 'debit' ? roundKurus(amount) : 0, credit: side === 'credit' ? roundKurus(amount) : 0 } : null
  return [
    row('600', 'Net Satışlar', is.netSales, 'credit'),
    row('620', 'Satışların Maliyeti', is.costOfSales, 'debit'),
    row('632', 'Faaliyet Giderleri', is.operatingExpenses, 'debit'),
    row('649', 'Diğer Olağan Gelir ve Kârlar', is.otherIncome, 'credit'),
    row('659', 'Diğer Olağan Gider ve Zararlar', is.otherExpense, 'debit'),
    row('660', 'Finansman Giderleri', is.financeExpense, 'debit'),
    row('679', 'Olağandışı Gelir ve Kârlar', is.extraordinaryIncome, 'credit'),
    row('689', 'Olağandışı Gider ve Zararlar', is.extraordinaryExpense, 'debit'),
    row('691', 'Dönem Kârı Vergi Karşılığı', is.taxProvision, 'debit'),
  ].filter((l): l is TrialBalanceLine => l !== null)
}

function preTaxProfitOf(lines: readonly TrialBalanceLine[]): number {
  let total = 0
  for (const l of lines) {
    if (between(l.code, 600, 689) || between(l.code, 780, 781)) total += l.credit - l.debit
  }
  return total
}

/** 590/591 bakiyesini 570 Geçmiş Yıllar Kârları veya 580 Geçmiş Yıllar Zararları'na aktarır. */
function moveToRetained(lines: readonly TrialBalanceLine[], net: number): TrialBalanceLine[] {
  const rest = lines.filter((l) => l.code !== '590' && l.code !== '591')
  if (Math.abs(net) < 0.01) return rest
  const code = net > 0 ? '570' : '580'
  const existing = rest.find((l) => l.code === code)
  const add = (l: TrialBalanceLine): TrialBalanceLine => {
    const balance = l.credit - l.debit + net
    return { ...l, debit: roundKurus(Math.max(0, -balance)), credit: roundKurus(Math.max(0, balance)) }
  }
  if (existing) return rest.map((l) => (l === existing ? add(l) : l))
  const created = add({ code, name: net > 0 ? 'Geçmiş Yıllar Kârları' : 'Geçmiş Yıllar Zararları (−)', debit: 0, credit: 0 })
  return [...rest, created].sort((a, b) => a.code.localeCompare(b.code))
}

const tl = (v: number) => v.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/**
 * Mizanı motor girdisine çevirir. Gelir tablosu hesapları kapanışla sıfırlanmışsa
 * (yıl sonu mizanı) gelir tablosu önce beyanname ekinden, yoksa hesapların hareket
 * toplamlarından kurulur. Dönem, yıl ve VKN uyumu kontrol edilir.
 */
export function resolveTrialBalance(mizan: ParsedMizan, kvb?: ParsedKvb | null): ResolvedTrialBalance {
  const warnings: string[] = []
  const errors: string[] = []
  let lines = mizan.lines
  let incomeSource: IncomeSource = 'mizan'

  if (mizan.income === 'open') {
    // Gelir tablosu açıkken 590/591'de duran tutar önceki yılın sonucudur (henüz 570/580'e aktarılmamış).
    // Motor 590/591 varsa dönem kârını kapatılmış sayar; cari dönem kârı özkaynakta kaybolmasın diye
    // önceki yıl sonucu geçmiş yıllar kâr/zararına alınır.
    const prior = lines.filter((l) => l.code === '590' || l.code === '591')
    const priorNet = prior.reduce((a, l) => a + l.credit - l.debit, 0)
    if (prior.length > 0) {
      lines = moveToRetained(lines, priorNet)
      if (Math.abs(priorNet) >= 0.01) {
        warnings.push(
          `Gelir tablosu hesapları açıkken 590/591'de ${tl(Math.abs(priorNet))} ₺ önceki yıl ${priorNet >= 0 ? 'kârı' : 'zararı'} duruyor; özkaynakta geçmiş yıllar ${priorNet >= 0 ? 'kârı' : 'zararı'} olarak alındı, bu dönemin kârı ayrıca eklendi.`,
        )
      }
    }
  } else {
    const label = kvb ? returnKindLabel(kvb).toLocaleLowerCase('tr-TR') : ''
    if (kvb?.income.netSales && kvb.income.netSales > 0) {
      const synthetic = linesFromReturn(kvb.income, 'beyanname')
      lines = [...mizan.lines.filter((l) => !(between(l.code, 600, 689) || l.code === '691' || between(l.code, 780, 781))), ...synthetic].sort((a, b) =>
        a.code.localeCompare(b.code),
      )
      incomeSource = 'return'
      warnings.push(`Mizanda gelir tablosu kapatılmış; gelir ve giderler ${label} ekindeki gelir tablosundan alındı. Bu yüzden mizan ile beyanname satışlarının karşılaştırması bağımsız bir kontrol değildir.`)
      if (kvb.income.preTaxProfit !== undefined && Math.abs(preTaxProfitOf(synthetic) - kvb.income.preTaxProfit) > 1) {
        warnings.push(`Beyanname gelir tablosu kalemlerinin toplamı dönem kârıyla tutmuyor (${tl(preTaxProfitOf(synthetic))} ₺ / ${tl(kvb.income.preTaxProfit)} ₺); okunamayan bir kalem olabilir.`)
      }
    } else if (mizan.income === 'closed') {
      lines = mizan.lines.map((l) => {
        if (!(between(l.code, 600, 689) || l.code === '691') || l.debit !== 0 || l.credit !== 0) return l
        return creditNatural(l.code) ? { ...l, credit: l.creditTotal ?? 0, debit: 0 } : { ...l, debit: l.debitTotal ?? 0, credit: 0 }
      })
      incomeSource = 'movements'
      warnings.push('Mizanda gelir tablosu kapatılmış ve beyanname gelir tablosu yok; gelir ve giderler hesapların hareket toplamlarından yaklaşık olarak kuruldu. Kesin değerler için beyannameyi yükleyin.')
      const result690 = mizan.lines.find((l) => l.code === '690')
      if (result690) {
        const reported = result690.credit - result690.debit
        const built = preTaxProfitOf(lines)
        if (Math.abs(built - reported) > Math.max(1, Math.abs(reported) * 0.02)) {
          warnings.push(`Hareket toplamlarından kurulan dönem kârı (${tl(built)} ₺) 690 hesabındaki tutardan (${tl(reported)} ₺) farklı; gelir tablosu yaklaşık kabul edilmelidir.`)
        }
      }
    } else {
      errors.push('Mizanda gelir tablosu hesapları yok (kapanış sonrası). Gelir tablosunu içeren beyannameyi (kurumlar veya geçici vergi) yükleyin ya da kapanış öncesi mizan kullanın.')
    }
  }

  if (sumAccountGroup(lines, ACCOUNT_GROUPS.netSales) <= 0 && errors.length === 0) errors.push('Net satış (600–612) bulunamadı.')

  if (kvb) {
    const m = mizan.meta
    if (kvb.periodMonths && m.periodMonths && kvb.periodMonths !== m.periodMonths) {
      warnings.push(`Beyanname ${kvb.periodMonths} aylık, mizan ${m.periodMonths} aylık dönemi kapsıyor. Aynı döneme ait beyannameyi yükleyin; aksi halde mizan–beyanname karşılaştırması yanıltıcı olur.`)
    }
    if (kvb.meta.fiscalYear && m.fiscalYear && kvb.meta.fiscalYear !== m.fiscalYear) {
      warnings.push(`Beyanname ${kvb.meta.fiscalYear}, mizan ${m.fiscalYear} yılına ait.`)
    }
    if (kvb.meta.vkn && m.vkn && kvb.meta.vkn !== m.vkn) warnings.push('Beyannamedeki VKN mizandakiyle aynı değil.')
  }
  return { lines, incomeSource, warnings, errors }
}

