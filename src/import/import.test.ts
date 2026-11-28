import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FIRMS } from '../data'
import { evaluateFirm } from '../engine/evaluate'
import { deriveFinancialStatement } from '../engine/financials'
import { createDefaultModelConfig } from '../engine/modelConfig'
import { buildImportedFirm, mizanNetSales, suggestSupplement } from './buildFirm'
import { parseKvbLines } from './kvb'
import { consolidate, parseAccountCode, parseMizanPdf, parseMizanTable, type Cell, type TextLine } from './mizan'
import { groupTextItems, parseCsv } from './readers'
import { fold, parseAmount } from './text'

const ROOT = join(__dirname, '..', '..')

async function pdfLines(path: string): Promise<TextLine[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const task = pdfjs.getDocument({ data: new Uint8Array(readFileSync(path)), verbosity: 0 })
  const doc = await task.promise
  const pages = []
  for (let p = 1; p <= doc.numPages; p++) {
    const content = await (await doc.getPage(p)).getTextContent()
    pages.push({ items: content.items.filter((i) => 'str' in i) as { str: string; transform: number[]; width: number }[] })
  }
  await task.destroy()
  return groupTextItems(pages)
}

describe('tutar ve metin yardımcıları', () => {
  it('Türkçe ve İngilizce tutar yazımlarını okur', () => {
    expect(parseAmount('2.328.297,28')).toBe(2328297.28)
    expect(parseAmount('1,234,567.89')).toBe(1234567.89)
    expect(parseAmount('(41.217,82)')).toBe(-41217.82)
    expect(parseAmount('-500,5')).toBe(-500.5)
    expect(parseAmount('1.000.000')).toBe(1000000)
    expect(parseAmount('12.5')).toBe(12.5)
    expect(parseAmount('0,00')).toBe(0)
    expect(parseAmount('1.234 TL')).toBe(1234)
    expect(parseAmount('Kasa')).toBeNull()
    expect(parseAmount('')).toBeNull()
    expect(parseAmount(1520.4)).toBe(1520.4)
  })

  it('Türkçe karakterleri sadeleştirir', () => {
    expect(fold('BORÇ BAKİYE')).toBe('borc bakiye')
    expect(fold('Kurumlar Vergisi Matrahı')).toBe('kurumlar vergisi matrahi')
    expect(fold('Ödenmesi Gereken   Kurumlar Vergisi')).toBe('odenmesi gereken kurumlar vergisi')
  })

  it('hesap kodlarını ana hesap ve alt hesap düzeyine ayırır', () => {
    expect(parseAccountCode('100')).toEqual({ main: '100', depth: 1, code: '100' })
    expect(parseAccountCode('102.01')).toEqual({ main: '102', depth: 2, code: '102.01' })
    expect(parseAccountCode('120.01.001')).toEqual({ main: '120', depth: 3, code: '120.01.001' })
    expect(parseAccountCode('12001')?.main).toBe('120')
    expect(parseAccountCode('10')).toBeNull()
    expect(parseAccountCode('Kasa')).toBeNull()
  })
})

describe('alt hesapların toplanması', () => {
  it('ana hesap satırı varsa alt hesaplar tekrar sayılmaz', () => {
    const { lines, subAccountCount } = consolidate([
      { code: '102', name: 'Bankalar', debitBalance: 300, creditBalance: 0 },
      { code: '102.01', name: 'Banka A', debitBalance: 100, creditBalance: 0 },
      { code: '102.02', name: 'Banka B', debitBalance: 200, creditBalance: 0 },
    ])
    expect(lines).toEqual([{ code: '102', name: 'Bankalar', debit: 300, credit: 0 }])
    expect(subAccountCount).toBe(2)
  })

  it('ana hesap satırı yoksa en üst alt hesap düzeyi toplanır', () => {
    const { lines } = consolidate([
      { code: '120.01', name: 'Müşteri grubu 1', debitBalance: 100 },
      { code: '120.01.001', name: 'Müşteri X', debitBalance: 60 },
      { code: '120.01.002', name: 'Müşteri Y', debitBalance: 40 },
      { code: '120.02', name: 'Müşteri grubu 2', debitBalance: 50 },
      { code: '320.01', name: 'Satıcı', creditBalance: 80 },
    ])
    expect(lines.find((l) => l.code === '120')).toMatchObject({ debit: 150, credit: 0, name: 'Alıcılar' })
    expect(lines.find((l) => l.code === '320')).toMatchObject({ debit: 0, credit: 80, name: 'Satıcılar' })
  })

  it('bakiye sütunu yoksa bakiye borç − alacak toplamından hesaplanır', () => {
    const { lines } = consolidate([{ code: '257', name: 'Birikmiş Amortismanlar', debitTotal: 73205.28, creditTotal: 686037.02 }])
    expect(lines[0]).toMatchObject({ debit: 0, credit: 612831.74, debitTotal: 73205.28, creditTotal: 686037.02 })
  })
})

