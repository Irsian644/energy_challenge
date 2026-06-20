'use client'

import { useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  Activity,
  MapPin,
  Sparkles,
  TrendingDown,
  Users,
  type LucideIcon,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { EmptyState, ErrorState, LoadingState } from '@/components/AsyncState'
import { Card, Reveal, SectionHeader } from '@/components/primitives'
import { RiskGauge } from '@/components/RiskGauge'
import { api, type CustomerDetail } from '@/lib/api'
import { useAsyncData } from '@/lib/hooks'
import { RISK_COLORS, riskLevel } from '@/lib/utils'

const REASON_ICONS: Record<string, LucideIcon> = {
  'trending-down': TrendingDown,
  users: Users,
  activity: Activity,
  'map-pin': MapPin,
}

export default function CustomerPageInner() {
  const params = useSearchParams()
  const idParam = params.get('id')

  const { data: customer, error, loading, reload } = useAsyncData(async () => {
    if (idParam) return api.customer(idParam)
    const list = await api.customers('?sort=risk_desc&limit=1')
    const top = list.items[0]
    if (!top) throw new Error('No customers in database')
    return api.customer(top.id)
  }, [idParam])

  const chartData = useMemo(() => {
    if (!customer) return []
    return customer.timeseries.map((t, i) => ({
      month: t.date.slice(5, 7),
      kwh: t.kwh,
      peer: customer.peer_benchmark[i]?.kwh ?? t.kwh * 0.9,
      anomaly: t.kwh > (customer.peer_benchmark[i]?.kwh ?? 0) * 1.35,
    }))
  }, [customer])

  const anomaly = chartData.find((d) => d.anomaly)

  if (loading) return <LoadingState label="Loading investigation profile…" className="min-h-[60vh]" />
  if (error || !customer) {
    return <ErrorState message={error?.message ?? 'Customer not found'} onRetry={reload} />
  }

  return <CustomerView customer={customer} chartData={chartData} anomaly={anomaly} />
}

function CustomerView({
  customer,
  chartData,
  anomaly,
}: {
  customer: CustomerDetail
  chartData: { month: string; kwh: number; peer: number; anomaly: boolean }[]
  anomaly?: { month: string; kwh: number }
}) {
  const level = riskLevel(customer.risk_score)
  const col = RISK_COLORS[level]
  const verdict =
    customer.primary_factor ??
    customer.factors[0]?.label ??
    'Elevated consumption pattern detected by ensemble AI models.'

  return (
    <div className="space-y-6">
      <Reveal>
        <div className="flex items-center justify-between px-1">
          <h1 className="text-[22px] font-800 tracking-tight text-ink md:text-[28px]">Investigation</h1>
          <span className="pill bg-brand/10 text-brand">Case #{customer.id}</span>
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <Card hover={false} className="glass-card overflow-hidden p-0">
          <div className="flex items-center gap-4 bg-gradient-to-br from-white/90 to-brand/5 p-5">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-brand to-brand-400 text-[22px] font-800 text-white shadow-glow">
              {customer.name[0]}
            </div>
            <div className="flex-1">
              <p className="text-[11px] font-700 uppercase tracking-wider text-ink-soft">Customer</p>
              <p className="text-[20px] font-800 tracking-tight text-ink">{customer.name}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <span className="pill bg-surface-3 text-ink-soft">
                  <MapPin className="h-3 w-3" /> {customer.district}
                </span>
                <span className="pill bg-surface-3 text-ink-soft">{customer.segment}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center px-5 pb-6 pt-2">
            <RiskGauge score={customer.risk_score} />
            <div className="mt-4 w-full rounded-3xl border border-danger/20 bg-danger/5 p-4">
              <div className="flex items-center gap-2">
                <span className="icon-chip h-8 w-8 bg-danger/10 text-danger">
                  <Sparkles className="h-4 w-4" />
                </span>
                <span className="text-[11px] font-700 uppercase tracking-wider text-danger">AI verdict</span>
              </div>
              <p className="mt-2 text-[15px] font-700 leading-snug text-ink">{verdict}</p>
            </div>
          </div>
        </Card>
      </Reveal>

      <div>
        <SectionHeader title="12-month consumption" />
        <Reveal delay={0.1}>
          <Card hover={false} className="glass-card p-4">
            {chartData.length === 0 ? (
              <EmptyState title="No consumption history" description="Timeseries data unavailable for this customer." />
            ) : (
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="cons" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0B8B82" stopOpacity={0.32} />
                        <stop offset="100%" stopColor="#0B8B82" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="month" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} width={36} />
                    <Tooltip />
                    <Area type="monotone" dataKey="kwh" stroke="#0B8B82" strokeWidth={3} fill="url(#cons)" dot={false} />
                    {anomaly && (
                      <ReferenceDot x={anomaly.month} y={anomaly.kwh} r={7} fill="#E07A6B" stroke="#fff" strokeWidth={3} />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </Reveal>
      </div>

      <div>
        <SectionHeader title="Explainable AI factors" />
        <div className="space-y-3">
          {customer.factors.length === 0 ? (
            <EmptyState title="No factor breakdown" />
          ) : (
            customer.factors.slice(0, 4).map((r, i) => {
              const Icon = REASON_ICONS[r.feature] ?? Activity
              return (
                <Reveal key={r.feature} delay={0.08 + i * 0.05}>
                  <Card className="glass-card flex items-start gap-3 p-4">
                    <span className="icon-chip bg-brand/10 text-brand">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="flex-1">
                      <p className="text-[14px] font-700 text-ink">{r.label}</p>
                      <p className="mt-1 text-[12px] font-500 text-ink-soft">
                        Deviation {r.deviation.toFixed(2)}σ · contribution {(r.contribution * 100).toFixed(0)}%
                      </p>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.min(100, r.contribution * 130)}%`, background: col.solid }}
                        />
                      </div>
                    </div>
                  </Card>
                </Reveal>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
