import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api, BAND_COLORS, type ConsumptionAnalysis, type CustomerDetail } from '../api'
import { Card, FactorBars, RiskBadge, Spinner } from '../components'
import { useI18n } from '../i18n'

function eventClass(type: string) {
  if (type.includes('spike') || type.includes('high')) return 'spike'
  if (type.includes('drop') || type.includes('low')) return 'drop'
  return 'volatility'
}

export default function CaseDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { t } = useI18n()
  const [c, setC] = useState<CustomerDetail | null>(null)
  const [analysis, setAnalysis] = useState<ConsumptionAnalysis | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const load = () => {
    if (!id) return
    api.customer(id).then(setC).catch(() => setC(null))
    api.customerAnalysis(id).then(setAnalysis).catch(() => setAnalysis(null))
  }
  useEffect(load, [id])

  if (!c) return <Spinner />

  const chartData = c.timeseries.map((d, i) => ({
    date: d.date.slice(5),
    kwh: d.kwh,
    peer: c.peer_benchmark[i]?.kwh ?? null,
  }))

  const act = async (outcome: 'confirmed' | 'cleared') => {
    setBusy(true)
    setMsg('')
    try {
      const insp = await api.createInspection({
        customer_id: c.id,
        assigned_to: 'Field team A',
        status: 'inspected',
      })
      await api.updateInspection(insp.id, { outcome })
      setMsg(
        outcome === 'confirmed'
          ? '✓ Theft confirmed — models retrained (adaptive learning).'
          : '✓ Case cleared — models retrained (adaptive learning).',
      )
      load()
    } finally {
      setBusy(false)
    }
  }

  const schedule = async () => {
    setBusy(true)
    await api.createInspection({
      customer_id: c.id,
      assigned_to: 'Field team A',
      status: 'assigned',
      scheduled_for: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    })
    setMsg('✓ Inspection scheduled.')
    setBusy(false)
    load()
  }

  const explanations = analysis?.explanations?.length
    ? analysis.explanations
    : c.primary_factor
      ? [c.primary_factor]
      : []

  return (
    <>
      <div className="page-head">
        <div>
          <button className="btn ghost" onClick={() => nav(-1)} style={{ marginBottom: 10 }}>
            ← {t('back')}
          </button>
          <h2>{c.name}</h2>
          <div className="sub">
            {c.id} · {c.district} · {c.segment}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 40, fontWeight: 800, color: BAND_COLORS[c.risk_band] }}>
            {c.risk_score.toFixed(0)}
          </div>
          <RiskBadge band={c.risk_band} />
        </div>
      </div>

      {explanations.length > 0 && (
        <div style={{ marginBottom: 18 }}>
          <Card title={t('alert_explanations')} hint={t('why_flagged')}>
            <ul className="explanation-list">
              {explanations.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      <div className="grid cols-2">
        <Card title={t('consumption')} hint={`vs. ${t('peer_benchmark')}`}>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="cust" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4f8cff" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="#4f8cff" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#243049" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: '#5d6b88', fontSize: 10 }}
                interval={Math.floor(chartData.length / 8)}
              />
              <YAxis tick={{ fill: '#5d6b88', fontSize: 10 }} />
              <RTooltip
                contentStyle={{
                  background: '#141b2b',
                  border: '1px solid #243049',
                  borderRadius: 10,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area
                type="monotone"
                dataKey="kwh"
                name={t('consumption')}
                stroke="#4f8cff"
                strokeWidth={2}
                fill="url(#cust)"
              />
              <Line
                type="monotone"
                dataKey="peer"
                name={t('peer_benchmark')}
                stroke="#38e1c6"
                strokeWidth={1.6}
                strokeDasharray="5 4"
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card title={t('explainability')} hint={t('why_flagged')}>
          <FactorBars factors={c.factors} />
          <div className="stat-line" style={{ marginTop: 6 }}>
            <span className="muted">{t('fraud_prob')}</span>
            <b>{(c.fraud_probability * 100).toFixed(1)}%</b>
          </div>
          <div className="stat-line">
            <span className="muted">{t('anomaly')}</span>
            <b>{(c.anomaly_score * 100).toFixed(0)}%</b>
          </div>
          <div className="stat-line">
            <span className="muted">{t('cluster')}</span>
            <b>#{c.cluster}</b>
          </div>
        </Card>
      </div>

      {analysis && (
        <div className="grid cols-2" style={{ marginTop: 18 }}>
          <Card title={t('monthly_trend')} hint={t('historical_analysis')}>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={analysis.analysis.monthly}>
                <CartesianGrid stroke="#243049" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#5d6b88', fontSize: 10 }} />
                <YAxis tick={{ fill: '#5d6b88', fontSize: 10 }} />
                <RTooltip
                  contentStyle={{
                    background: '#141b2b',
                    border: '1px solid #243049',
                    borderRadius: 10,
                  }}
                />
                <Bar dataKey="kwh" fill="#4f8cff" radius={[6, 6, 0, 0]} name="kWh" />
              </BarChart>
            </ResponsiveContainer>
            <div className="stat-line" style={{ marginTop: 8 }}>
              <span className="muted">Baseline avg</span>
              <b>{analysis.analysis.summary.baseline_avg_kwh.toFixed(1)} kWh/day</b>
            </div>
            <div className="stat-line">
              <span className="muted">Recent avg</span>
              <b>{analysis.analysis.summary.recent_avg_kwh.toFixed(1)} kWh/day</b>
            </div>
            <div className="stat-line">
              <span className="muted">Change</span>
              <b style={{ color: analysis.analysis.summary.change_pct < -15 ? '#ff3b6b' : undefined }}>
                {analysis.analysis.summary.change_pct > 0 ? '+' : ''}
                {analysis.analysis.summary.change_pct.toFixed(1)}%
              </b>
            </div>
          </Card>

          <Card title={t('detected_events')} hint={t('peer_area')}>
            {analysis.analysis.events.length === 0 ? (
              <p className="muted" style={{ fontSize: 13 }}>No significant spikes or drops detected.</p>
            ) : (
              analysis.analysis.events.map((ev, i) => (
                <div className="stat-line" key={i} style={{ alignItems: 'flex-start' }}>
                  <span className={`event-chip ${eventClass(ev.type)}`}>{ev.type}</span>
                  <span style={{ fontSize: 13, flex: 1, textAlign: 'right' }}>{ev.message}</span>
                </div>
              ))
            )}
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              <div className="stat-line">
                <span className="muted">Peer comparison</span>
                <b>{analysis.peer_comparison.message}</b>
              </div>
              <div className="stat-line">
                <span className="muted">Area context</span>
                <b>{analysis.district_context.message}</b>
              </div>
            </div>
          </Card>
        </div>
      )}

      <div className="grid cols-2" style={{ marginTop: 18 }}>
        <Card title={t('nav_customers')}>
          <div className="stat-line">
            <span className="muted">{t('feeder')}</span>
            <b>{c.feeder_id}</b>
          </div>
          <div className="stat-line">
            <span className="muted">Transformer</span>
            <b>{c.transformer_id}</b>
          </div>
          <div className="stat-line">
            <span className="muted">{t('contract')}</span>
            <b>{c.contract_kw} kW</b>
          </div>
          <div className="stat-line">
            <span className="muted">Meter installed</span>
            <b>{c.meter_installed}</b>
          </div>
          <div className="stat-line">
            <span className="muted">GPS</span>
            <b>
              {c.lat.toFixed(4)}, {c.lon.toFixed(4)}
            </b>
          </div>
        </Card>

        <Card title={t('schedule_inspection')}>
          <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
            {t('retrain_note')}
          </p>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button className="btn" onClick={schedule} disabled={busy}>
              {t('schedule_inspection')}
            </button>
            <button className="btn danger" onClick={() => act('confirmed')} disabled={busy}>
              {t('confirm_theft')}
            </button>
            <button className="btn success" onClick={() => act('cleared')} disabled={busy}>
              {t('clear_case')}
            </button>
          </div>
          {msg && (
            <div
              style={{
                marginTop: 14,
                padding: '10px 12px',
                background: 'rgba(57,217,138,0.12)',
                border: '1px solid rgba(57,217,138,0.3)',
                borderRadius: 9,
                fontSize: 13,
                color: BAND_COLORS.low,
              }}
            >
              {msg}
            </div>
          )}
          {c.inspections.length > 0 && (
            <div style={{ marginTop: 16 }}>
              {c.inspections.map((i) => (
                <div className="stat-line" key={i.id}>
                  <span className="muted">{i.id}</span>
                  <span>
                    {i.status}
                    {i.outcome ? ` · ${i.outcome}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  )
}
