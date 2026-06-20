'use client'

import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { TrendingUp } from 'lucide-react'
import { EmptyState, ErrorState, LoadingState } from '@/components/AsyncState'
import { Card, Reveal, SectionHeader } from '@/components/primitives'
import { api, BAND_COLORS, type RiskBand } from '@/lib/api'
import { useAsyncData } from '@/lib/hooks'
import { eur, num } from '@/lib/utils'

const BAND_LABELS: Record<RiskBand, string> = {
  critical: 'Critical risk',
  high: 'High risk',
  medium: 'Medium risk',
  low: 'Low risk',
}

export default function FinancePage() {
  const statsQ = useAsyncData(() => api.stats(), [])

  if (statsQ.loading) {
    return <LoadingState label="Loading loss analytics…" className="min-h-[60vh]" />
  }
  if (statsQ.error || !statsQ.data) {
    return (
      <ErrorState
        message={statsQ.error?.message ?? 'Data source unavailable'}
        onRetry={statsQ.reload}
      />
    )
  }

  const stats = statsQ.data
  const atRiskShare = stats.total_customers
    ? stats.high_risk_count / stats.total_customers
    : 0
  const recoveryProbability = Math.round(stats.model_metrics.recall * 100)
  const expectedRecovery = stats.estimated_annual_loss_all * stats.model_metrics.recall

  const lossBreakdown = (['critical', 'high', 'medium', 'low'] as RiskBand[])
    .map((band) => ({
      name: BAND_LABELS[band],
      value: stats.risk_bands[band] ?? 0,
      color: BAND_COLORS[band],
    }))
    .filter((d) => d.value > 0)

  if (lossBreakdown.length === 0) {
    return (
      <EmptyState
        title="No loss data available"
        description="Connect the VoltGuard API and ensure customers have been analyzed."
      />
    )
  }

  const totalBandCustomers = lossBreakdown.reduce((s, d) => s + d.value, 0)

  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="px-1 text-[22px] font-800 tracking-tight text-ink">Loss predictor</h1>
        <p className="mt-1 px-1 text-[12.5px] font-500 text-ink-soft">
          Revenue-loss exposure computed from live risk scores across {num(stats.total_customers)} customers.
        </p>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-brand-700 via-brand to-[#5FA98A] p-6 text-white shadow-[0_18px_50px_-16px_rgba(11,139,130,0.5)]">
          <div className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <span className="pill bg-white/20 text-white">
              <TrendingUp className="h-3.5 w-3.5" /> Portfolio exposure
            </span>
            <p className="mt-4 text-[13px] font-600 text-white/85">Estimated annual loss (high-risk cohort)</p>
            <p className="text-[40px] font-800 leading-none tracking-tight">
              {eur(stats.estimated_annual_loss_all)} {stats.currency}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/15 p-3 backdrop-blur-sm">
                <span className="text-[11px] font-600 text-white/85">High-risk customers</span>
                <p className="mt-1 text-[22px] font-800">{num(stats.high_risk_count)}</p>
                <p className="text-[10px] text-white/70">{(atRiskShare * 100).toFixed(1)}% of portfolio</p>
              </div>
              <div className="rounded-2xl bg-white/15 p-3 backdrop-blur-sm">
                <span className="text-[11px] font-600 text-white/85">Model recall (recovery potential)</span>
                <p className="mt-1 text-[22px] font-800">{recoveryProbability}%</p>
                <p className="text-[10px] text-white/70">{eur(expectedRecovery)} expected</p>
              </div>
            </div>
          </div>
        </div>
      </Reveal>

      <div>
        <SectionHeader title="Customers by risk band" />
        <Reveal delay={0.05}>
          <Card hover={false}>
            <div className="flex items-center gap-4">
              <div className="relative h-[140px] w-[140px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={lossBreakdown}
                      dataKey="value"
                      innerRadius={44}
                      outerRadius={64}
                      paddingAngle={3}
                      stroke="none"
                      startAngle={90}
                      endAngle={-270}
                    >
                      {lossBreakdown.map((d) => (
                        <Cell key={d.name} fill={d.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[18px] font-800 text-ink">{num(totalBandCustomers)}</span>
                  <span className="text-[10px] font-600 text-ink-soft">customers</span>
                </div>
              </div>
              <div className="flex-1 space-y-2.5">
                {lossBreakdown.map((d) => (
                  <div key={d.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[13px] font-600 text-ink">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                      {d.name}
                    </span>
                    <span className="text-[13px] font-700 text-ink-soft">{num(d.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </Reveal>
      </div>

      <Reveal delay={0.05}>
        <Card hover={false}>
          <div className="grid grid-cols-2 gap-4 text-center">
            <div>
              <p className="text-[11px] font-600 text-ink-soft">Average risk score</p>
              <p className="text-[24px] font-800 text-brand">{stats.avg_risk.toFixed(1)}</p>
            </div>
            <div>
              <p className="text-[11px] font-600 text-ink-soft">Open alerts</p>
              <p className="text-[24px] font-800 text-danger">{num(stats.open_alerts)}</p>
            </div>
          </div>
        </Card>
      </Reveal>
    </div>
  )
}
