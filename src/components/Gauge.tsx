import { formatScore } from '../lib/format'
import { CHART_COLORS } from './charts'

interface GaugeProps {
  score: number
  label?: string
  size?: number
}

/** Yarım daire skor göstergesi (0–100). Eşik bölgeleri gösterilmez. */
export function Gauge({ score, label = 'Nihai Skor', size = 184 }: GaugeProps) {
  const clamped = Math.max(0, Math.min(100, score))
  const r = 80
  const cx = 100
  const cy = 96
  const angle = Math.PI * (1 - clamped / 100)
  const x = cx + r * Math.cos(angle)
  const y = cy - r * Math.sin(angle)
  const track = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`
  const value = clamped <= 0 ? '' : `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`

  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 200 124" role="img" aria-label={`${label}: ${formatScore(score)}`}>
      <path d={track} fill="none" stroke={CHART_COLORS.line} strokeWidth="12" strokeLinecap="butt" />
      {value && <path d={value} fill="none" stroke={CHART_COLORS.navy} strokeWidth="12" strokeLinecap="butt" />}
      {[0, 25, 50, 75, 100].map((t) => {
        const a = Math.PI * (1 - t / 100)
        return (
          <line
            key={t}
            x1={cx + (r - 10) * Math.cos(a)}
            y1={cy - (r - 10) * Math.sin(a)}
            x2={cx + (r - 15) * Math.cos(a)}
            y2={cy - (r - 15) * Math.sin(a)}
            stroke={CHART_COLORS.reference}
            strokeWidth="1"
          />
        )
      })}
      <text x={cx} y={cy - 14} textAnchor="middle" className="num" fontSize="30" fontWeight="600" fill={CHART_COLORS.navy} fontFamily="IBM Plex Sans">
        {formatScore(score)}
      </text>
      <text x={cx} y={cy + 6} textAnchor="middle" fontSize="11" fill={CHART_COLORS.text} fontFamily="IBM Plex Sans">
        {label}
      </text>
      <text x={cx - r} y={cy + 20} textAnchor="middle" fontSize="11" fill={CHART_COLORS.axis} fontFamily="IBM Plex Sans">
        0
      </text>
      <text x={cx + r} y={cy + 20} textAnchor="middle" fontSize="11" fill={CHART_COLORS.axis} fontFamily="IBM Plex Sans">
        100
      </text>
    </svg>
  )
}
