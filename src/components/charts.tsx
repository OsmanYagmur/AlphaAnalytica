import type { ReactNode } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { SeriesUnit } from '../engine/modelConfig'
import { formatPercent, formatSeriesAverage, formatSeriesValue, formatTL, formatTLShort, formatYearMonth } from '../lib/format'

/**
 * Grafik renkleri (R27): tek renk ailesi. Recharts'a JS değeri gerektiği için burada tutulur;
 * değerler src/index.css belirteçleriyle aynıdır. Seri renkleri beyaz zeminde en az 3:1 kontrast verir;
 * seriler yalnızca renkle değil çizgi stiliyle de ayrılır (bkz. LINE_STYLES).
 */
export const CHART_COLORS = {
  navy: '#12233D',
  petrol: '#27559B',
  /** Üçüncü seri / ikincil çubuk: 4,5:1 (eski #7FA3D6 2,6:1 idi) */
  petrolLight: '#4F78B8',
  down: '#8FA1B8',
  neutral: '#C9CCD3',
  grid: '#E8EBE5',
  line: '#DFE2DC',
  reference: '#A9B0AA',
  hover: '#ECEEE8',
  /** Eksen ve açıklama yazısı: 4,5:1+ */
  axis: '#636B78',
  text: '#56606E',
  negative: '#B42318',
  warning: '#B7791F',
}

/** Çok serili çizgi grafiklerde sıra ile kullanılan çizgi stilleri (düz, kesikli, noktalı). */
export const LINE_STYLES = [undefined, '6 4', '2 4'] as const

export const chartTooltipStyle = {
  border: `1px solid ${CHART_COLORS.line}`,
  borderRadius: 4,
  boxShadow: '0 4px 16px rgb(18 35 61 / 0.08)',
  fontSize: 12,
  fontFamily: 'IBM Plex Sans',
}

export const chartAxisTick = { fontSize: 11, fill: CHART_COLORS.axis, fontFamily: 'IBM Plex Sans' }
export const chartAxisLine = { stroke: CHART_COLORS.line }

const tooltipStyle = chartTooltipStyle

interface ChartFigureProps {
  /** Grafiğin ana bulgusu; ekran okuyucuya okunur, `showSummary` ile grafiğin altında da görünür. */
  summary: string
  showSummary?: boolean
  /** Grafiğin verisi: ekran okuyucular için görünmeyen tablo. */
  table?: { caption: string; head: string[]; rows: (string | number)[][] }
  className?: string
  /** Grafik kutusunun sınıfı (ör. yükseklik: "h-56"). */
  chartClassName?: string
  children: ReactNode
}

/** Grafik çerçevesi (R27): metin özeti ve tablo alternatifi; grafiğin kendisi tek bir görsel olarak duyurulur. */
export function ChartFigure({ summary, showSummary, table, className, chartClassName, children }: ChartFigureProps) {
  return (
    <figure className={className}>
      <div role="img" aria-label={summary} className={chartClassName}>
        {children}
      </div>
      {showSummary && <figcaption className="mt-2 text-xs leading-relaxed text-muted">{summary}</figcaption>}
      {table && (
        // sr-only tablo öğesinde genişliği daraltmaz; kap üzerinde uygulanır
        <div className="sr-only">
        <table>
          <caption>{table.caption}</caption>
          <thead>
            <tr>
              {table.head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </figure>
  )
}

/** Çizgi çizmek için gereken en az nokta (R27): daha az veride aylık değerler metin olarak gösterilir. */
export const MIN_LINE_POINTS = 4

/** 2–3 aylık dönemde mini grafik yerine ay ay değerler. */
export function MiniValues({ values, months, unit }: { values: number[]; months: string[]; unit: SeriesUnit }) {
  const offset = months.length - values.length
  return (
    <dl className="grid gap-x-3" style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}>
      {values.map((v, i) => (
        <div key={months[offset + i]} className="min-w-0 border-l border-line pl-2 first:border-l-0 first:pl-0">
          <dt className="text-xs text-muted">{formatYearMonth(months[offset + i])}</dt>
          <dd className="num truncate text-xs text-ink" title={formatSeriesAverage(v, unit)}>
            {formatSeriesAverage(v, unit)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

interface SparklineProps {
  values: number[]
  months: string[]
  height?: number
}

/** Mini grafik: gösterge serisi (ekseni verilen ayların tamamı). Değer ve değişim yanında yazdığı için süs sayılır. */
export function Sparkline({ values, months, height = 44 }: SparklineProps) {
  const offset = months.length - values.length
  const data = values.map((v, i) => ({ m: months[offset + i], v }))
  return (
    <div style={{ height }} className="w-full" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 2, bottom: 2, left: 2 }}>
          <YAxis hide domain={['auto', 'auto']} />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(m) => formatYearMonth(String(m))}
            formatter={(v) => [formatSeriesValue(Number(v)), '']}
            separator=""
            labelStyle={{ color: CHART_COLORS.text }}
          />
          <XAxis dataKey="m" hide />
          <Line type="monotone" dataKey="v" stroke={CHART_COLORS.petrol} strokeWidth={1.5} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

interface SeasonalityChartProps {
  months: string[]
  expected: number[]
  actual: number[]
}

/** Beklenen ve gerçekleşen aylık ciro (iki çizgi). */
export function SeasonalityChart({ months, expected, actual }: SeasonalityChartProps) {
  const data = months.map((m, i) => ({ m, expected: expected[i], actual: actual[i] }))
  const deviations = data.filter((d) => d.expected > 0).map((d) => Math.abs(d.actual / d.expected - 1))
  const meanDeviation = deviations.length ? deviations.reduce((a, b) => a + b, 0) / deviations.length : 0
  return (
    <ChartFigure
      summary={`Son ${months.length} ayda gerçekleşen ciro, sektörün beklenen sezon deseninden ortalama ${formatPercent(meanDeviation)} sapıyor.`}
      table={{
        caption: 'Aylık ciro: beklenen ve gerçekleşen',
        head: ['Ay', 'Beklenen', 'Gerçekleşen'],
        rows: data.map((d) => [formatYearMonth(d.m), formatTL(d.expected), formatTL(d.actual)]),
      }}
    >
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 8 }}>
            <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis
              dataKey="m"
              tickFormatter={(m) => formatYearMonth(String(m))}
              tick={chartAxisTick}
              axisLine={chartAxisLine}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatTLShort(Number(v)).replace(' ₺', '')}
              tick={chartAxisTick}
              axisLine={false}
              tickLine={false}
              width={64}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              labelFormatter={(m) => formatYearMonth(String(m))}
              formatter={(v, name) => [formatTL(Number(v)), name === 'expected' ? 'Beklenen' : 'Gerçekleşen']}
            />
            <Legend
              iconType="plainline"
              wrapperStyle={{ fontSize: 12 }}
              formatter={(name) => <span style={{ color: CHART_COLORS.text }}>{name === 'expected' ? 'Beklenen (sezon profiline göre)' : 'Gerçekleşen'}</span>}
            />
            <Line type="monotone" dataKey="expected" stroke={CHART_COLORS.petrolLight} strokeWidth={2} strokeDasharray={LINE_STYLES[1]} dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="actual" stroke={CHART_COLORS.navy} strokeWidth={2} dot={{ r: 2.5, fill: CHART_COLORS.navy }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartFigure>
  )
}
