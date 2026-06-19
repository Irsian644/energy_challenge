'use client'

import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { Area, AreaChart, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, TrendingUp } from 'lucide-react'
import { Card, Reveal, SectionHeader } from '@/components/primitives'
import { finance, lossBreakdown, recoveryProjection } from '@/lib/data'
import { eur } from '@/lib/utils'

export default function FinancePage() {
  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="px-1 text-[22px] font-800 tracking-tight text-ink">Loss predictor</h1>
        <p className="mt-1 px-1 text-[12.5px] font-500 text-ink-soft">
          AI revenue-loss estimation & recovery forecast.
        </p>
      </Reveal>

      {/* Hero */}
      <Reveal delay={0.05}>
        <div className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-brand-700 via-brand to-[#5FA98A] p-6 text-white shadow-[0_18px_50px_-16px_rgba(11,139,130,0.5)]">
          <div className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <span className="pill bg-white/20 text-white">
              <TrendingUp className="h-3.5 w-3.5" /> Forecast · this customer
            </span>
            <p className="mt-4 text-[13px] font-600 text-white/85">Estimated annual loss</p>
            <p className="text-[40px] font-800 leading-none tracking-tight">{eur(finance.estimatedAnnualLoss)}</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/15 p-3 backdrop-blur-sm">
                <div className="flex items-center gap-1 text-white/85">
                  <ArrowUpRight className="h-4 w-4" />
                  <span className="text-[11px] font-600">Recovery probability</span>
                </div>
                <p className="mt-1 text-[22px] font-800">{finance.recoveryProbability}%</p>
              </div>
              <div className="rounded-2xl bg-white/15 p-3 backdrop-blur-sm">
                <div className="flex items-center gap-1 text-white/85">
                  <ArrowDownRight className="h-4 w-4" />
                  <span className="text-[11px] font-600">Expected recovery</span>
                </div>
                <p className="mt-1 text-[22px] font-800">{eur(finance.expectedRecovery)}</p>
              </div>
            </div>
          </div>
        </div>
      </Reveal>

      {/* Recovery projection */}
      <div>
        <SectionHeader title="Recovery projection" action={<span className="text-[11px] font-600 text-ink-soft">7 months</span>} />
        <Reveal delay={0.05}>
          <Card hover={false}>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={recoveryProjection} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="loss" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#E07A6B" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#E07A6B" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="rec" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4FAE7E" stopOpacity={0.34} />
                      <stop offset="100%" stopColor="#4FAE7E" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" tickLine={false} axisLine={false} dy={6} />
                  <YAxis tickLine={false} axisLine={false} width={44} />
                  <Tooltip formatter={(v: number, n) => [eur(v), n === 'loss' ? 'Loss' : 'Recovered']} />
                  <Area type="monotone" dataKey="loss" stroke="#E07A6B" strokeWidth={2.5} fill="url(#loss)" dot={false} />
                  <Area type="monotone" dataKey="recovered" stroke="#4FAE7E" strokeWidth={3} fill="url(#rec)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-1 flex items-center justify-center gap-4">
              <Legend color="#E07A6B" label="Outstanding loss" />
              <Legend color="#4FAE7E" label="Recovered revenue" />
            </div>
          </Card>
        </Reveal>
      </div>

      {/* Loss breakdown */}
      <div>
        <SectionHeader title="Loss by theft type" />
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
                  <span className="text-[18px] font-800 text-ink">{eur(finance.estimatedAnnualLoss)}</span>
                  <span className="text-[10px] font-600 text-ink-soft">total / yr</span>
                </div>
              </div>
              <div className="flex-1 space-y-2.5">
                {lossBreakdown.map((d) => (
                  <div key={d.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[13px] font-600 text-ink">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                      {d.name}
                    </span>
                    <span className="text-[13px] font-700 text-ink-soft">{eur(d.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </Reveal>
      </div>
    </div>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] font-600 text-ink-soft">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  )
}
