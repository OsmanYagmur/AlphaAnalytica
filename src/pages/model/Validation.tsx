import { Info } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_COLORS } from '../../components/charts'
import { ModelShell } from '../../components/model/ModelShell'
import { Badge, Card, SegmentedControl, cx } from '../../components/ui'
import { VALIDATION_CONVENTIONS, VALIDATION_DEVELOPMENT, VALIDATION_RECENT, VALIDATION_SAMPLE_INFO } from '../../data/validationSample'
import { validateModel, type CalibrationStatus, type Discrimination, type ModelValidationResult, type StabilityStatus } from '../../engine/modelValidation'
import { formatNumber, formatPercent } from '../../lib/format'
import { useModelEditor } from '../../store/modelEditor'
import { KpiCard } from '../portfoy/common'

const CONV = VALIDATION_CONVENTIONS
const tooltipStyle = { fontSize: 12, borderRadius: 4, border: '1px solid #DFE2DC' }
const axisTick = { fontSize: 10, fill: CHART_COLORS.axis, fontFamily: 'IBM Plex Sans' }

const CALIBRATION_LABELS: Record<CalibrationStatus, { label: string; tone: 'positive' | 'warning' | 'negative' | 'accent' | 'neutral' }> = {
  ok: { label: 'Uygun', tone: 'positive' },
  watch: { label: 'İzlenmeli', tone: 'warning' },
  fail: { label: 'Uyumsuz', tone: 'negative' },
  conservative: { label: 'İhtiyatlı', tone: 'accent' },
  empty: { label: 'Gözlem yok', tone: 'neutral' },
}

const STABILITY_LABELS: Record<StabilityStatus, { label: string; tone: 'positive' | 'warning' | 'negative' }> = {
  stable: { label: 'Stabil', tone: 'positive' },
  watch: { label: 'İzlenmeli', tone: 'warning' },
  shift: { label: 'Belirgin kayma', tone: 'negative' },
}

const f3 = (v: number) => (Number.isFinite(v) ? formatNumber(v, 3) : '—')
const pct = (v: number) => (Number.isFinite(v) ? formatPercent(v, 2) : '—')

/** Aktif değer; taslak farklıysa "aktif → taslak", taslak iyileşme/kötüleşme rengiyle. */
function Compare({ active, draft, format, higherIsBetter = true }: { active: number; draft: number | null; format: (v: number) => string; higherIsBetter?: boolean }) {
  if (draft === null || format(draft) === format(active)) return <>{format(active)}</>
  const better = higherIsBetter ? draft > active : draft < active
  return (
    <span className="whitespace-nowrap">
      <span className="text-muted">{format(active)}</span> → <span className={better ? 'text-positive' : 'text-negative'}>{format(draft)}</span>
    </span>
  )
}

function SimulationNote() {
  const { cohorts, perCohort, recentCount, recentCohort, outcomeMonths } = VALIDATION_SAMPLE_INFO
  return (
    <div className="mb-4 flex items-start gap-2 rounded-md border border-[#ecdcbc] bg-warning-soft px-4 py-2.5 text-[0.8125rem] text-ink">
      <Info size={15} className="mt-0.5 shrink-0 text-warning" />
      <span>
        <span className="font-medium">Simülasyon verisi.</span> {cohorts[0]}–{cohorts[cohorts.length - 1]} yıllarında{' '}
        <span className="num">{formatNumber(cohorts.length * perCohort)}</span> sentetik geçmiş değerlendirme ({outcomeMonths} aylık temerrüt sonucuyla) ve {recentCohort} yılında{' '}
        <span className="num">{formatNumber(recentCount)}</span> güncel başvuru. Ekran doğrulama yöntemini gösterir; rakamlar gerçek bir portföyün performansı değildir.
      </span>
    </div>
  )
}

function Formula({ children }: { children: ReactNode }) {
  return <p className="mt-3 rounded border border-line bg-subtle px-3 py-2 font-mono text-[0.75rem] leading-relaxed text-ink">{children}</p>
}

