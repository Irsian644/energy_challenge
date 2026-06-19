'use client'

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
import { Card, Reveal, SectionHeader } from '@/components/primitives'
import { RiskGauge } from '@/components/RiskGauge'
import { aiReasons, consumption12m, customer } from '@/lib/data'
import { RISK_COLORS } from '@/lib/utils'

const REASON_ICONS: Record<string, LucideIcon> = {
  'trending-down': TrendingDown,
  users: Users,
  activity: Activity,
  'map-pin': MapPin,
}

export default function CustomerPage() {
  const anomaly = consumption12m.find((d) => d.anomaly)

  return (
    <div className="space-y-6">
      <Reveal>
        <div className="flex items-center justify-between px-1">
          <h1 className="text-[22px] font-800 tracking-tight text-ink">Investigation</h1>
          <span className="pill bg-brand/10 text-brand">Case #{customer.id}</span>
        </div>
      </Reveal>

      {/* Profile card */}
      <Reveal delay={0.05}>
        <Card hover={false} className="overflow-hidden p-0">
          <div className="flex items-center gap-4 bg-gradient-to-br from-slate-50 to-white p-5">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-brand to-brand-400 text-[22px] font-800 text-white shadow-glow">
              {customer.location[0]}
            </div>
            <div className="flex-1">
              <p className="text-[11px] font-700 uppercase tracking-wider text-ink-soft">Customer ID</p>
              <p className="text-[20px] font-800 tracking-tight text-ink">{customer.id}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <span className="pill bg-slate-100 text-ink-soft">
                  <MapPin className="h-3 w-3" /> {customer.location}
                </span>
                <span className="pill bg-slate-100 text-ink-soft">{customer.type}</span>
              </div>
            </div>
          </div>

          {/* Gauge + verdict */}
          <div className="flex flex-col items-center px-5 pb-6 pt-2">
            <RiskGauge score={customer.riskScore} />
            <div className="mt-4 w-full rounded-3xl border border-danger/20 bg-danger/5 p-4">
              <div className="flex items-center gap-2">
                <span className="icon-chip h-8 w-8 bg-danger/10 text-danger">
                  <Sparkles className="h-4 w-4" />
                </span>
                <span className="text-[11px] font-700 uppercase tracking-wider text-danger">AI verdict</span>
              </div>
              <p className="mt-2 text-[15px] font-700 leading-snug text-ink">{customer.verdict}</p>
            </div>
          </div>
        </Card>
      </Reveal>

      {/* Consumption history */}
      <div>
        <SectionHeader title="Consumption history" action={<span className="text-[11px] font-600 text-ink-soft">Last 12 months</span>} />
        <Reveal delay={0.05}>
          <Card hover={false}>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={consumption12m} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cons" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0B8B82" stopOpacity={0.32} />
                      <stop offset="100%" stopColor="#0B8B82" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" tickLine={false} axisLine={false} dy={6} />
                  <YAxis tickLine={false} axisLine={false} width={42} />
                  <Tooltip
                    cursor={{ stroke: '#CBD5E1', strokeDasharray: '4 4' }}
                    formatter={(v: number) => [`${v} kWh`, 'Usage']}
                  />
                  <Area
                    type="monotone"
                    dataKey="kwh"
                    stroke="#0B8B82"
                    strokeWidth={3}
                    fill="url(#cons)"
                    dot={false}
                    activeDot={{ r: 5 }}
                  />
                  {anomaly && (
                    <ReferenceDot
                      x={anomaly.month}
                      y={anomaly.kwh}
                      r={7}
                      fill="#E07A6B"
                      stroke="#fff"
                      strokeWidth={3}
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-2xl bg-danger/5 px-3 py-2">
              <span className="h-2 w-2 rounded-full bg-danger" />
              <span className="text-[12px] font-600 text-ink-soft">
                Anomaly detected in <b className="text-ink">{anomaly?.month}</b> — usage dropped sharply.
              </span>
            </div>
          </Card>
        </Reveal>
      </div>

      {/* AI explanation */}
      <div>
        <SectionHeader title="Why this was flagged" />
        <Reveal delay={0.05}>
          <Card hover={false} className="space-y-3">
            <div className="flex items-center gap-2.5 rounded-3xl bg-gradient-to-br from-brand/5 to-brand-400/5 p-3">
              <span className="icon-chip bg-gradient-to-br from-brand to-brand-400 text-white shadow-glow">
                <Sparkles className="h-5 w-5" />
              </span>
              <p className="text-[12.5px] font-600 leading-snug text-ink-soft">
                VoltGuard AI analysed consumption behaviour, peer benchmarks and geography.
              </p>
            </div>
            {aiReasons.map((r, i) => {
              const Icon = REASON_ICONS[r.icon]
              const c = RISK_COLORS[r.tone]
              return (
                <Reveal key={i} delay={0.1 + i * 0.06}>
                  <div className="flex items-start gap-3 rounded-3xl border border-slate-100 p-3">
                    <span className="icon-chip shrink-0" style={{ background: c.soft, color: c.text }}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[14px] font-700 text-ink">{r.title}</p>
                        <span className="pill shrink-0" style={{ background: c.soft, color: c.text }}>
                          {r.tone}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[12px] font-500 leading-snug text-ink-soft">{r.detail}</p>
                    </div>
                  </div>
                </Reveal>
              )
            })}
          </Card>
        </Reveal>
      </div>
    </div>
  )
}
