import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api, BAND_COLORS, type Cluster, type CustomerRow, type Region, type Stats } from '../api'
import { Card, Kpi, RiskBadge, RiskMeter, Spinner } from '../components'
import { useI18n } from '../i18n'

export default function Overview() {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const [stats, setStats] = useState<Stats | null>(null)
  const [top, setTop] = useState<CustomerRow[]>([])
  const [regions, setRegions] = useState<Region[]>([])
  const [clusters, setClusters] = useState<Cluster[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    Promise.all([
      api.stats().then(setStats).catch(() => setStats(null)),
      api.customers('?sort=risk_desc&limit=8').then((r) => setTop(r.items)).catch(() => setTop([])),
      api.regions().then(setRegions).catch(() => setRegions([])),
      api.clusters().then(setClusters).catch(() => setClusters([])),
    ]).finally(() => setReady(true))
  }, [])

  if (!ready) return <Spinner />
  if (!stats) {
    return (
      <Card>
        <p className="muted">Backend unreachable — start the API server on port 8000.</p>
      </Card>
    )
  }

  const bandData = (['critical', 'high', 'medium', 'low'] as const).map((b) => ({
    name: t(b),
    band: b,
    value: stats.risk_bands[b] ?? 0,
  }))

  const loss = (stats.estimated_annual_loss_all / 1_000_000).toLocaleString(
    lang === 'sq' ? 'sq-AL' : 'en-US',
    { maximumFractionDigits: 1 },
  )

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('nav_overview')}</h2>
          <div className="sub">
            {stats.data.n_customers} {t('customers_word')} · {stats.data.n_days} days ·{' '}
            {t('app_name')}
          </div>
        </div>
      </div>

      <div className="grid kpis">
        <Kpi label={t('kpi_customers')} value={stats.total_customers.toLocaleString()} />
        <Kpi
          label={t('kpi_alerts')}
          value={String(stats.open_alerts)}
          color={BAND_COLORS.high}
        />
        <Kpi
          label={t('kpi_highrisk')}
          value={String(stats.high_risk_count)}
          color={BAND_COLORS.critical}
        />
        <Kpi
          label={t('kpi_avgrisk')}
          value={stats.avg_risk.toFixed(1)}
          color={BAND_COLORS.medium}
        />
        <Kpi
          label={t('kpi_loss')}
          value={`${loss}M ${stats.currency}`}
          color={BAND_COLORS.medium}
        />
      </div>

      <div className="grid cols-2" style={{ marginTop: 18 }}>
        <Card title={t('top_cases')} hint={t('risk_score')}>
          <table>
            <thead>
              <tr>
                <th>{t('nav_customers')}</th>
                <th>{t('district')}</th>
                <th>{t('why_flagged')}</th>
                <th style={{ width: 130 }}>{t('risk_score')}</th>
              </tr>
            </thead>
            <tbody>
              {top.map((c) => (
                <tr key={c.id} onClick={() => nav(`/customers/${c.id}`)}>
                  <td>
                    <b>{c.name}</b>
                    <div className="muted" style={{ fontSize: 11 }}>
                      {c.id}
                    </div>
                  </td>
                  <td>{c.district}</td>
                  <td className="muted">{c.primary_factor}</td>
                  <td>
                    <RiskMeter score={c.risk_score} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title={t('risk_distribution')}>
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={bandData}>
              <XAxis dataKey="name" tick={{ fill: '#8a98b5', fontSize: 12 }} />
              <YAxis tick={{ fill: '#8a98b5', fontSize: 12 }} />
              <RTooltip
                contentStyle={{
                  background: '#141b2b',
                  border: '1px solid #243049',
                  borderRadius: 10,
                }}
              />
              <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                {bandData.map((d) => (
                  <Cell key={d.band} fill={BAND_COLORS[d.band]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid cols-2" style={{ marginTop: 18 }}>
        <Card title={t('regional_risk')} hint={t('district')}>
          <table>
            <thead>
              <tr>
                <th>{t('district')}</th>
                <th>{t('customers_word')}</th>
                <th>{t('high')}</th>
                <th style={{ width: 130 }}>{t('risk_score')}</th>
              </tr>
            </thead>
            <tbody>
              {regions.slice(0, 7).map((r) => (
                <tr key={r.district} onClick={() => nav('/map')}>
                  <td>
                    <b>{r.district}</b>
                  </td>
                  <td>{r.customers}</td>
                  <td style={{ color: BAND_COLORS.high }}>{r.high_risk}</td>
                  <td>
                    <RiskMeter score={r.avg_risk} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title={t('consumption_clusters')} hint="K-Means">
          {clusters.map((c) => (
            <div className="stat-line" key={c.cluster}>
              <div>
                <b>{c.label}</b>
                <div className="muted" style={{ fontSize: 11 }}>
                  {c.size} {t('customers_word')} · {(c.theft_rate * 100).toFixed(0)}%{' '}
                  {t('theft_rate')}
                </div>
              </div>
              <div className="row">
                <RiskBadge
                  band={
                    c.avg_risk >= 55 ? 'high' : c.avg_risk >= 35 ? 'medium' : 'low'
                  }
                />
                <b>{c.avg_risk.toFixed(0)}</b>
              </div>
            </div>
          ))}
        </Card>
      </div>
    </>
  )
}
