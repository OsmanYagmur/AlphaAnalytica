import { ArrowLeft, Printer } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { AppShell } from '../../components/AppShell'
import { KkbSimLabel } from '../../components/Kkb'
import { Logo } from '../../components/Logo'
import { Button, GradeBadge, StatusBadge, cx } from '../../components/ui'
import { DEMO_DATE, REJECTION_REASONS, SEGMENT_LABELS } from '../../data'
import { limitDeviation } from '../../engine/decision'
import { strengthLabel } from '../../engine/factors'
import { TRADITIONAL_CATEGORY_IDS, type ModelConfig } from '../../engine/modelConfig'
import { formatDate, formatDateTime, formatNumber, formatPercent, formatScore, formatSignedPercent, formatTL, formatYearMonth } from '../../lib/format'
import { navigate } from '../../lib/router'
import { USERS, useAppState } from '../../store/appStore'
import { useFirmView, type FirmView } from '../../store/evaluations'
import { skipNextAnalysis } from './analysisSkip'
import { compareTerms, memoDocumentNo, summarizeSystemTerms, type TermsGroup } from './memoTerms'
import { scoreFactorTexts } from './factorTexts'

const STRENGTH_TONE: Record<string, string> = { Güçlü: 'text-positive', Orta: 'text-warning', Zayıf: 'text-negative' }
const GROUP_TITLES: Record<Exclude<TermsGroup, 'limit'>, string> = { products: 'Ürün kırılımı', collateral: 'Teminat', tenor: 'Vade ve fiyatlama' }

function MemoSection({ no, title, note, children }: { no: number; title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="break-inside-avoid pt-7 print:pt-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-navy pb-1.5">
        <h3 className="text-sm font-semibold text-navy">
          {no}. {title}
        </h3>
        {note && <div className="text-xs text-muted">{note}</div>}
      </div>
      {children}
    </section>
  )
}

function MemoField({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="num mt-0.5 text-ink">{value}</dd>
    </div>
  )
}

function ScoreRow({ label, score, config, sub }: { label: string; score: number; config: ModelConfig; sub?: boolean }) {
  const strength = strengthLabel(score, config)
  return (
    <tr className="border-b border-line last:border-b-0">
      <td className={cx('py-1.5 pr-3 print:py-1', sub ? 'pl-4 text-muted' : 'font-medium text-ink')}>{label}</td>
      <td className="w-12 py-1.5 pr-3 print:py-1 sm:w-16">
        <div className="h-1.5 rounded-sm bg-subtle">
          <div className={cx('h-full rounded-sm', sub ? 'bg-navy/50' : 'bg-navy')} style={{ width: `${Math.max(0, Math.min(100, score))}%` }} />
        </div>
      </td>
      <td className="num w-12 py-1.5 pr-3 text-right print:py-1">{formatScore(score)}</td>
      <td className={cx('w-12 py-1.5 text-right print:py-1 text-xs font-medium', STRENGTH_TONE[strength])}>{strength}</td>
    </tr>
  )
}

/** Yazdırırken el ile doldurulacak boş satırlar. */
function BlankLines({ count }: { count: number }) {
  return (
    <div aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-7 border-b border-dashed border-line print:h-6" />
      ))}
    </div>
  )
}

function SignatureBox({ title, name, date }: { title: string; name?: string; date?: string }) {
  return (
    <div className="flex flex-col border border-line p-3">
      <p className="text-xs font-medium text-navy">{title}</p>
      <dl className="mt-2 space-y-2 text-xs">
        <div className="flex gap-2 border-b border-line pb-1">
          <dt className="w-14 shrink-0 text-muted">Ad soyad</dt>
          <dd className="text-ink">{name ?? ''}</dd>
        </div>
        <div className="flex gap-2 border-b border-line pb-1">
          <dt className="w-14 shrink-0 text-muted">Tarih</dt>
          <dd className="num text-ink">{date ?? ''}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-muted">İmza</p>
      <div className="h-14 print:h-10" />
    </div>
  )
}