const SCORE_ROWS = [
  { key: 'final', label: 'Nihai skor (S)', color: CHART_COLORS.navy },
  { key: 'traditional', label: 'Geleneksel skor (G)', color: CHART_COLORS.petrol },
  { key: 'alternative', label: 'Alternatif skor (A)', color: CHART_COLORS.petrolLight },
] as const

function DiscriminationCard({ shown, active, draft }: { shown: ModelValidationResult; active: ModelValidationResult; draft: ModelValidationResult | null }) {
  return (
    <Card title="Ayrıştırma gücü" subtitle="Temerrüde düşen ve düşmeyen firmaların skorla ne kadar iyi ayrıldığı">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart margin={{ top: 8, right: 12, bottom: 18, left: -4 }}>
              <CartesianGrid stroke={CHART_COLORS.grid} />
              <XAxis
                type="number"
                dataKey="fpr"
                domain={[0, 1]}
                ticks={[0, 0.25, 0.5, 0.75, 1]}
                tickFormatter={(v: number) => formatPercent(v, 0)}
                tick={axisTick}
                axisLine={{ stroke: '#DFE2DC' }}
                tickLine={false}
                label={{ value: 'Temerrüde düşmeyenlerin birikimli payı', position: 'insideBottom', offset: -10, fontSize: 10, fill: CHART_COLORS.axis }}
              />
              <YAxis type="number" domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} tickFormatter={(v: number) => formatPercent(v, 0)} tick={axisTick} axisLine={false} tickLine={false} />
              <ReferenceLine segment={[{ x: 0, y: 0 }, { x: 1, y: 1 }]} stroke="#C9CEC6" strokeDasharray="4 4" />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatPercent(Number(v), 1)} labelFormatter={(v) => `Düşmeyenler: ${formatPercent(Number(v), 1)}`} />
              <Legend verticalAlign="top" height={24} iconType="plainline" wrapperStyle={{ fontSize: 11, color: '#56606E' }} />
              {SCORE_ROWS.map((r) => (
                <Line key={r.key} data={(shown[r.key] as Discrimination).roc} dataKey="tpr" name={r.label} stroke={r.color} strokeWidth={r.key === 'final' ? 2.25 : 1.5} dot={false} isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="min-w-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="label-caps py-2 pr-3 font-semibold">Skor</th>
                  <th className="label-caps py-2 pr-3 text-right font-semibold">AUC</th>
                  <th className="label-caps py-2 pr-3 text-right font-semibold">Gini</th>
                  <th className="label-caps py-2 text-right font-semibold">KS</th>
                </tr>
              </thead>
              <tbody>
                {SCORE_ROWS.map((r) => {
                  const a = active[r.key] as Discrimination
                  const d = draft ? (draft[r.key] as Discrimination) : null
                  return (
                    <tr key={r.key} className="border-b border-line last:border-b-0">
                      <td className="py-2 pr-3">
                        <span className="mr-2 inline-block h-0.5 w-3 align-middle" style={{ background: r.color }} />
                        <span className={r.key === 'final' ? 'font-medium text-ink' : 'text-ink'}>{r.label}</span>
                      </td>
                      <td className="num py-2 pr-3 text-right">
                        <Compare active={a.auc} draft={d?.auc ?? null} format={f3} />
                      </td>
                      <td className="num py-2 pr-3 text-right font-medium">
                        <Compare active={a.gini} draft={d?.gini ?? null} format={f3} />
                      </td>
                      <td className="num py-2 text-right">
                        <Compare active={a.ks} draft={d?.ks ?? null} format={f3} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[0.8125rem] leading-relaxed text-muted">
            Bileşenler tek başına kullanıldığında ayrıştırma gücü düşer; nihai skor ikisini birleştirerek her birinden daha iyi ayrıştırır. Eğri köşegenden ne kadar uzaksa
            ayrıştırma o kadar güçlüdür.
          </p>
          <Formula>
            AUC = P(S_düşmeyen &gt; S_düşen) · Gini = 2 × AUC − 1 · KS = max(TPR − FPR)
          </Formula>
        </div>
      </div>
    </Card>
  )
}

function CohortCard({ shown }: { shown: ModelValidationResult }) {
  return (
    <Card title="Kohortlara göre" subtitle={`Değerlendirme yılına göre ${VALIDATION_SAMPLE_INFO.outcomeMonths} aylık temerrüt ve ayrıştırma gücü`} bodyClassName="p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line bg-subtle/60 text-left">
              <th className="label-caps px-5 py-2.5 font-semibold">Kohort</th>
              <th className="label-caps px-3 py-2.5 text-right font-semibold">Gözlem</th>
              <th className="label-caps px-3 py-2.5 text-right font-semibold">Temerrüt</th>
              <th className="label-caps px-3 py-2.5 text-right font-semibold">Gözlenen oran</th>
              <th className="label-caps px-3 py-2.5 text-right font-semibold">Ortalama PD</th>
              <th className="label-caps px-3 py-2.5 text-right font-semibold">Gini (S)</th>
              <th className="label-caps px-3 py-2.5 text-right font-semibold">Gini (G)</th>
              <th className="label-caps px-5 py-2.5 text-right font-semibold">Gini (A)</th>
            </tr>
          </thead>
          <tbody>
            {shown.cohorts.map((c) => (
              <tr key={c.cohort} className="border-b border-line last:border-b-0">
                <td className="num px-5 py-2.5 font-medium text-ink">{c.cohort}</td>
                <td className="num px-3 py-2.5 text-right">{formatNumber(c.n)}</td>
                <td className="num px-3 py-2.5 text-right">{formatNumber(c.defaults)}</td>
                <td className={cx('num px-3 py-2.5 text-right', c.observedRate > c.expectedRate * 1.2 && 'text-warning')}>{pct(c.observedRate)}</td>
                <td className="num px-3 py-2.5 text-right text-muted">{pct(c.expectedRate)}</td>
                <td className="num px-3 py-2.5 text-right font-medium">{f3(c.giniFinal)}</td>
                <td className="num px-3 py-2.5 text-right">{f3(c.giniTraditional)}</td>
                <td className="num px-5 py-2.5 text-right">{f3(c.giniAlternative)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function CalibrationCard({ shown }: { shown: ModelValidationResult }) {
  const rows = shown.calibration.filter((g) => g.status !== 'empty')
  const data = rows.map((g) => ({ grade: g.grade, observed: g.observedRate, expected: g.expectedRate }))
  const { warnLevel, failLevel } = CONV.binomial
  return (
    <Card title="Kalibrasyon" subtitle="Her notta gözlenen temerrüt oranı ile modelin ortalama temerrüt olasılığı">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -4 }}>
              <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
              <XAxis dataKey="grade" tick={axisTick} axisLine={{ stroke: '#DFE2DC' }} tickLine={false} />
              <YAxis tickFormatter={(v: number) => formatPercent(v, 0)} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatPercent(Number(v), 2)} />
              <Legend verticalAlign="top" height={24} wrapperStyle={{ fontSize: 11, color: '#56606E' }} />
              <Bar dataKey="observed" name="Gözlenen oran" fill={CHART_COLORS.petrolLight} isAnimationActive={false} />
              <Scatter dataKey="expected" name="Ortalama PD" fill={CHART_COLORS.navy} shape="diamond" isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="label-caps py-2 pr-3 font-semibold">Not</th>
                <th className="label-caps py-2 pr-3 text-right font-semibold">Gözlem</th>
                <th className="label-caps py-2 pr-3 text-right font-semibold">Temerrüt</th>
                <th className="label-caps py-2 pr-3 text-right font-semibold">Ortalama PD</th>
                <th className="label-caps py-2 pr-3 text-right font-semibold">Gözlenen</th>
                <th className="label-caps py-2 pr-3 text-right font-semibold">P(X ≥ d)</th>
                <th className="label-caps py-2 text-right font-semibold">Binom testi</th>
              </tr>
            </thead>
            <tbody>
              {shown.calibration.map((g) => (
                <tr key={g.grade} className="border-b border-line last:border-b-0">
                  <td className="num py-2 pr-3 font-medium text-ink">{g.grade}</td>
                  <td className="num py-2 pr-3 text-right">{formatNumber(g.count)}</td>
                  <td className="num py-2 pr-3 text-right">{g.status === 'empty' ? '—' : formatNumber(g.defaults)}</td>
                  <td className="num py-2 pr-3 text-right text-muted">{pct(g.expectedRate)}</td>
                  <td className="num py-2 pr-3 text-right">{pct(g.observedRate)}</td>
                  <td className="num py-2 pr-3 text-right text-muted">{f3(g.pUpper)}</td>
                  <td className="py-2 text-right">
                    <Badge tone={CALIBRATION_LABELS[g.status].tone}>{CALIBRATION_LABELS[g.status].label}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Formula>
            d ~ Binom(n, PD̄) · P(X ≥ d) &lt; {formatNumber(1 - warnLevel, 2)} → İzlenmeli · &lt; {formatNumber(1 - failLevel, 2)} → Uyumsuz · P(X ≤ d) &lt;{' '}
            {formatNumber(1 - failLevel, 2)} → İhtiyatlı
          </Formula>
        </div>
      </div>
    </Card>
  )
}

function StabilityCard({ shown }: { shown: ModelValidationResult }) {
  const s = shown.stability
  const data = s.buckets.map((b) => ({ grade: b.grade, development: b.developmentShare, recent: b.recentShare }))
  const { stableMax, watchMax } = CONV.psi
  const { cohorts, recentCohort } = VALIDATION_SAMPLE_INFO
  return (
    <Card
      title="İstikrar"
      subtitle={`Not dağılımı: geliştirme örneklemi (${cohorts[0]}–${cohorts[cohorts.length - 1]}) ve güncel başvurular (${recentCohort})`}
      actions={<Badge tone={STABILITY_LABELS[s.status].tone}>PSI {f3(s.psi)} · {STABILITY_LABELS[s.status].label}</Badge>}
    >
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -4 }}>
              <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
              <XAxis dataKey="grade" tick={axisTick} axisLine={{ stroke: '#DFE2DC' }} tickLine={false} />
              <YAxis tickFormatter={(v: number) => formatPercent(v, 0)} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatPercent(Number(v), 1)} cursor={{ fill: '#ECEEE8' }} />
              <Legend verticalAlign="top" height={24} wrapperStyle={{ fontSize: 11, color: '#56606E' }} />
              <Bar dataKey="development" name="Geliştirme örneklemi" fill={CHART_COLORS.navy} isAnimationActive={false} />
              <Bar dataKey="recent" name="Güncel başvurular" fill={CHART_COLORS.petrolLight} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="label-caps py-2 pr-3 font-semibold">Not</th>
                <th className="label-caps py-2 pr-3 text-right font-semibold">Geliştirme</th>
                <th className="label-caps py-2 pr-3 text-right font-semibold">Güncel</th>
                <th className="label-caps py-2 text-right font-semibold">PSI katkısı</th>
              </tr>
            </thead>
            <tbody>
              {s.buckets.map((b) => (
                <tr key={b.grade} className="border-b border-line last:border-b-0">
                  <td className="num py-1.5 pr-3 font-medium text-ink">{b.grade}</td>
                  <td className="num py-1.5 pr-3 text-right">{formatPercent(b.developmentShare, 1)}</td>
                  <td className="num py-1.5 pr-3 text-right">{formatPercent(b.recentShare, 1)}</td>
                  <td className="num py-1.5 text-right text-muted">{formatNumber(b.contribution, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Formula>
            PSI = Σ (güncel − geliştirme) × ln(güncel / geliştirme) · &lt; {formatNumber(stableMax, 2)} stabil · {formatNumber(stableMax, 2)}–{formatNumber(watchMax, 2)} izlenmeli · &gt;{' '}
            {formatNumber(watchMax, 2)} belirgin kayma
          </Formula>
        </div>
      </div>
    </Card>
  )
}

type Shown = 'active' | 'draft'

export function ModelValidation() {
  const e = useModelEditor()
  const hasPending = e.pending.length > 0
  const active = useMemo(() => validateModel(VALIDATION_DEVELOPMENT, VALIDATION_RECENT, e.active, CONV), [e.active])
  const draft = useMemo(() => (hasPending ? validateModel(VALIDATION_DEVELOPMENT, VALIDATION_RECENT, e.working, CONV) : null), [e.working, hasPending])
  const [view, setView] = useState<Shown>('draft')
  const shown = draft && view === 'draft' ? draft : active

  return (
    <ModelShell title="Model Doğrulama">
      <SimulationNote />
      {draft && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-surface px-4 py-2.5 text-[0.8125rem]">
          <span className="text-ink">
            Aktif modele göre <span className="num">{e.pending.length}</span> parametre değişikliği var; özet ölçüler "aktif → taslak" olarak gösterilir.
          </span>
          <SegmentedControl<Shown>
            ariaLabel="Ayrıntılarda gösterilen model"
            value={view}
            onChange={setView}
            items={[
              { value: 'active', label: 'Aktif model' },
              { value: 'draft', label: 'Taslak' },
            ]}
          />
        </div>
      )}

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Gini (nihai skor)" value={<Compare active={active.final.gini} draft={draft?.final.gini ?? null} format={f3} />} hint={`AUC ${f3(shown.final.auc)}`} />
        <KpiCard label="KS" value={<Compare active={active.final.ks} draft={draft?.final.ks ?? null} format={f3} />} hint="Birikimli dağılımlar arasındaki en büyük fark" />
        <KpiCard
          label="Gözlenen / beklenen temerrüt"
          value={
            <span className="whitespace-nowrap">
              {pct(shown.observedRate)} <span className="text-base font-normal text-muted">/ {pct(shown.expectedRate)}</span>
            </span>
          }
          hint={`${formatNumber(shown.n)} gözlem · ${formatNumber(shown.defaults)} temerrüt`}
        />
        <KpiCard
          label="PSI (not dağılımı)"
          value={<Compare active={active.stability.psi} draft={draft?.stability.psi ?? null} format={f3} higherIsBetter={false} />}
          hint={STABILITY_LABELS[shown.stability.status].label}
        />
      </div>

      <div className="space-y-4">
        <DiscriminationCard shown={shown} active={active} draft={draft} />
        <CalibrationCard shown={shown} />
        <div className="grid gap-4 2xl:grid-cols-2">
          <CohortCard shown={shown} />
          <StabilityCard shown={shown} />
        </div>
        <Card title="Yöntem ve sınırlar">
          <ul className="list-disc space-y-1.5 pl-5 text-[0.8125rem] leading-relaxed text-ink">
            <li>
              Örneklem simülasyon verisidir: gizli finansal güç ve güncel iş sağlığından üretilen kategori ve bileşen puanları ile {VALIDATION_SAMPLE_INFO.outcomeMonths} aylık
              temerrüt sonucu tohumlu üreteçle oluşturulur.
            </li>
            <li>
              G, A, nihai skor, not ve PD her gözlem için seçili konfigürasyonun ağırlıkları, not eşikleri ve PD parametreleriyle motorun kendi fonksiyonlarından yeniden
              hesaplanır; bu parametreler değiştikçe ölçüler kaydetmeden önce güncellenir.
            </li>
            <li>Örneklemde erken uyarı not tavanı ve Findeks yoktur. Oran ve gösterge kırılımları, sezon endeksleri ve sektör ayarları bu örneklemi etkilemez; puanlar hazır gelir.</li>
            <li>Binom testi her notta ortalama PD ile yapılır. Gözlem sayısı az olan notlarda (ör. AAA) sonuç ihtiyatla yorumlanmalıdır.</li>
          </ul>
        </Card>
      </div>
    </ModelShell>
  )
}