describe('mizan PDF okuyucu (docs/mizanlar)', () => {
  const dir = join(ROOT, 'docs', 'mizanlar')
  const files = readdirSync(dir).filter((f) => /^\d{2}_.+\.pdf$/.test(f) && !f.startsWith('00_'))

  it('16 firmanın PDF mizanı var', () => {
    expect(files).toHaveLength(FIRMS.length)
  })

  it.each(files)('%s: mizan kuruşu kuruşuna demo verisiyle aynı okunur', async (file) => {
    const parsed = parseMizanPdf(await pdfLines(join(dir, file)))
    expect(parsed.errors).toEqual([])
    const firm = FIRMS.find((f) => f.vkn === parsed.meta.vkn)
    expect(firm, `VKN okunamadı: ${file}`).toBeDefined()
    expect(parsed.meta.fiscalYear).toBe(firm!.fiscalYear)
    expect(parsed.meta.closing).toBe('pre')
    expect(parsed.imbalanceRatio).toBeLessThan(1e-9)

    const expected = new Map<string, number>()
    for (const l of firm!.traditional.trialBalance) {
      const main = l.code.slice(0, 3)
      expected.set(main, Math.round(((expected.get(main) ?? 0) + l.debit - l.credit) * 100))
    }
    const got = new Map(parsed.lines.map((l) => [l.code, Math.round((l.debit - l.credit) * 100)]))
    for (const [code, net] of expected) {
      if (net === 0 && !got.has(code)) continue
      expect(got.get(code), `${file} · ${code}`).toBe(net)
    }

    // Aynı finansal tablo
    const a = deriveFinancialStatement(parsed.lines, firm!.traditional.supplement)
    const b = deriveFinancialStatement(firm!.traditional.trialBalance, firm!.traditional.supplement)
    expect(a.netSales).toBeCloseTo(b.netSales, 2)
    expect(a.equity).toBeCloseTo(b.equity, 2)
    expect(a.totalAssets).toBeCloseTo(b.totalAssets, 2)
  })
})