function Memo({ view }: { view: FirmView }) {
  const { firm, evaluation: ev, config, decision } = view
  const audit = useAppState((s) => s.audit[firm.id]) ?? []
  const months = firm.alternative.months
  const dataAsOf = decision?.dataAsOf ?? months[months.length - 1] ?? `${firm.fiscalYear}-12`
  const docNo = memoDocumentNo(firm)
  const t = ev.traditional
  const s = t.statement
  const kvb = firm.traditional.taxReturn
  const salesGap = kvb.netSales > 0 ? (s.periodNetSales - kvb.netSales) / kvb.netSales : 0
  const factors = scoreFactorTexts(firm, ev, config)
  const indicatorLabels = Object.fromEntries(Object.entries(ev.alternative.indicators).map(([id, r]) => [id, r.label]))
  const k = ev.kkb?.snapshot

  const systemTerms = ev.terms && ev.terms.limit > 0 ? summarizeSystemTerms(ev.terms) : null
  const final = decision?.final ?? null
  const showFinal = decision !== null && decision.status !== 'rejected'
  const rows = compareTerms(systemTerms, final)

  return (
    <article className="mx-auto w-full max-w-[210mm] border border-line bg-surface px-5 py-6 text-13 leading-relaxed text-ink sm:px-[12mm] sm:py-[11mm] print:max-w-none print:border-0 print:p-0">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b-2 border-navy pb-4">
        <Logo size="sm" tone="dark" />
        <div className="sm:text-right">
          <p className="text-lg font-semibold leading-tight text-navy">Kredi Teklif Özeti</p>
          <p className="num mt-1 text-xs text-muted">
            Belge no {docNo} · {formatDate(`${DEMO_DATE}T00:00:00`)}
          </p>
        </div>
      </header>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold text-navy">{firm.name}</h2>
        <StatusBadge status={view.status} />
      </div>
      <p className="mt-0.5 text-xs text-muted">
        Model {view.modelVersion} · veri dönemi {formatYearMonth(dataAsOf)} ·{' '}
        {decision ? 'karar anındaki veri ve model sürümüyle' : 'aktif modelle, güncel veriyle'}
      </p>

      <MemoSection no={1} title="Müşteri bilgileri">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 print:gap-y-2">
          <MemoField label="VKN" value={firm.vkn} />
          <MemoField label="İl" value={firm.city} />
          <MemoField label="Sektör" value={config.sectors[firm.sectorId].label} />
          <MemoField label="Ölçek" value={SEGMENT_LABELS[firm.segment]} />
          <MemoField label="Kuruluş" value={String(firm.foundedYear)} />
          <MemoField label="Çalışan" value={formatNumber(firm.employees)} />
          {firm.groupCompanies ? <MemoField label="Grup şirketi" value={String(firm.groupCompanies)} /> : null}
          <MemoField label="Başvuru tarihi" value={formatDate(firm.applicationDate)} />
          <MemoField label="Talep tutarı" value={formatTL(firm.requestedAmount)} />
        </dl>
      </MemoSection>

      <MemoSection no={2} title="Değerlendirme özeti">
        <dl className="grid grid-cols-2 items-end gap-x-6 gap-y-3 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-muted">Nihai skor</dt>
            <dd className="num mt-0.5 text-2xl font-semibold leading-none text-navy">
              {formatScore(ev.score)} <span className="text-xs font-normal text-muted">/ 100</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Harf notu</dt>
            <dd className="mt-1">
              <GradeBadge grade={ev.grade} />
            </dd>
          </div>
          <MemoField label="Temerrüt olasılığı" value={formatPercent(ev.pd, 2)} />
          {k && <MemoField label="Findeks notu" value={formatNumber(k.findeks)} />}
        </dl>
        {ev.override.capped && (
          <p className="mt-2 text-xs leading-snug text-negative">
            Skor notu {ev.baseGrade}; erken uyarı nedeniyle not {ev.grade} ile sınırlandı.
          </p>
        )}
        <div className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2 print:grid-cols-2">
          <table className="w-full self-start">
            <tbody>
              <ScoreRow label="Geleneksel analiz" score={t.score} config={config} />
              {TRADITIONAL_CATEGORY_IDS.map((id) => (
                <ScoreRow key={id} label={t.categories[id].label} score={t.categories[id].score} config={config} sub />
              ))}
            </tbody>
          </table>
          <table className="w-full self-start">
            <tbody>
              <ScoreRow label="Alternatif veri" score={ev.alternative.score} config={config} />
              {firm.imported ? (
                <tr>
                  <td colSpan={4} className="py-1.5 pl-3 text-xs text-muted">
                    Alternatif veri bağlantısı yok; skor nötr değerde tutuldu.
                  </td>
                </tr>
              ) : (
                <>
                  <ScoreRow label="Sektörel performans" score={ev.alternative.sp} config={config} sub />
                  <ScoreRow label="Sezon uyumu" score={ev.alternative.su} config={config} sub />
                  <ScoreRow label="Arındırılmış trend" score={ev.alternative.tr} config={config} sub />
                </>
              )}
            </tbody>
          </table>
        </div>
      </MemoSection>

      <MemoSection no={3} title="Skoru etkileyen faktörler">
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {(
            [
              ['Skoru en çok yükselten', factors.positive, 'text-positive', 'Belirgin şekilde yükselten faktör yok.'],
              ['Skoru en çok düşüren', factors.negative, 'text-negative', 'Belirgin şekilde düşüren faktör yok.'],
            ] as const
          ).map(([title, list, tone, empty]) => (
            <div key={title}>
              <p className={cx('mb-1.5 text-xs font-semibold', tone)}>{title}</p>
              {list.length === 0 ? (
                <p className="text-muted">{empty}</p>
              ) : (
                <ol className="list-decimal space-y-1 pl-5 marker:text-muted">
                  {list.map((f) => (
                    <li key={f.id}>{f.text}</li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
      </MemoSection>

      <MemoSection no={4} title="Erken uyarı ve diğer bankalar" note={k && <KkbSimLabel />}>
        {ev.earlyWarnings.critical.length + ev.earlyWarnings.watch.length === 0 ? (
          <p className="text-muted">Aktif erken uyarı sinyali yok.</p>
        ) : (
          <ul className="space-y-1">
            {ev.earlyWarnings.critical.map((sig) => (
              <li key={sig.id}>
                <span className="font-medium text-negative">Kritik:</span> {sig.source === 'kkb' && 'KKB · '}
                {sig.label}
              </li>
            ))}
            {ev.earlyWarnings.watch.map((sig) => (
              <li key={sig.id}>
                <span className="font-medium text-warning">İzleme:</span> {sig.source === 'kkb' && 'KKB · '}
                {sig.label}
                {sig.indicators && sig.indicators.length > 0 && `: ${sig.indicators.map((i) => indicatorLabels[i] ?? i).join(', ')}`}
              </li>
            ))}
          </ul>
        )}
        {k && (
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-3 sm:grid-cols-4 print:gap-y-2">
            <MemoField label="Diğer bankalarda toplam limit" value={formatTL(k.totalLimit)} />
            <MemoField label="Toplam risk" value={formatTL(k.totalRisk)} />
            <MemoField label="Limit doluluğu" value={formatPercent(k.utilization, 0)} />
            <MemoField label="Risk değişimi (6 ay)" value={k.riskGrowth === null ? '—' : formatSignedPercent(k.riskGrowth)} />
            <MemoField label="En yüksek gecikme (12 ay)" value={k.maxDelayDays > 0 ? `${formatNumber(k.maxDelayDays)} gün` : 'Yok'} />
            <MemoField label="Yasal takip" value={k.legalFollowUp ? 'Var' : 'Yok'} />
            <MemoField label="Kredi sorgusu (3 ay)" value={formatNumber(k.inquiries)} />
            <MemoField label="Rapor dönemi" value={formatYearMonth(k.asOf)} />
          </dl>
        )}
      </MemoSection>

      <MemoSection no={5} title="Finansal özet" note={`${firm.fiscalYear} mizanı ve Kurumlar Vergisi Beyannamesi`}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 print:gap-y-2">
          <MemoField label={s.periodMonths < 12 ? `Net satışlar (${s.periodMonths} aydan yıllık)` : 'Net satışlar'} value={formatTL(s.netSales)} />
          <MemoField label="FAVÖK" value={formatTL(s.ebitda)} />
          <MemoField label="Net dönem kârı" value={formatTL(s.netProfit)} />
          <MemoField label="Nakit dönüşüm süresi" value={`${formatNumber(t.ratios.cashConversionCycle, 0)} gün`} />
          <MemoField label="Toplam aktifler" value={formatTL(s.totalAssets)} />
          <MemoField label="Özkaynaklar" value={formatTL(s.equity)} />
          <MemoField label="Finansal borçlar" value={formatTL(s.financialDebt)} />
          <MemoField label="Mizan–beyanname satış farkı" value={formatSignedPercent(salesGap)} />
        </dl>
      </MemoSection>

      <MemoSection no={6} title="Kredi şartları" note={`Talep edilen: ${formatTL(firm.requestedAmount)}`}>
        {rows.length === 0 ? (
          <p>
            AlphaAnalytica sistemi bu başvuru için limit önermemektedir.{' '}
            <span className="text-muted">
              {ev.grade === 'C' ? 'Nihai not C: kredi verilebilir not aralığının altında.' : 'Firmanın borç servis ve özkaynak kapasitesi ek limit taşımıyor.'}
            </span>
          </p>
        ) : (
          <>
            <table className="w-full">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th className="py-1.5 pr-3 font-medium">Kalem</th>
                  <th className="py-1.5 pr-3 text-right font-medium">Sistem önerisi</th>
                  {showFinal && <th className="py-1.5 text-right font-medium">Tahsis kararı</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const newGroup = r.group !== 'limit' && rows[i - 1]?.group !== r.group
                  const deviation = r.key === 'limit' && r.changed && systemTerms && final ? ` (${formatSignedPercent(limitDeviation(final.limit, systemTerms.limit))})` : ''
                  return [
                    newGroup && (
                      <tr key={`${r.group}-title`}>
                        <td colSpan={showFinal ? 3 : 2} className="pb-1 pt-3 text-xs font-medium text-navy print:pt-2">
                          {GROUP_TITLES[r.group as Exclude<TermsGroup, 'limit'>]}
                        </td>
                      </tr>
                    ),
                    <tr key={r.key} className="border-b border-line">
                      <td className={cx('py-1.5 pr-3 print:py-1', r.key === 'limit' ? 'font-medium' : 'text-muted')}>{r.label}</td>
                      <td className={cx('num py-1.5 pr-3 text-right print:py-1', r.key === 'limit' && 'font-semibold')}>{r.system ?? '—'}</td>
                      {showFinal && (
                        <td className={cx('num py-1.5 text-right print:py-1', r.key === 'limit' && 'font-semibold', r.changed && 'font-medium text-accent')}>
                          {r.final ?? '—'}
                          {deviation}
                        </td>
                      )}
                    </tr>,
                  ]
                })}
              </tbody>
            </table>
            {showFinal && rows.some((r) => r.changed) && <p className="mt-2 text-xs text-muted">Sistem önerisinden farklı şartlar mavi gösterilmiştir.</p>}
          </>
        )}
        {final && final.covenants.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-medium text-navy">Özel şartlar (kovenant)</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {final.covenants.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        )}
      </MemoSection>

      <MemoSection no={7} title="Karar ve gerekçe">
        {decision ? (
          <>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 print:gap-y-2">
              <MemoField label="Karar" value={<StatusBadge status={decision.status} />} />
              <MemoField label="Karar veren" value={decision.decidedBy} />
              <MemoField label="Karar tarihi" value={formatDateTime(decision.decidedAt)} />
              <MemoField label="Model sürümü" value={decision.modelVersion} />
              {decision.status === 'rejected' && decision.rejectionReason && (
                <MemoField label="Red gerekçesi" value={REJECTION_REASONS[decision.rejectionReason]} className="col-span-2 sm:col-span-4" />
              )}
            </dl>
            {decision.note && (
              <div className="mt-3">
                <p className="text-xs text-muted">Tahsisçi notu</p>
                <p className="mt-0.5">{decision.note}</p>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="text-muted">Başvuru henüz karara bağlanmadı; belge sistem önerisini içerir.</p>
            <p className="mt-3 text-xs text-muted">Tahsis görüşü</p>
            <BlankLines count={3} />
          </>
        )}
        {audit.length > 0 && (
          <div className="mt-4">
            <p className="text-xs text-muted">Süreç kaydı</p>
            <ul className="mt-1 space-y-0.5 text-xs">
              {audit.map((a, i) => (
                <li key={i} className="flex gap-3">
                  <span className="num w-28 shrink-0 text-muted">{formatDateTime(a.at)}</span>
                  <span>
                    {a.action} <span className="text-muted">· {a.by}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </MemoSection>

      <MemoSection no={8} title="Onay">
        <div className="grid gap-3 sm:grid-cols-3 print:grid-cols-3">
          <SignatureBox title={`Hazırlayan · ${USERS.tahsis.title}`} name={decision?.decidedBy ?? USERS.tahsis.name} date={decision ? formatDate(decision.decidedAt) : undefined} />
          <SignatureBox title="Kontrol eden · Kredi Risk Yönetimi" />
          <SignatureBox title="Onaylayan · Kredi Komitesi" />
        </div>
        <p className="mt-2 text-xs text-muted">AlphaAnalytica karar destek sistemi tarafından hazırlanmıştır; nihai kredi kararı yetkili birimlere aittir.</p>
      </MemoSection>

      {/* Baskıda bu bilgi her sayfanın alt kenarında yer alır (index.css @page) */}
      <footer className="mt-8 flex flex-wrap justify-between gap-x-6 gap-y-1 border-t border-line pt-3 text-xs leading-relaxed text-muted print:hidden">
        <span>{firm.imported ? `Mizan ve beyanname dosyadan yüklendi (${firm.imported.mizanFile}).` : 'Demo verisi: firma ve tüm tutarlar hayalidir.'}</span>
        <span className="num">
          {docNo} · Model {view.modelVersion}
        </span>
      </footer>
    </article>
  )
}

/** Kredi Teklif Özeti: A4'e yazdırılabilir tahsis belgesi (R24). */
export function CreditMemo({ firmId }: { firmId: string }) {
  const view = useFirmView(firmId)
  const firmName = view?.firm.name

  // Yazdırırken PDF dosya adı belge başlığından gelir
  useEffect(() => {
    if (!firmName) return
    const previous = document.title
    document.title = `Kredi Teklif Özeti - ${firmName}`
    return () => {
      document.title = previous
    }
  }, [firmName])

  const back = () => {
    skipNextAnalysis(firmId)
    navigate(`/tahsis/firma/${firmId}`)
  }

  if (!view) {
    return (
      <AppShell role="tahsis" title="Firma bulunamadı">
        <Button icon={<ArrowLeft size={15} />} onClick={() => navigate('/tahsis')}>
          Başvuru kuyruğuna dön
        </Button>
      </AppShell>
    )
  }

  return (
    <AppShell
      role="tahsis"
      title="Kredi Teklif Özeti"
      breadcrumb={
        <button type="button" className="inline-flex items-center gap-1 hover:text-ink" onClick={back}>
          <ArrowLeft size={12} />
          Firma Değerlendirme
        </button>
      }
      actions={
        <Button size="sm" variant="primary" icon={<Printer size={14} />} onClick={() => window.print()}>
          Yazdır / PDF
        </Button>
      }
    >
      <Memo view={view} />
    </AppShell>
  )
}
