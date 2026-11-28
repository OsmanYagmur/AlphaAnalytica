import { AlertOctagon, ArrowLeft, Eye, FileText, Info, RefreshCw, Trash2, Upload } from 'lucide-react'
import { useCallback, useState } from 'react'
import { AppShell } from '../../components/AppShell'
import { Gauge } from '../../components/Gauge'
import { KkbSignalBadges, KkbTab } from '../../components/Kkb'
import { MarketIntelTab } from '../../components/MarketIntel'
import { Badge, Button, Card, GradeBadge, ModelVersionTag, StatusBadge, Tabs, cx } from '../../components/ui'
import { formatDate, formatDateTime, formatNumber, formatPercent, formatTL } from '../../lib/format'
import { SEGMENT_LABELS } from '../../data'
import { navigate } from '../../lib/router'
import { actions } from '../../store/appStore'
import { useActiveVersion, useFirmView, type FirmView } from '../../store/evaluations'
import { AlternativeTab } from './AlternativeTab'
import { consumeAnalysisSkip } from './analysisSkip'
import { AnalysisAnimation } from './AnalysisAnimation'
import { AuditLog, DecisionPanel } from './DecisionPanel'
import { Factors } from './Factors'
import { SystemRecommendation } from './SystemRecommendation'
import { TraditionalTab } from './TraditionalTab'

function Kunye({ label, value, wrap }: { label: string; value: string; wrap?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cx('num mt-0.5 text-sm text-ink', wrap ? 'leading-snug' : 'whitespace-nowrap')}>{value}</dd>
    </div>
  )
}

