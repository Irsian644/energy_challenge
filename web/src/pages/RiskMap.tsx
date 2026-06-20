import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, BAND_COLORS, type RouteResult } from '../api'
import { Card, Spinner } from '../components'
import MapView, { featuresToPoints, type MapPoint } from '../MapView'
import { useI18n } from '../i18n'

export default function RiskMap() {
  const { t } = useI18n()
  const nav = useNavigate()
  const [points, setPoints] = useState<MapPoint[] | null>(null)
  const [minRisk, setMinRisk] = useState(0)
  const [route, setRoute] = useState<RouteResult | null>(null)

  useEffect(() => {
    api.geo(0).then((g) => setPoints(featuresToPoints(g.features))).catch(() => setPoints([]))
  }, [])

  const shown = useMemo(
    () => (points ?? []).filter((p) => p.risk >= minRisk),
    [points, minRisk],
  )

  const routeLine = useMemo<[number, number][]>(
    () => (route ? route.stops.map((s) => [s.lat, s.lon]) : []),
    [route],
  )

  const optimize = async () => {
    try {
      const r = await api.route('?min_risk=55&limit=8')
      setRoute(r)
      setMinRisk(55)
    } catch {
      /* backend offline */
    }
  }

  if (!points) return <Spinner />

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('nav_map')}</h2>
          <div className="sub">OpenStreetMap · {shown.length} {t('customers_word')}</div>
        </div>
        <div className="filters">
          <label className="muted" style={{ fontSize: 12 }}>
            {t('risk_score')} ≥ {minRisk}
          </label>
          <input
            type="range"
            min={0}
            max={90}
            value={minRisk}
            onChange={(e) => setMinRisk(Number(e.target.value))}
            style={{ width: 160 }}
          />
          <button className="btn" onClick={optimize}>
            {t('optimize_route')}
          </button>
          {route && (
            <button className="btn ghost" onClick={() => setRoute(null)}>
              ✕
            </button>
          )}
        </div>
      </div>

      <Card>
        <div className="map-wrap">
          <MapView
            points={shown}
            onSelect={(id) => nav(`/customers/${id}`)}
            routeLine={routeLine}
          />
        </div>
        <div className="spread" style={{ marginTop: 14 }}>
          <div className="legend">
            {(['critical', 'high', 'medium', 'low'] as const).map((b) => (
              <span key={b} className="row" style={{ gap: 6 }}>
                <span
                  className="dot"
                  style={{ background: BAND_COLORS[b], width: 10, height: 10 }}
                />
                {t(b)}
              </span>
            ))}
          </div>
          {route && (
            <div className="row" style={{ gap: 14 }}>
              <span className="muted">
                {t('total_distance')}: <b style={{ color: '#fff' }}>{route.total_km} km</b>
              </span>
              <span className="muted">
                {route.stops.length} {t('inspection_queue').toLowerCase()}
              </span>
            </div>
          )}
        </div>
      </Card>

      {route && (
        <Card title={t('optimize_route')} style={{ marginTop: 18 }}>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>{t('nav_customers')}</th>
                <th>{t('risk_score')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {route.stops.map((s) => (
                <tr key={s.id} onClick={() => nav(`/customers/${s.id}`)}>
                  <td>
                    <b>{s.order}</b>
                  </td>
                  <td>{s.name}</td>
                  <td style={{ color: BAND_COLORS.critical }}>
                    <b>{s.risk_score.toFixed(0)}</b>
                  </td>
                  <td className="muted">{t('view_case')} →</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  )
}
