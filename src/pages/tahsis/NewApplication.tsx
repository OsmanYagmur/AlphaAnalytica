import { AlertOctagon, ArrowLeft, CheckCircle2, Download, FileSpreadsheet, FileText, Lock, Upload } from 'lucide-react'
import { useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { AppShell } from '../../components/AppShell'
import { Badge, Button, Card, DataRow, Field, cx, inputClass } from '../../components/ui'
import { FISCAL_YEAR, SEGMENT_LABELS } from '../../data'
import { deriveFinancialStatement } from '../../engine/financials'
import { SECTOR_IDS, type SectorId } from '../../engine/modelConfig'
import { buildImportedFirm, mizanNetSales, resolveTrialBalance, segmentFromEmployees, suggestSupplement } from '../../import/buildFirm'
import { KVB_FIELD_LABELS, parseKvbLines, returnKindLabel, type ParsedKvb } from '../../import/kvb'
import { parseMizanPdf, parseMizanTable, type ParsedMizan } from '../../import/mizan'
import { decodeText, fileKind, parseCsv, readPdfLines, readXlsxRows } from '../../import/readers'
import { parseAmount } from '../../import/text'
import { demoNowIso } from '../../lib/demoClock'
import { formatNumber, formatPercent, formatTLPrecise } from '../../lib/format'
import { navigate } from '../../lib/router'
import { USERS, actions } from '../../store/appStore'
import { useActiveConfig } from '../../store/evaluations'

const SAMPLE_MIZAN = `${import.meta.env.BASE_URL}ornekler/ornek-mizan-2025.xlsx`
const SAMPLE_KVB = `${import.meta.env.BASE_URL}ornekler/ornek-kurumlar-vergisi-beyannamesi-2025.pdf`
const MAX_FILE_BYTES = 25 * 1024 * 1024

type LoadState<T> =
  | { status: 'empty' }
  | { status: 'reading'; fileName: string }
  | { status: 'error'; fileName: string; message: string }
  | { status: 'done'; fileName: string; result: T }

async function readMizan(file: File): Promise<ParsedMizan> {
  const kind = fileKind(file)
  const data = await file.arrayBuffer()
  if (kind === 'pdf') {
    const lines = await readPdfLines(data)
    if (lines.length === 0) throw new Error('PDF\'te metin bulunamadı. Taranmış (görüntü) PDF okunamaz; muhasebe programından PDF, Excel veya CSV olarak alın.')
    return parseMizanPdf(lines)
  }
  if (kind === 'xlsx') return parseMizanTable(await readXlsxRows(data), 'xlsx')
  if (kind === 'csv') return parseMizanTable(parseCsv(decodeText(data)), 'csv')
  throw new Error('Desteklenmeyen dosya türü. Mizan için PDF, Excel (.xlsx) veya CSV yükleyin. Eski .xls dosyasını Excel\'de .xlsx olarak kaydedin.')
}

/** Tutar girişi: Türkçe yazımla düzenlenir, odaktan çıkınca biçimlenir. */
function AmountInput({ value, onChange, ariaLabel, invalid }: { value: number | null; onChange: (v: number | null) => void; ariaLabel: string; invalid?: boolean }) {
  const [text, setText] = useState<string | null>(null)
  const shown = text ?? (value === null ? '' : formatTLPrecise(value).replace(/\s*₺$/, ''))
  return (
    <div className={cx('flex h-9 items-stretch overflow-hidden rounded-md border bg-surface focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-accent', invalid ? 'border-negative' : 'border-line-strong')}>
      <input
        aria-label={ariaLabel}
        inputMode="decimal"
        className="num w-full min-w-0 bg-transparent px-3 text-right text-sm focus:outline-none"
        value={shown}
        onChange={(e) => {
          setText(e.target.value)
          onChange(parseAmount(e.target.value))
        }}
        onBlur={() => setText(null)}
      />
      <span className="flex shrink-0 items-center pr-3 text-xs text-muted">₺</span>
    </div>
  )
}

function DropZone({
  id,
  title,
  accept,
  formats,
  state,
  onFile,
  optional,
  summary,
}: {
  id: string
  title: string
  accept: string
  formats: string
  state: LoadState<unknown>
  onFile: (file: File) => void
  optional?: boolean
  summary?: ReactNode
}) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    const file = e.dataTransfer.files[0]
    if (file) onFile(file)
  }
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={cx('rounded-lg border border-dashed px-4 py-4 transition-colors', over ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface')}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">
            {title} {optional && <span className="font-normal text-muted">(isteğe bağlı)</span>}
          </p>
          <p className="mt-0.5 text-xs text-muted">{formats} · sürükleyip bırakın veya seçin</p>
        </div>
        <Button size="sm" variant="secondary" icon={<Upload size={14} />} onClick={() => input.current?.click()}>
          Dosya seç
        </Button>
        <input
          id={id}
          ref={input}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) onFile(file)
            e.target.value = ''
          }}
        />
      </div>
      {state.status !== 'empty' && (
        <div className="mt-3 border-t border-line pt-3 text-13" aria-live="polite">
          <p className="flex items-center gap-1.5 font-medium text-ink">
            {state.status === 'done' ? (
              <CheckCircle2 size={15} className="shrink-0 text-positive" aria-hidden="true" />
            ) : state.status === 'error' ? (
              <AlertOctagon size={15} className="shrink-0 text-negative" aria-hidden="true" />
            ) : (
              <FileText size={15} className="shrink-0 text-muted" aria-hidden="true" />
            )}
            <span className="truncate">{state.fileName}</span>
          </p>
          {state.status === 'reading' && <p className="mt-1 text-muted">Okunuyor…</p>}
          {state.status === 'error' && <p className="mt-1 text-negative">{state.message}</p>}
          {state.status === 'done' && summary}
        </div>
      )}
    </div>
  )
}

