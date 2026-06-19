import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api, BAND_COLORS, type CustomerDetail } from '../api'
import { Card, FactorBars, RiskBadge, Spinner } from '../components'
import { useI18n } from '../i18n'

export default function CaseDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { t } = useI18n()
  const [c, setC] = useState<CustomerDetail | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const load = () => {
    if (id) api.customer(id).then(setC)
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
        status: 'completed',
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
      status: 'scheduled',
      scheduled_for: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    })
    setMsg('✓ Inspection scheduled.')
    setBusy(false)
    load()
  }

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