function TopStrip({ view }: { view: FirmView }) {
  const { firm, evaluation: ev, config } = view
  const indicatorLabels = Object.fromEntries(Object.entries(ev.alternative.indicators).map(([id, r]) => [id, r.label]))

  return (
    <Card bodyClassName="p-0">
      <div className="grid lg:grid-cols-[1fr_auto]">
        <div className="min-w-0 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-navy">{firm.name}</h2>
            <StatusBadge status={view.status} />
            {firm.segment === 'holding' && <Badge tone="navy">Holding</Badge>}
            {firm.imported && <Badge tone="accent">Dosyadan yüklendi</Badge>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span>{config.sectors[firm.sectorId].label}</span>
            {ev.alternative.seasonProfile.id !== 'standard' && <Badge>{ev.alternative.seasonProfile.label}</Badge>}
          </div>
          <dl className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(8.75rem,1fr))] gap-x-6 gap-y-3">
            <Kunye label="VKN" value={firm.vkn} />
            <Kunye label="İl" value={firm.city} />
            <Kunye label="Kuruluş" value={String(firm.foundedYear)} />
            <Kunye label="Çalışan" value={formatNumber(firm.employees)} />
            <Kunye label="Ölçek" value={SEGMENT_LABELS[firm.segment]} wrap />
            {firm.groupCompanies && <Kunye label="Grup şirketi" value={String(firm.groupCompanies)} />}
            <Kunye label="Talep tutarı" value={formatTL(firm.requestedAmount)} />
            <Kunye label="Başvuru" value={formatDate(firm.applicationDate)} />
          </dl>
          {(ev.earlyWarnings.critical.length > 0 || ev.earlyWarnings.watch.length > 0) && (
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-3">
              {ev.earlyWarnings.critical
                .filter((s) => s.source !== 'kkb')
                .map((s) => (
                  <Badge key={s.id} tone="negative" className="whitespace-normal">
                    <AlertOctagon size={12} className="shrink-0" />
                    Erken uyarı: {s.label}
                  </Badge>
                ))}
              <KkbSignalBadges evaluation={ev} />
              {ev.earlyWarnings.watch.filter((s) => s.source !== 'kkb').map((s) => (
                <Badge key={s.id} tone="warning" className="whitespace-normal">
                  <Eye size={12} className="shrink-0" />
                  {s.label}
                  {s.indicators && s.indicators.length > 0 && `: ${s.indicators.map((i) => indicatorLabels[i] ?? i).join(', ')}`}
                </Badge>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center justify-center gap-5 border-t border-line px-5 py-4 lg:border-l lg:border-t-0">
          <Gauge score={ev.score} />
          <div className="space-y-3">
            <div>
              <p className="text-xs text-muted">Harf notu</p>
              <div className="mt-1">
                <GradeBadge grade={ev.grade} large />
              </div>
              {ev.override.capped && <p className="mt-1 max-w-[9rem] text-xs leading-snug text-negative">Skor notu {ev.baseGrade}; erken uyarı nedeniyle {ev.grade}</p>}
            </div>
            <div>
              <p className="text-xs text-muted">Temerrüt olasılığı</p>
              <p className="num text-base font-semibold text-ink">{formatPercent(ev.pd, 2)}</p>
            </div>
            {ev.kkb && (
              <div>
                <p className="text-xs text-muted">Findeks notu</p>
                <p className="num text-base font-semibold text-ink">{formatNumber(ev.kkb.snapshot.findeks)}</p>
              </div>
            )}
            <ModelVersionTag version={view.modelVersion} />
          </div>
        </div>
      </div>
    </Card>
  )
}

/** Dosyadan yüklenen başvuruda alternatif veri yoktur (R28). */
function NoAlternativeData({ sectorLabel }: { sectorLabel: string }) {
  return (
    <Card title="Alternatif veri" subtitle={`${sectorLabel} sektörüne özgü veriler`}>
      <p className="text-sm text-ink">Bu başvuru mizan ve beyanname dosyasından yüklendi; alternatif veri bağlantısı yok.</p>
      <p className="mt-2 text-13 text-muted">
        Alternatif skor, veri kapsama kuralı gereği nötr değerde tutuldu: skoru ne yükseltir ne düşürür. Sektörün alternatif göstergeleri veri bağlantılarıyla eklendiğinde
        değerlendirmeye girer.
      </p>
    </Card>
  )
}

/** Dosyadan yüklenen başvurunun kaynağı ve silme (R28). */
function ImportedNote({ view }: { view: FirmView }) {
  const info = view.firm.imported!
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-line bg-surface px-4 py-2.5 text-13 text-muted">
      <span className="flex min-w-0 flex-1 basis-[20rem] items-start gap-2">
        <Upload size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
        <span>
          Dosyadan yüklendi: mizan <span className="text-ink">{info.mizanFile}</span> ({formatNumber(info.rowCount)} satır, {formatNumber(info.accountCount)} ana hesap
          {info.periodLabel ? `, ${info.periodLabel}` : ''})
          {info.kvbFile ? (
            <>
              , {info.returnLabel ? info.returnLabel.toLocaleLowerCase('tr-TR') : 'beyanname'} <span className="text-ink">{info.kvbFile}</span>
            </>
          ) : (
            ', beyanname değerleri elle girildi'
          )}
          .{info.periodMonths && info.periodMonths < 12 ? ` Gelir tablosu ${info.periodMonths} aydan yıllığa çevrildi.` : ''}
          {info.incomeSource === 'return' ? ' Gelir tablosu beyanname ekinden alındı.' : info.incomeSource === 'movements' ? ' Gelir tablosu hareket toplamlarından yaklaşık kuruldu.' : ''} Alternatif
          veri ve KKB raporu yok. Kayıt yalnızca bu tarayıcıda tutulur.
        </span>
      </span>
      {confirming ? (
        <span className="flex items-center gap-2">
          <Button size="sm" variant="danger" onClick={() => {
            actions.removeImportedFirm(view.firm.id)
            navigate('/tahsis')
          }}>
            Silmeyi onayla
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
            Vazgeç
          </Button>
        </span>
      ) : (
        <Button size="sm" variant="ghost" icon={<Trash2 size={14} />} onClick={() => setConfirming(true)}>
          Başvuruyu sil
        </Button>
      )}
    </div>
  )
}

type TabId = 'traditional' | 'alternative' | 'kkb' | 'market'

/** Adres çubuğundaki sekme adı (ör. /tahsis/firma/:id/kkb) → sekme. */
const TAB_SLUGS: Record<string, TabId> = { geleneksel: 'traditional', alternatif: 'alternative', kkb: 'kkb', piyasa: 'market' }

function EvaluationContent({ view, initialTab }: { view: FirmView; initialTab?: string }) {
  const routeTab: TabId | undefined = initialTab ? TAB_SLUGS[initialTab] : undefined
  const [tab, setTab] = useState<TabId>(routeTab ?? 'traditional')
  // Aynı firma açıkken adresteki sekme değişirse (ör. …/alternatif → …/kkb) görünen sekme de değişir
  const [shownRouteTab, setShownRouteTab] = useState(routeTab)
  if (routeTab !== shownRouteTab) {
    setShownRouteTab(routeTab)
    if (routeTab) setTab(routeTab)
  }
  const activeVersion = useActiveVersion()
  const months = view.firm.alternative.months
  const dataAsOf = view.decision?.dataAsOf ?? months[months.length - 1] ?? `${view.firm.fiscalYear}-12`

  return (
    <div className="animate-fade-in space-y-4">
      {view.decision && (
        <div className="flex items-start gap-2 rounded-md border border-line bg-surface px-4 py-2.5 text-13 text-muted">
          <Info size={15} className="mt-0.5 shrink-0 text-accent" />
          <span>
            Bu başvuru {formatDateTime(view.decision.decidedAt)} tarihinde {view.decision.decidedBy} tarafından karara bağlandı. Değerlendirme, kararın verildiği andaki
            veriyle ve Model {view.decision.modelVersion} ile gösterilmektedir.
            {view.decision.modelVersion !== activeVersion && ` Aktif model: ${activeVersion}.`}
          </span>
        </div>
      )}
      {view.firm.imported && <ImportedNote view={view} />}
      <TopStrip view={view} />
      <Factors firm={view.firm} evaluation={view.evaluation} config={view.config} />
      <div className="grid gap-4 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-8">
          <Tabs<TabId>
            value={tab}
            onChange={setTab}
            items={[
              { value: 'traditional', label: 'Geleneksel Analiz' },
              { value: 'alternative', label: 'Alternatif Veri' },
              { value: 'kkb', label: 'KKB / Diğer Bankalar' },
              { value: 'market', label: 'Piyasa İstihbaratı' },
            ]}
          />
          {tab === 'traditional' && <TraditionalTab firm={view.firm} evaluation={view.evaluation} config={view.config} />}
          {tab === 'alternative' &&
            (months.length > 0 ? (
              <AlternativeTab firm={view.firm} evaluation={view.evaluation} config={view.config} dataAsOf={dataAsOf} />
            ) : (
              <NoAlternativeData sectorLabel={view.config.sectors[view.firm.sectorId].label} />
            ))}
          {tab === 'kkb' && <KkbTab evaluation={view.evaluation} config={view.config} />}
          {tab === 'market' && <MarketIntelTab sectorId={view.firm.sectorId} sectorLabel={view.config.sectors[view.firm.sectorId].label} />}
        </div>
        <div className="min-w-0 space-y-4 xl:col-span-4">
          <SystemRecommendation firm={view.firm} evaluation={view.evaluation} />
          {/* Bekleyen başvuruda karar bölümü geniş ekranda sayfa kayarken görünür kalır (R27) */}
          <div className={cx('space-y-4', !view.decision && 'xl:sticky xl:top-20')}>
            <DecisionPanel view={view} />
            <AuditLog firmId={view.firm.id} />
          </div>
        </div>
      </div>
    </div>
  )
}

export function Evaluation({ firmId, initialTab }: { firmId: string; initialTab?: string }) {
  const view = useFirmView(firmId)
  // Kredi teklif özetinden dönüşte analiz animasyonu tekrar oynatılmaz
  const [analyzing, setAnalyzing] = useState(() => !consumeAnalysisSkip(firmId))
  const done = useCallback(() => setAnalyzing(false), [])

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
      title="Firma Değerlendirme"
      breadcrumb={
        <button type="button" className="inline-flex items-center gap-1 hover:text-ink" onClick={() => navigate('/tahsis')}>
          <ArrowLeft size={12} />
          Başvuru Kuyruğu
        </button>
      }
      actions={
        <>
          <Button size="sm" variant="ghost" icon={<RefreshCw size={14} />} onClick={() => setAnalyzing(true)} disabled={analyzing} aria-label="Yeniden analiz et">
            <span className="hidden sm:inline">Yeniden analiz et</span>
          </Button>
          <Button size="sm" variant="secondary" icon={<FileText size={14} />} onClick={() => navigate(`/tahsis/firma/${firmId}/ozet`)} disabled={analyzing} aria-label="Kredi teklif özeti">
            <span className="hidden sm:inline">Kredi teklif özeti</span>
          </Button>
        </>
      }
    >
      {analyzing ? <AnalysisAnimation firmName={view.firm.name} onDone={done} /> : <EvaluationContent view={view} initialTab={initialTab} />}
    </AppShell>
  )
}