describe('mizan tablo okuyucu (Excel / CSV)', () => {
  const header = ['Hesap Kodu', 'Hesap Adı', 'Borç', 'Alacak', 'Borç Bakiye', 'Alacak Bakiye']

  it('başlık satırını bulur, grup ve toplam satırlarını atlar', () => {
    const rows: Cell[][] = [
      ['ÖRNEK TİCARET LTD. ŞTİ.'],
      ['Vergi No: 1234567890', '', 'Dönem: 01.01.2025 - 31.12.2025'],
      header,
      ['1', 'DÖNEN VARLIKLAR'],
      ['100', 'Kasa', 1500, 500, 1000, 0],
      ['153', 'Ticari Mallar', 4000, 1000, 3000, 0],
      ['320', 'Satıcılar', 1000, 2500, 0, 1500],
      ['500', 'Sermaye', 0, 1000, 0, 1000],
      ['600', 'Yurtiçi Satışlar', 0, 10000, 0, 10000],
      ['621', 'Satılan Ticari Mallar Maliyeti', 8500, 0, 8500, 0],
      ['', 'GENEL TOPLAM', 15000, 15000, 12500, 12500],
    ]
    const parsed = parseMizanTable(rows, 'xlsx')
    expect(parsed.errors).toEqual([])
    expect(parsed.lines.map((l) => l.code)).toEqual(['100', '153', '320', '500', '600', '621'])
    expect(parsed.meta).toMatchObject({ vkn: '1234567890', fiscalYear: 2025, firmName: 'ÖRNEK TİCARET LTD. ŞTİ.' })
    expect(parsed.totals).toEqual({ debit: 12500, credit: 12500 })
  })

  it('iki satırlı başlıkta ikinci Borç/Alacak çifti bakiye sayılır', () => {
    const rows: Cell[][] = [
      ['', '', 'Toplam', '', 'Bakiye', ''],
      ['Hesap Kodu', 'Hesap Adı', 'Borç', 'Alacak', 'Borç', 'Alacak'],
      ['100 ', 'Kasa', '1.500,00', '500,00', '1.000,00', ''],
      ['600', 'Yurtiçi Satışlar', '', '10.000,00', '', '10.000,00'],
    ]
    const parsed = parseMizanTable(rows, 'csv')
    expect(parsed.lines.find((l) => l.code === '100')).toMatchObject({ debit: 1000, credit: 0 })
    expect(parsed.lines.find((l) => l.code === '600')).toMatchObject({ debit: 0, credit: 10000 })
  })

  it('tek bakiye sütunu ve B/A göstergesi', () => {
    const rows: Cell[][] = [
      ['Hesap Kodu', 'Hesap Adı', 'Bakiye', 'B/A'],
      ['100', 'Kasa', '2.500,00', 'B'],
      ['320', 'Satıcılar', '1.200,00', 'A'],
    ]
    const parsed = parseMizanTable(rows, 'csv')
    expect(parsed.lines.find((l) => l.code === '100')).toMatchObject({ debit: 2500, credit: 0 })
    expect(parsed.lines.find((l) => l.code === '320')).toMatchObject({ debit: 0, credit: 1200 })
  })

  it('CSV ayracını bulur ve tırnaklı alanları okur', () => {
    const rows = parseCsv('Hesap Kodu;Hesap Adı;Borç;Alacak\n100;"Kasa; merkez";1.000,00;250,50\r\n600;Yurtiçi Satışlar;;5.000,00\n')
    expect(rows[1]).toEqual(['100', 'Kasa; merkez', '1.000,00', '250,50'])
    const parsed = parseMizanTable(rows, 'csv')
    expect(parsed.lines.find((l) => l.code === '100')).toMatchObject({ debit: 749.5, credit: 0 })
  })

  it('kapanış sonrası mizanı reddeder', () => {
    const parsed = parseMizanTable(
      [header, ['100', 'Kasa', 1000, 0, 1000, 0], ['500', 'Sermaye', 0, 800, 0, 800], ['590', 'Dönem Net Kârı', 0, 200, 0, 200]],
      'xlsx',
    )
    expect(parsed.errors.join(' ')).toMatch(/kapanış sonrası/)
  })
})

describe('kurumlar vergisi beyannamesi okuyucu', () => {
  const line = (y: number, ...parts: [number, string][]): TextLine => ({
    page: 1,
    y,
    items: parts.map(([x, str]) => ({ x0: x, x1: x + str.length * 5, str })),
  })

  it('matrah, hesaplanan vergi ve net satışları etiketlerinden bulur', () => {
    const lines = [
      line(800, [40, 'KURUMLAR VERGİSİ BEYANNAMESİ']),
      line(780, [40, 'Vergi Kimlik Numarası'], [300, '4810275536']),
      line(770, [40, 'Ticaret Unvanı'], [300, 'ÖRNEK YAPI MARKET LTD. ŞTİ.']),
      line(760, [40, 'Hesap Dönemi Yılı'], [300, '2025']),
      line(700, [40, 'Ticari Bilanço Kârı'], [420, '1.284.560,40']),
      line(690, [40, 'Kanunen Kabul Edilmeyen Giderler'], [420, '18.230,00']),
      line(680, [40, 'Kurumlar Vergisi Matrahı'], [420, '1.302.790,40']),
      line(670, [40, 'Hesaplanan Kurumlar Vergisi'], [420, '325.697,60']),
      line(500, [40, 'GELİR TABLOSU'], [300, 'Önceki Dönem'], [420, 'Cari Dönem']),
      line(480, [40, 'C. NET SATIŞLAR'], [300, '21.004.115,10'], [420, '28.350.640,25']),
    ]
    const r = parseKvbLines(lines, 28_350_000)
    expect(r.values).toEqual({ commercialProfit: 1284560.4, taxBase: 1302790.4, taxPaid: 325697.6, netSales: 28350640.25 })
    expect(r.meta).toEqual({ vkn: '4810275536', fiscalYear: 2025, firmName: 'ÖRNEK YAPI MARKET LTD. ŞTİ.' })
  })

  it('zarar beyanında matrah negatif, vergi sıfırdır', () => {
    const r = parseKvbLines([line(700, [40, 'Ticari Bilanço Zararı'], [420, '245.000,00']), line(690, [40, 'Mali Zarar'], [420, '230.500,00'])])
    expect(r.values.taxBase).toBe(-230500)
    expect(r.values.commercialProfit).toBe(-245000)
    expect(r.values.taxPaid).toBe(0)
  })
})

