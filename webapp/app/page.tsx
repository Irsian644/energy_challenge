'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Activity,
  ArrowUpRight,
  ChevronRight,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react'
import { Card, Reveal, RiskBadge, SectionHeader } from '@/components/primitives'
import { RiskMap } from '@/components/RiskMap'
import { cities, hero, topRiskAreas } from '@/lib/data'
import { eur, num, RISK_COLORS } from '@/lib/utils'

export default function DashboardPage() {
  const router = useRouter()

  return (
    <div className="space-y-6">
      {/* Heading */}
      <Reveal>
        <h1 className="px-1 text-[26px] font-800 leading-[1.15] tracking-tight text-ink">
          Detect Energy Loss
          <br />
          <span className="text-brand">Before It Happens</span>
        </h1>
        <p className="mt-2 px-1 text-[13.5px] font-500 leading-relaxed text-ink-soft">
          AI-powered electricity theft detection and anomaly monitoring.
        </p>
      </Reveal>

      {/* Hero card */}
      <Reveal delay={0.05}>
        <div className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-brand-600 via-brand to-brand-400 p-6 text-white shadow-glow">
          <div className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-16 -left-8 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <span className="pill bg-white/20 text-white">
                <Activity className="h-3.5 w-3.5" /> Live monitoring
              </span>
              <span className="pill bg-white/15 text-white">
                <TrendingUp className="h-3.5 w-3.5" /> +12.4%
              </span>
            </div>
            <p className="mt-5 text-[13px] font-600 text-white/80">Potential losses · 30 days</p>
            <p className="text-[40px] font-800 leading-none tracking-tight">{eur(hero.potentialLosses)}</p>

            <Sparkline />

            <div className="mt-5 grid grid-cols-2 gap-3">
              <MiniStat label="Total customers" value={num(hero.totalCustomers)} icon={<Users className="h-4 w-4" />} />
              <MiniStat label="Recovery rate" value="92%" icon={<ArrowUpRight className="h-4 w-4" />} />
            </div>
          </div>
        </div>
      </Reveal>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-3">
        <Reveal delay={0.1}>
          <StatTile
            tone="warning"
            icon={<Activity className="h-5 w-5" />}
            label="Active anomalies"
            value={num(hero.activeAnomalies)}
          />
        </Reveal>
        <Reveal delay={0.15}>
          <StatTile
            tone="danger"
            icon={<ShieldAlert className="h-5 w-5" />}
            label="High-risk cases"
            value={num(hero.highRiskCases)}
          />
        </Reveal>
      </div>

      {/* Map */}
      <div>
        <SectionHeader
          title="Risk heatmap"
          action={
            <Link href="/map" className="pill bg-brand/10 text-brand">
              Full map <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <Reveal delay={0.1}>
          <Card hover={false} className="p-3">
            <RiskMap points={cities} height={290} onSelect={() => router.push('/map')} />
            <div className="mt-3 flex items-center justify-center gap-4 pb-1">
              {(['low', 'medium', 'high'] as const).map((l) => (
                <span key={l} className="flex items-center gap-1.5 text-[11px] font-600 text-ink-soft">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: RISK_COLORS[l].solid }} />
                  {RISK_COLORS[l].label}
                </span>
              ))}
            </div>
          </Card>
        </Reveal>
      </div>

      {/* Top risk areas */}
      <div>
        <SectionHeader title="Top risk areas" />
        <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
          {topRiskAreas.map((c, i) => {
            const col = RISK_COLORS[c.level]
            return (
              <Reveal key={c.id} delay={0.1 + i * 0.05}>
                <button
                  onClick={() => router.push('/customer')}
                  className="card w-[208px] shrink-0 p-4 text-left"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[15px] font-700 text-ink">{c.name}</span>
                    <RiskBadge level={c.level} score={c.riskScore} />
                  </div>
                  <div className="mt-4 space-y-2.5">
                    <Row label="Potential loss" value={eur(c.potentialLoss)} />
                    <Row label="Suspicious" value={num(c.suspicious)} />
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-500 text-ink-soft">Priority</span>
                      <span className="pill" style={{ background: col.soft, color: col.text }}>
                        {c.priority}
                      </span>
                    </div>
                  </div>
                </button>
              </Reveal>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function MiniStat({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/15 p-3 backdrop-blur-sm">
      <div className="flex items-center gap-1.5 text-white/80">
        {icon}
        <span className="text-[11px] font-600">{label}</span>
      </div>
      <p className="mt-1 text-[18px] font-800">{value}</p>
    </div>
  )
}

function StatTile({
  tone,
  icon,
  label,
  value,
}: {
  tone: 'warning' | 'danger'
  icon: React.ReactNode
  label: string
  value: string
}) {
  const map = {
    warning: { soft: '#FBF0D6', solid: '#E0B057' },
    danger: { soft: '#FAE2DD', solid: '#E07A6B' },
  }[tone]
  return (
    <div className="card p-4">
      <div className="icon-chip" style={{ background: map.soft, color: map.solid }}>
        {icon}
      </div>
      <p className="mt-3 text-[24px] font-800 tracking-tight text-ink">{value}</p>
      <p className="text-[12px] font-600 text-ink-soft">{label}</p>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[12px] font-500 text-ink-soft">{label}</span>
      <span className="text-[13px] font-700 text-ink">{value}</span>
    </div>
  )
}

function Sparkline() {
  const pts = [22, 26, 21, 30, 27, 34, 31, 40, 44, 39, 48, 52]
  const max = Math.max(...pts)
  const w = 280
  const h = 48
  const step = w / (pts.length - 1)
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${i * step} ${h - (p / max) * h}`).join(' ')
  const area = `${d} L ${w} ${h} L 0 ${h} Z`
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-4 h-12 w-full" preserveAspectRatio="none">
      <defs>
        <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#spark)" />
      <path d={d} fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
