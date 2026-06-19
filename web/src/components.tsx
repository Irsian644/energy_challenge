import type { ReactNode } from 'react'
import { BAND_COLORS, type Factor, type RiskBand } from './api'
import { useI18n } from './i18n'

export function RiskBadge({ band }: { band: RiskBand }) {
  const { t } = useI18n()
  const color = BAND_COLORS[band]
  return (
    <span
      className="badge"
      style={{ background: `${color}22`, color, border: `1px solid ${color}55` }}
    >
      <span className="dot" style={{ background: color }} />
      {t(band)}
    </span>
  )
}

export function RiskMeter({ score }: { score: number }) {
  const band: RiskBand =
    score >= 75 ? 'critical' : score >= 55 ? 'high' : score >= 35 ? 'medium' : 'low'
  return (
    <div className="row" style={{ gap: 10 }}>
      <div className="meter">
        <span style={{ width: `${score}%`, background: BAND_COLORS[band] }} />
      </div>
      <b style={{ minWidth: 34, textAlign: 'right' }}>{score.toFixed(0)}</b>
    </div>
  )
}

export function Card({
  title,
  hint,
  children,
  style,
}: {
  title?: string
  hint?: string
  children: ReactNode
  style?: React.CSSProperties
}) {
  return (
    <div className="card" style={style}>
      {title && (
        <h3>
          {title}
          {hint && <span className="hint">{hint}</span>}
        </h3>
      )}
      {children}
    </div>
  )
}

export function Kpi({
  label,
  value,
  delta,
  color,
}: {
  label: string
  value: string
  delta?: string
  color?: string
}) {
  return (
    <div className="card kpi">
      <div className="label">{label}</div>
      <div className="value" style={{ color }}>
        {value}
      </div>
      {delta && <div className="delta">{delta}</div>}
    </div>
  )
}

export function FactorBars({ factors }: { factors: Factor[] }) {
  const max = Math.max(...factors.map((f) => f.contribution), 0.001)
  return (
    <div>
      {factors
        .filter((f) => f.contribution > 0)
        .map((f) => (
          <div className="factor" key={f.feature}>
            <div className="top">
              <span>{f.label}</span>
              <b>{(f.contribution * 100).toFixed(0)}%</b>
            </div>
            <div className="bar">
              <span style={{ width: `${(f.contribution / max) * 100}%` }} />
            </div>
          </div>
        ))}
    </div>
  )
}

export function Spinner() {
  const { t } = useI18n()
  return <div className="center">{t('loading')}</div>
}
