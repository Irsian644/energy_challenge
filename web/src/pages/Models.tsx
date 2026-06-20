import { useEffect, useState } from 'react'
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts'
import { api, type Cluster, type Stats } from '../api'
import { Card, Spinner } from '../components'
import { useI18n } from '../i18n'

export default function Models() {
  const { t } = useI18n()
  const [stats, setStats] = useState<Stats | null>(null)
  const [clusters, setClusters] = useState<Cluster[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    Promise.all([
      api.stats().then(setStats).catch(() => setStats(null)),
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
  const m = stats.model_metrics

  const radar = [
    { metric: t('precision'), value: m.precision },
    { metric: t('recall'), value: m.recall },
    { metric: t('f1'), value: m.f1 },
    { metric: t('auc'), value: m.roc_auc },
  ]

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('nav_models')}</h2>
          <div className="sub">{t('model_performance')} · 5-fold cross-validation</div>
        </div>
      </div>

      <div className="grid cols-2">
        <Card title={t('model_performance')} hint="out-of-fold">
          <div className="grid kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <Metric label={t('precision')} value={m.precision} />
            <Metric label={t('recall')} value={m.recall} />
            <Metric label={t('f1')} value={m.f1} />
            <Metric label={t('auc')} value={m.roc_auc} />
          </div>
        </Card>

        <Card title={t('model_performance')}>
          <ResponsiveContainer width="100%" height={240}>
            <RadarChart data={radar}>
              <PolarGrid stroke="#243049" />
              <PolarAngleAxis dataKey="metric" tick={{ fill: '#8a98b5', fontSize: 12 }} />
              <Radar
                dataKey="value"
                stroke="#4f8cff"
                fill="#4f8cff"
                fillOpacity={0.4}
              />
            </RadarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid cols-2" style={{ marginTop: 18 }}>
        <Card title={t('model_stack')}>
          {m.model_stack.map((s, i) => (
            <div className="stat-line" key={s}>
              <span>
                <b>{i + 1}.</b> {s}
              </span>
            </div>
          ))}
          <div className="stat-line">
            <span className="muted">Fusion weights</span>
            <b>
              supervised {m.fusion_weights.supervised} · anomaly{' '}
              {m.fusion_weights.anomaly}
            </b>
          </div>
          <div className="stat-line">
            <span className="muted">Training population</span>
            <b>
              {m.n_customers} ({m.n_flagged_truth} flagged)
            </b>
          </div>
        </Card>

        <Card title={t('consumption_clusters')} hint="K-Means peer groups">
          {clusters.map((c) => (
            <div className="stat-line" key={c.cluster}>
              <span>
                <b>{c.label}</b>
                <div className="muted" style={{ fontSize: 11 }}>
                  {c.size} {t('customers_word')} · {c.avg_mean_kwh} kWh avg
                </div>
              </span>
              <b>{c.avg_risk.toFixed(0)}</b>
            </div>
          ))}
        </Card>
      </div>
    </>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="card kpi" style={{ boxShadow: 'none' }}>
      <div className="label">{label}</div>
      <div className="value" style={{ fontSize: 26 }}>
        {(value * 100).toFixed(1)}%
      </div>
    </div>
  )
}