describe('örnek dosyalar (public/ornekler)', () => {
  it('örnek Excel mizanı ve beyanname okunur, başvuru motorla değerlendirilir', async () => {
    const { readSheet } = await import('read-excel-file/universal')
    const xlsx = readFileSync(join(ROOT, 'public', 'ornekler', 'ornek-mizan-2025.xlsx'))
    const rows = (await readSheet(xlsx.buffer.slice(xlsx.byteOffset, xlsx.byteOffset + xlsx.byteLength))) as Cell[][]
    const mizan = parseMizanTable(rows, 'xlsx')
    expect(mizan.errors).toEqual([])
    expect(mizan.imbalanceRatio).toBeLessThan(1e-9)
    expect(mizan.subAccountCount).toBeGreaterThan(0)

    const kvb = parseKvbLines(await pdfLines(join(ROOT, 'public', 'ornekler', 'ornek-kurumlar-vergisi-beyannamesi-2025.pdf')), mizanNetSales(mizan.lines))
    expect(kvb.values.netSales).toBeGreaterThan(0)
    expect(kvb.values.taxBase).toBeGreaterThan(0)
    expect(kvb.values.taxPaid).toBeGreaterThan(0)
    expect(kvb.meta.vkn).toBe(mizan.meta.vkn)
    expect(Math.abs(kvb.values.netSales! - mizanNetSales(mizan.lines)) / kvb.values.netSales!).toBeLessThan(0.05)

    const sup = suggestSupplement(mizan.lines)
    const firm = buildImportedFirm(
      'yuklenen-test',
      {
        name: mizan.meta.firmName ?? 'Örnek',
        vkn: mizan.meta.vkn ?? '',
        city: 'Ankara',
        sectorId: 'buildingMaterials',
        foundedYear: 2016,
        employees: 22,
        fiscalYear: mizan.meta.fiscalYear ?? 2025,
        requestedAmount: 2_000_000,
        depreciation: sup.depreciation ?? 0,
        annualDebtService: sup.annualDebtService,
        bouncedCheque: false,
        taxOrSgkDebt: false,
      },
      mizan.lines,
      { netSales: kvb.values.netSales!, taxBase: kvb.values.taxBase!, taxPaid: kvb.values.taxPaid! },
      { mizanFile: 'ornek-mizan-2025.xlsx', kvbFile: 'ornek.pdf', kvbSource: 'file', importedAt: '2026-09-29T10:00:00+03:00', rowCount: mizan.rowCount, accountCount: mizan.lines.length, warnings: [] },
    )
    const ev = evaluateFirm(firm, createDefaultModelConfig())
    // Alternatif veri ve KKB yok: alternatif skor nötr, KKB adımı atlanır
    expect(ev.alternative.coverage).toBe(0)
    expect(ev.alternative.score).toBe(50)
    expect(ev.alternative.seasonalFit.available).toBe(false)
    expect(ev.alternative.trend.available).toBe(false)
    expect(ev.kkb).toBeNull()
    expect(ev.earlyWarnings.watch.map((w) => w.id)).not.toContain('scoreDivergence')
    expect(ev.traditional.score).toBeGreaterThan(0)
    expect(Number.isFinite(ev.score)).toBe(true)
    expect(ev.limit.limit).toBeGreaterThanOrEqual(0)
  })
})
