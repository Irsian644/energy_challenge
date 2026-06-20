import { useEffect, useState } from 'react'
import { api, LEVEL_COLORS, type Neighborhood } from '../api'
import { Card, Spinner } from '../components'
import { useI18n } from '../i18n'

function ScoreRing({ score, level }: { score: number; level: string }) {
  const color = LEVEL_COLORS[level] ?? '#8a98b5'
  const deg = (score / 100) * 360
  return (
    <div
      className="score-ring"
      style={{ background: `conic-gradient(${color} ${deg}deg, rgba(255,255,255,0.07) ${deg}deg)` }}
    >
      <div className="score-ring-in">
        <b style={{ color }}>{score.toFixed(0)}</b>
      </div>
    </div>
  )
}

export default function Neighborhoods() {
  const { t } = useI18n()
  const [items, setItems] = useState<Neighborhood[] | null>(null)

  useEffect(() => {
    api.neighborhoods().then(setItems).catch(() => setItems([]))
  }, [])

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('nav_neighborhoods')}</h2>
          <div className="sub">{t('hoods_sub')}</div>
        </div>
      </div>

      {!items ? (
        <Spinner />
      ) : (
        <div className="hood-grid">
          {items.map((n) => {
            const color = LEVEL_COLORS[n.level]
            return (
              <Card key={n.district} style={{ borderColor: `${color}44` }}>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
                  <div>
                    <h3 style={{ margin: 0 }}>{n.district}</h3>
                    <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                      {n.customers} {t('customers_word')}
                    </div>
                    <span
                      className="badge"
                      style={{ background: `${color}22`, color, border: `1px solid ${color}55`, marginTop: 8 }}
                    >
                      <span className="dot" style={{ background: color }} />
                      {t(n.level as never)}
                    </span>
                  </div>
                  <ScoreRing score={n.score} level={n.level} />
                </div>

                <div className="hood-factors">
                  <div>
                    <span className="muted">{t('ai_risk')}</span>
                    <b>{n.factors.avg_ai_risk.toFixed(0)}</b>
                  </div>
                  <div>
                    <span className="muted">{t('reports_word')}</span>
                    <b>{n.factors.citizen_reports}</b>
                  </div>
                  <div>
                    <span className="muted">{t('confirmed_word')}</span>
                    <b>{n.factors.confirmed_cases}</b>
                  </div>
                </div>

                {n.level === 'high' && (
                  <div className="priority-flag">{t('priority_inspect')}</div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}