interface FormState {
  name: string
  vkn: string
  city: string
  sectorId: SectorId | ''
  foundedYear: string
  employees: string
  fiscalYear: string
  requestedAmount: number | null
  depreciation: number | null
  annualDebtService: number | null
  netSales: number | null
  taxBase: number | null
  taxPaid: number | null
  bouncedCheque: boolean
  taxOrSgkDebt: boolean
  /** Mizanın kapsadığı ay sayısı (R29). */
  periodMonths: number
}

const PERIOD_OPTIONS = [3, 6, 9, 12] as const

const EMPTY_FORM: FormState = {
  name: '',
  vkn: '',
  city: '',
  sectorId: '',
  foundedYear: '',
  employees: '',
  fiscalYear: String(FISCAL_YEAR),
  requestedAmount: null,
  depreciation: null,
  annualDebtService: null,
  netSales: null,
  taxBase: null,
  taxPaid: null,
  bouncedCheque: false,
  taxOrSgkDebt: false,
  periodMonths: 12,
}

export function NewApplication() {
  const config = useActiveConfig()
  const [mizan, setMizan] = useState<LoadState<ParsedMizan>>({ status: 'empty' })
  const [kvb, setKvb] = useState<LoadState<ParsedKvb>>({ status: 'empty' })
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [showAccounts, setShowAccounts] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))

  const parsedMizan = mizan.status === 'done' ? mizan.result : null

  const onMizanFile = async (file: File) => {
    if (file.size > MAX_FILE_BYTES) {
      setMizan({ status: 'error', fileName: file.name, message: 'Dosya 25 MB\'tan büyük.' })
      return
    }
    setMizan({ status: 'reading', fileName: file.name })
    try {
      const result = await readMizan(file)
      setMizan({ status: 'done', fileName: file.name, result })
      const sup = suggestSupplement(result.lines)
      setForm((f) => ({
        ...f,
        name: f.name || result.meta.firmName || '',
        vkn: f.vkn || result.meta.vkn || '',
        fiscalYear: result.meta.fiscalYear ? String(result.meta.fiscalYear) : f.fiscalYear,
        periodMonths: result.meta.periodMonths ?? f.periodMonths,
        depreciation: f.depreciation ?? sup.depreciation,
        annualDebtService: sup.annualDebtService,
      }))
    } catch (e) {
      setMizan({ status: 'error', fileName: file.name, message: e instanceof Error ? e.message : 'Dosya okunamadı.' })
    }
  }

  const onKvbFile = async (file: File) => {
    if (fileKind(file) !== 'pdf') {
      setKvb({ status: 'error', fileName: file.name, message: 'Beyanname için PDF yükleyin (kurumlar veya geçici vergi e-beyanname çıktısı).' })
      return
    }
    setKvb({ status: 'reading', fileName: file.name })
    try {
      const lines = await readPdfLines(await file.arrayBuffer())
      if (lines.length === 0) throw new Error('PDF\'te metin bulunamadı. Taranmış beyannamede değerleri aşağıya elle girin.')
      const result = parseKvbLines(lines, parsedMizan ? mizanNetSales(parsedMizan.lines) : undefined)
      setKvb({ status: 'done', fileName: file.name, result })
      setForm((f) => ({
        ...f,
        netSales: result.values.netSales ?? f.netSales,
        taxBase: result.values.taxBase ?? f.taxBase,
        taxPaid: result.values.taxPaid ?? f.taxPaid,
        name: f.name || result.meta.firmName || '',
        vkn: f.vkn || result.meta.vkn || '',
        // Mizan dönemi okunamadıysa beyannamenin dönemi kullanılır
        periodMonths: parsedMizan?.meta.periodMonths ?? result.periodMonths ?? f.periodMonths,
      }))
    } catch (e) {
      setKvb({ status: 'error', fileName: file.name, message: e instanceof Error ? e.message : 'Dosya okunamadı.' })
    }
  }

  const parsedKvb = kvb.status === 'done' ? kvb.result : null
  // Gelir tablosu kapatılmış mizanda gelir tablosu beyanname ekinden kurulur (R29)
  const resolved = useMemo(() => (parsedMizan ? resolveTrialBalance(parsedMizan, parsedKvb) : null), [parsedMizan, parsedKvb])
  const statement = useMemo(
    () =>
      resolved
        ? deriveFinancialStatement(resolved.lines, {
            depreciation: form.depreciation ?? 0,
            annualDebtService: form.annualDebtService ?? 0,
            periodMonths: form.periodMonths,
          })
        : null,
    [resolved, form.depreciation, form.annualDebtService, form.periodMonths],
  )
  const interim = form.periodMonths < 12

  // Doğrulama
  const year = Number(form.foundedYear)
  const employees = Number(form.employees)
  const fiscalYear = Number(form.fiscalYear)
  const fieldErrors: Partial<Record<keyof FormState, string>> = {}
  if (!form.name.trim()) fieldErrors.name = 'Firma adı gerekli.'
  if (!/^\d{10,11}$/.test(form.vkn.trim())) fieldErrors.vkn = 'VKN 10, TCKN 11 haneli olmalı.'
  if (!form.city.trim()) fieldErrors.city = 'İl gerekli.'
  if (!form.sectorId) fieldErrors.sectorId = 'Sektör seçin; değerlendirme sektörün ölçütleriyle yapılır.'
  if (!(year >= 1900 && year <= fiscalYear + 1)) fieldErrors.foundedYear = 'Geçerli bir kuruluş yılı girin.'
  if (!(Number.isInteger(employees) && employees >= 0)) fieldErrors.employees = 'Çalışan sayısını girin.'
  if (!(fiscalYear >= 2000 && fiscalYear <= 2100)) fieldErrors.fiscalYear = 'Mali yılı girin.'
  if (!(form.requestedAmount && form.requestedAmount > 0)) fieldErrors.requestedAmount = 'Talep tutarını girin.'
  if (form.depreciation === null || form.depreciation < 0) fieldErrors.depreciation = 'Bilinmiyorsa 0 girin.'
  if (form.annualDebtService === null || form.annualDebtService < 0) fieldErrors.annualDebtService = 'Yoksa 0 girin.'
  if (!(form.netSales && form.netSales > 0)) fieldErrors.netSales = 'Beyannamedeki net satışları girin.'
  if (form.taxBase === null) fieldErrors.taxBase = 'Matrahı girin (zararda eksi).'
  if (form.taxPaid === null || form.taxPaid < 0) fieldErrors.taxPaid = 'Hesaplanan vergiyi girin (yoksa 0).'

  const blocking = [
    ...(mizan.status !== 'done' ? ['Mizan dosyasını yükleyin.'] : []),
    ...(parsedMizan?.errors ?? []),
    ...(resolved?.errors ?? []),
    ...Object.values(fieldErrors),
  ]
  const salesGap = statement && form.netSales ? Math.abs(statement.periodNetSales - form.netSales) / form.netSales : null
  const allErrors = [...(parsedMizan?.errors ?? []), ...(resolved?.errors ?? [])]
  const allWarnings = [...(parsedMizan?.warnings ?? []), ...(resolved?.warnings ?? []), ...(parsedKvb?.warnings ?? [])]

  const submit = () => {
    setSubmitted(true)
    if (blocking.length > 0 || !parsedMizan || !resolved || !form.sectorId) return
    const id = `yuklenen-${Date.now().toString(36)}`
    const firm = buildImportedFirm(
      id,
      {
        name: form.name,
        vkn: form.vkn,
        city: form.city,
        sectorId: form.sectorId,
        foundedYear: year,
        employees,
        fiscalYear,
        requestedAmount: form.requestedAmount!,
        depreciation: form.depreciation!,
        annualDebtService: form.annualDebtService!,
        bouncedCheque: form.bouncedCheque,
        taxOrSgkDebt: form.taxOrSgkDebt,
        periodMonths: form.periodMonths,
      },
      resolved.lines,
      { netSales: form.netSales!, taxBase: form.taxBase!, taxPaid: form.taxPaid! },
      {
        mizanFile: mizan.status === 'done' ? mizan.fileName : '',
        kvbFile: kvb.status === 'done' ? kvb.fileName : null,
        kvbSource: kvb.status === 'done' ? 'file' : 'manual',
        importedAt: demoNowIso(),
        rowCount: parsedMizan.rowCount,
        accountCount: parsedMizan.lines.length,
        warnings: allWarnings,
        periodLabel: parsedMizan.meta.periodLabel,
        periodMonths: form.periodMonths,
        incomeSource: resolved.incomeSource,
        returnLabel: parsedKvb ? returnKindLabel(parsedKvb) : undefined,
      },
    )
    actions.addImportedFirm(firm, USERS.tahsis.name)
    navigate(`/tahsis/firma/${id}`)
  }

  const err = (k: keyof FormState) => (submitted ? fieldErrors[k] : null)

  return (
    <AppShell
      role="tahsis"
      title="Yeni Başvuru"
      breadcrumb={
        <button type="button" className="inline-flex items-center gap-1 hover:text-ink" onClick={() => navigate('/tahsis')}>
          <ArrowLeft size={12} />
          Başvuru Kuyruğu
        </button>
      }
    >
      <div className="space-y-4">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl space-y-1.5 text-sm text-ink">
              <p>
                Firmanın <strong>mizanını</strong> ve aynı döneme ait <strong>kurumlar veya geçici vergi beyannamesini</strong> yükleyin. Hesap kodları okunur, alt hesaplar ana hesaplara toplanır ve başvuru
                sektörün ölçütleriyle değerlendirilip kuyruğa eklenir.
              </p>
              <p className="flex items-start gap-1.5 text-13 text-muted">
                <Lock size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                Dosyalar yalnızca bu tarayıcıda okunur; hiçbir sunucuya gönderilmez. Yüklenen başvuru bu tarayıcıda saklanır.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-13 font-medium text-ink hover:bg-subtle" href={SAMPLE_MIZAN} download>
                <Download size={14} aria-hidden="true" />
                Örnek mizan (.xlsx)
              </a>
              <a className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-13 font-medium text-ink hover:bg-subtle" href={SAMPLE_KVB} download>
                <Download size={14} aria-hidden="true" />
                Örnek beyanname (.pdf)
              </a>
            </div>
          </div>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <DropZone
            id="mizan-dosyasi"
            title="Mizan"
            accept=".pdf,.xlsx,.xlsm,.csv,.txt,application/pdf"
            formats="PDF, Excel (.xlsx) veya CSV · yıllık veya ara dönem"
            state={mizan}
            onFile={onMizanFile}
            summary={
              parsedMizan && (
                <div className="mt-1 space-y-1 text-muted">
                  <p>
                    <span className="num text-ink">{formatNumber(parsedMizan.rowCount)}</span> hesap satırı okundu
                    {parsedMizan.subAccountCount > 0 && (
                      <>
                        {' '}
                        (<span className="num">{formatNumber(parsedMizan.subAccountCount)}</span> alt hesap)
                      </>
                    )}
                    , <span className="num text-ink">{formatNumber(parsedMizan.lines.length)}</span> ana hesaba toplandı.
                  </p>
                  <p>
                    {parsedMizan.imbalanceRatio <= 0.005 ? (
                      <Badge tone="positive">Mizan denk</Badge>
                    ) : (
                      <Badge tone="warning">Denklik farkı {formatPercent(parsedMizan.imbalanceRatio, 2)}</Badge>
                    )}
                    {(parsedMizan.meta.periodLabel || parsedMizan.meta.fiscalYear) && (
                      <span className="ml-2">
                        Dönem: {parsedMizan.meta.periodLabel ?? parsedMizan.meta.fiscalYear}
                        {parsedMizan.meta.periodMonths && parsedMizan.meta.periodMonths < 12 ? ` (${parsedMizan.meta.periodMonths} ay)` : ''}
                      </span>
                    )}
                  </p>
                </div>
              )
            }
          />
          <DropZone
            id="beyanname-dosyasi"
            title="Kurumlar veya geçici vergi beyannamesi"
            accept=".pdf,application/pdf"
            formats="PDF (e-beyanname çıktısı) · mizanla aynı dönem"
            optional
            state={kvb}
            onFile={onKvbFile}
            summary={
              kvb.status === 'done' && (
                <p className="mt-1 text-muted">
                  {Object.keys(kvb.result.values).length === 0
                    ? 'Beyanname alanları bulunamadı; değerleri aşağıya elle girin.'
                    : `${returnKindLabel(kvb.result)}${kvb.result.meta.fiscalYear ? ` (${kvb.result.meta.fiscalYear})` : ''}: ${Object.keys(kvb.result.values).length} alan${
                        Object.keys(kvb.result.income).length > 0 ? ' ve gelir tablosu' : ''
                      } okundu. Değerleri aşağıda kontrol edin.`}
                </p>
              )
            }
          />
        </div>

        {parsedMizan && (allErrors.length > 0 || allWarnings.length > 0) && (
          <div className="space-y-2">
            {allErrors.map((m) => (
              <p key={m} className="flex items-start gap-2 rounded-md border border-negative-line bg-negative-soft px-4 py-2.5 text-13 text-negative">
                <AlertOctagon size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                {m}
              </p>
            ))}
            {allWarnings.map((m) => (
              <p key={m} className="rounded-md border border-warning-line bg-warning-soft px-4 py-2.5 text-13 text-warning">
                {m}
              </p>
            ))}
          </div>
        )}

        {parsedMizan && statement && (
          <div className="grid gap-4 xl:grid-cols-12">
            <div className="min-w-0 space-y-4 xl:col-span-7">
              <Card
                title="Mizandan okunanlar"
                subtitle={`${parsedMizan.source === 'pdf' ? 'PDF' : parsedMizan.source === 'xlsx' ? 'Excel' : 'CSV'} · ${formatNumber(parsedMizan.lines.length)} ana hesap${
                  resolved?.incomeSource === 'return' ? ' · gelir tablosu beyanname ekinden' : resolved?.incomeSource === 'movements' ? ' · gelir tablosu hareket toplamlarından' : ''
                }${interim ? ` · gelir tablosu ${form.periodMonths} aydan yıllığa çevrildi` : ''}`}
                actions={
                  <Button size="sm" variant="ghost" icon={<FileSpreadsheet size={14} />} onClick={() => setShowAccounts((s) => !s)} aria-expanded={showAccounts}>
                    {showAccounts ? 'Hesapları gizle' : 'Hesapları göster'}
                  </Button>
                }
              >
                <dl className="grid gap-x-8 sm:grid-cols-2">
                  <div>
                    {interim && <DataRow label={`Net satışlar (${form.periodMonths} ay)`} value={formatTLPrecise(statement.periodNetSales)} />}
                    <DataRow label={interim ? 'Net satışlar (yıllık)' : 'Net satışlar'} value={formatTLPrecise(statement.netSales)} />
                    <DataRow label={interim ? 'Satışların maliyeti (yıllık)' : 'Satışların maliyeti'} value={formatTLPrecise(statement.costOfSales)} />
                    <DataRow label={interim ? 'Faaliyet giderleri (yıllık)' : 'Faaliyet giderleri'} value={formatTLPrecise(statement.operatingExpenses)} />
                    <DataRow label={interim ? 'Finansman giderleri (yıllık)' : 'Finansman giderleri'} value={formatTLPrecise(statement.financeExpense)} />
                    <DataRow
                      label={interim ? 'Dönem net kârı (yıllık)' : 'Dönem net kârı'}
                      value={<span className={statement.netProfit < 0 ? 'text-negative' : ''}>{formatTLPrecise(statement.netProfit)}</span>}
                      strong
                    />
                  </div>
                  <div>
                    <DataRow label="Dönen varlıklar" value={formatTLPrecise(statement.currentAssets)} />
                    <DataRow label="Toplam aktifler" value={formatTLPrecise(statement.totalAssets)} />
                    <DataRow label="Kısa vadeli yabancı kaynaklar" value={formatTLPrecise(statement.shortTermLiabilities)} />
                    <DataRow label="Finansal borçlar" value={formatTLPrecise(statement.financialDebt)} />
                    <DataRow label="Özkaynaklar" value={formatTLPrecise(statement.equity)} strong />
                  </div>
                </dl>
                {showAccounts && (
                  <div className="mt-4 max-h-96 overflow-auto border-t border-line">
                    <table className="w-full text-13">
                      <thead className="sticky top-0 bg-surface">
                        <tr className="border-b border-line text-left text-xs text-muted">
                          <th className="py-2 pr-3 font-medium">Kod</th>
                          <th className="py-2 pr-3 font-medium">Hesap adı</th>
                          <th className="py-2 pr-3 text-right font-medium">Borç bakiye</th>
                          <th className="py-2 text-right font-medium">Alacak bakiye</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(resolved?.lines ?? parsedMizan.lines).map((l) => (
                          <tr key={l.code} className="border-b border-line last:border-b-0">
                            <td className="num py-1.5 pr-3">{l.code}</td>
                            <td className="py-1.5 pr-3">{l.name}</td>
                            <td className="num py-1.5 pr-3 text-right">{l.debit ? formatTLPrecise(l.debit) : ''}</td>
                            <td className="num py-1.5 text-right">{l.credit ? formatTLPrecise(l.credit) : ''}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-line-strong font-semibold">
                          <td className="py-2" colSpan={2}>
                            Toplam
                          </td>
                          <td className="num py-2 pr-3 text-right">{formatTLPrecise(parsedMizan.totals.debit)}</td>
                          <td className="num py-2 text-right">{formatTLPrecise(parsedMizan.totals.credit)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </Card>

              <Card
                title="Beyanname bilgileri"
                subtitle={
                  kvb.status === 'done'
                    ? `${returnKindLabel(kvb.result)} · ${kvb.fileName} dosyasından okundu; gerekirse düzeltin`
                    : 'Beyanname yüklenmediyse mizanla aynı döneme ait değerleri elle girin'
                }
                actions={
                  resolved?.incomeSource === 'return' ? (
                    <Badge tone="neutral">Satışlar beyannameden</Badge>
                  ) : (
                    salesGap !== null && (
                      <Badge tone={salesGap <= 0.02 ? 'positive' : salesGap <= 0.1 ? 'warning' : 'negative'}>
                        Mizan farkı {formatPercent(salesGap, 1)}
                      </Badge>
                    )
                  )
                }
              >
                <div className="grid gap-4 sm:grid-cols-3">
                  {(['netSales', 'taxBase', 'taxPaid'] as const).map((k) => (
                    <Field key={k} label={KVB_FIELD_LABELS[k]} error={err(k)} hint={kvb.status === 'done' && kvb.result.evidence[k] ? 'Dosyadan okundu' : undefined}>
                      <AmountInput ariaLabel={KVB_FIELD_LABELS[k]} value={form[k]} onChange={(v) => set(k, v)} invalid={!!err(k)} />
                    </Field>
                  ))}
                </div>
              </Card>
            </div>

            <div className="min-w-0 space-y-4 xl:col-span-5">
              <Card title="Başvuru bilgileri">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Field label="Firma adı" error={err('name')}>
                      <input className={inputClass} value={form.name} onChange={(e) => set('name', e.target.value)} />
                    </Field>
                  </div>
                  <Field label="VKN / TCKN" error={err('vkn')}>
                    <input className={cx(inputClass, 'num')} inputMode="numeric" value={form.vkn} onChange={(e) => set('vkn', e.target.value.replace(/\D/g, '').slice(0, 11))} />
                  </Field>
                  <Field label="İl" error={err('city')}>
                    <input className={inputClass} value={form.city} onChange={(e) => set('city', e.target.value)} />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Sektör" error={err('sectorId')}>
                      <select className={inputClass} value={form.sectorId} onChange={(e) => set('sectorId', e.target.value as SectorId | '')}>
                        <option value="">Seçin</option>
                        {SECTOR_IDS.map((s) => (
                          <option key={s} value={s}>
                            {config.sectors[s].label}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field label="Kuruluş yılı" error={err('foundedYear')}>
                    <input className={cx(inputClass, 'num')} inputMode="numeric" value={form.foundedYear} onChange={(e) => set('foundedYear', e.target.value.replace(/\D/g, '').slice(0, 4))} />
                  </Field>
                  <Field
                    label="Çalışan sayısı"
                    error={err('employees')}
                    hint={form.employees !== '' && Number.isInteger(employees) ? SEGMENT_LABELS[segmentFromEmployees(employees)] : undefined}
                  >
                    <input className={cx(inputClass, 'num')} inputMode="numeric" value={form.employees} onChange={(e) => set('employees', e.target.value.replace(/\D/g, '').slice(0, 6))} />
                  </Field>
                  <Field label="Mali yıl" error={err('fiscalYear')}>
                    <input className={cx(inputClass, 'num')} inputMode="numeric" value={form.fiscalYear} onChange={(e) => set('fiscalYear', e.target.value.replace(/\D/g, '').slice(0, 4))} />
                  </Field>
                  <Field label="Mizan dönemi" hint={interim ? 'Gelir tablosu 12 aya ölçeklenir; bilanço değişmez.' : undefined}>
                    <select className={inputClass} value={form.periodMonths} onChange={(e) => set('periodMonths', Number(e.target.value))}>
                      {PERIOD_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {m === 12 ? 'Yıllık (12 ay)' : `Ara dönem (${m} ay)`}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Talep tutarı" error={err('requestedAmount')}>
                      <AmountInput ariaLabel="Talep tutarı" value={form.requestedAmount} onChange={(v) => set('requestedAmount', v)} invalid={!!err('requestedAmount')} />
                    </Field>
                  </div>
                </div>
              </Card>

              <Card title="Mizanda olmayan bilgiler" subtitle="FAVÖK ve borç servis kapasitesi için">
                <div className="space-y-4">
                  <Field
                    label="Dönem amortisman gideri"
                    error={err('depreciation')}
                    hint={parsedMizan.lines.some((l) => l.code === '796') ? 'Mizandaki 796 hesabından önerildi.' : 'Amortisman listesinden girin; bilinmiyorsa 0 (FAVÖK ihtiyatlı hesaplanır).'}
                  >
                    <AmountInput ariaLabel="Dönem amortisman gideri" value={form.depreciation} onChange={(v) => set('depreciation', v)} invalid={!!err('depreciation')} />
                  </Field>
                  <Field
                    label="Önümüzdeki 12 ayda ödenecek kredi anaparası"
                    error={err('annualDebtService')}
                    hint="Mizandaki 303 Uzun Vadeli Kredilerin Anapara Taksitleri bakiyesinden önerildi."
                  >
                    <AmountInput ariaLabel="Önümüzdeki 12 ayda ödenecek kredi anaparası" value={form.annualDebtService} onChange={(v) => set('annualDebtService', v)} invalid={!!err('annualDebtService')} />
                  </Field>
                  <fieldset className="space-y-2">
                    <legend className="mb-1 text-xs font-medium text-muted">Resmî kayıt sorguları</legend>
                    <label className="flex items-center gap-2 text-sm text-ink">
                      <input type="checkbox" className="size-4 accent-navy" checked={form.bouncedCheque} onChange={(e) => set('bouncedCheque', e.target.checked)} />
                      Karşılıksız çek kaydı var
                    </label>
                    <label className="flex items-center gap-2 text-sm text-ink">
                      <input type="checkbox" className="size-4 accent-navy" checked={form.taxOrSgkDebt} onChange={(e) => set('taxOrSgkDebt', e.target.checked)} />
                      Vergi veya SGK borcu var
                    </label>
                  </fieldset>
                </div>
              </Card>

              <Card>
                <p className="text-13 text-muted">
                  Bu başvuruda alternatif veri ve KKB risk raporu yoktur. Değerlendirme mizan, beyanname ve sektör ölçütleriyle yapılır; alternatif skor veri kapsama kuralı gereği
                  nötr değerde tutulur, KKB adımları atlanır.{interim && ' Ara dönem mizanında oranlar ve limit yıllıklandırılmış gelir tablosuyla hesaplanır.'}
                </p>
                {submitted && blocking.length > 0 && (
                  <ul className="mt-3 list-disc space-y-0.5 pl-5 text-13 text-negative">
                    {blocking.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
                <Button variant="primary" className="mt-4 w-full" onClick={submit}>
                  Değerlendir ve kuyruğa ekle
                </Button>
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  )
}
