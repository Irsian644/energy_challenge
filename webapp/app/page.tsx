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
import { EmptyState, ErrorState, LoadingState } from '@/components/AsyncState'
import { LiveMap } from '@/components/LiveMap'
import { Card, Reveal, RiskBadge, SectionHeader } from '@/components/primitives'
import { api, type Neighborhood } from '@/lib/api'
import { useAsyncData } from '@/lib/hooks'
import { eur, num, RISK_COLORS, riskLevel } from '@/lib/utils'

export default function DashboardPage() {
  const router = useRouter()
  const statsQ = useAsyncData(() => api.stats(), [])
  const hoodsQ = useAsyncData(() => api.neighborhoods(), [])

  if (statsQ.loading) {
    return <LoadingState label="Loading live dashboard…" className="min-h-[60vh]" />
  }
  if (statsQ.error || !statsQ.data) {
    return <ErrorState message={statsQ.error?.message ?? 'Failed to load stats'} onRetry={statsQ.reload} />
  }

  const stats = statsQ.data
  const hoods = hoodsQ.data ?? []
  const activeAnomalies = stats.open_alerts
  const highRisk = stats.high_risk_count

  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="px-1 text-[26px] font-800 leading-[1.15] tracking-tight text-ink md:text-[32px]">
          Detect Energy Loss
          <br />
          <span className="bg-gradient-to-r from-brand to-leaf bg-clip-text text-transparent">Before It Happens</span>
        </h1>
        <p className="mt-2 px-1 text-[13.5px] font-500 leading-relaxed text-ink-soft">
          AI-powered electricity theft detection — live data from VoltGuard API.
        </p>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="glass-card relative overflow-hidden p-6 text-white">
          <div className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-16 -left-8 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          <div
            className="absolute inset-0 opacity-90"
            style={{ background: 'linear-gradient(135deg, #08786F 0%, #0B8B82 45%, #4FAE7E 100%)' }}
          />
          <div className="relative">
            <div className="flex items-center justify-between">
              <span className="pill bg-white/20 text-white backdrop-blur-sm">
                <Activity className="h-3.5 w-3.5" /> Live monitoring
              </span>
              <span className="pill bg-white/15 text-white backdrop-blur-sm">
                <TrendingUp className="h-3.5 w-3.5" /> {stats.avg_risk.toFixed(1)} avg risk
              </span>
            </div>
            <p className="mt-5 text-[13px] font-600 text-white/80">Estimated annual exposure</p>
            <p className="text-[40px] font-800 leading-none tracking-tight">
              {eur(stats.estimated_annual_loss_all)} {stats.currency}
            </p>
            <Sparkline />

            <div className="mt-5 grid grid-cols-2 gap-3">
              <MiniStat label="Total customers" value={num(stats.total_customers)} icon={<Users className="h-4 w-4" />} />
              <MiniStat
                label="Model F1"
                value={`${(stats.model_metrics.f1 * 100).toFixed(1)}%`}
                icon={<ArrowUpRight className="h-4 w-4" />}
              />
            </div>
          </div>
        </div>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Reveal delay={0.1}>
          <StatTile tone="warning" icon={<Activity className="h-5 w-5" />} label="Open alerts" value={num(activeAnomalies)} />
        </Reveal>
        <Reveal delay={0.15}>
          <StatTile tone="danger" icon={<ShieldAlert className="h-5 w-5" />} label="High-risk cases" value={num(highRisk)} />
        </Reveal>
      </div>

      <div>
        <SectionHeader
          title="Risk heatmap"
          action={
            <Link href="/map" className="pill bg-brand/10 text-brand transition hover:bg-brand/15">
              Full map <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <Reveal delay={0.1}>
          <Card hover={false} className="glass-card p-3">
            <LiveMap minRisk={45} height={290} onSelect={(id) => router.push(`/customer?id=${id}`)} />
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

      <div>
        <SectionHeader title="Top risk neighborhoods" />
        {hoodsQ.loading && <LoadingState label="Loading neighborhoods…" />}
        {hoodsQ.error && <ErrorState message={hoodsQ.error.message} onRetry={hoodsQ.reload} />}
        {!hoodsQ.loading && !hoodsQ.error && hoods.length === 0 && (
          <EmptyState title="No neighborhood scores" description="The API returned no district data." />
        )}
        {!hoodsQ.loading && hoods.length > 0 && (
          <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
            {[...hoods]
              .sort((a, b) => b.score - a.score)
              .slice(0, 6)
              .map((c, i) => (
                <HoodCard key={c.district} hood={c} delay={0.1 + i * 0.05} onOpen={() => router.push('/map')} />
              ))}
          </div>
        )}
      </div>
    </div>
  )
}

function HoodCard({ hood, delay, onOpen }: { hood: Neighborhood; delay: number; onOpen: () => void }) {
  const level = riskLevel(hood.score)
  const col = RISK_COLORS[level]
  return (
    <Reveal delay={delay}>
      <button type="button" onClick={onOpen} className="glass-card w-[208px] shrink-0 p-4 text-left transition hover:-translate-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[15px] font-700 text-ink">{hood.district}</span>
          <RiskBadge level={level} score={Math.round(hood.score)} />
        </div>
        <div className="mt-4 space-y-2.5">
          <Row label="Customers" value={num(hood.customers)} />
          <Row label="Reports" value={num(hood.factors.citizen_reports)} />
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-500 text-ink-soft">Priority</span>
            <span className="pill" style={{ background: col.soft, color: col.text }}>
              {level === 'high' ? 'Inspect now' : level === 'medium' ? 'Monitor' : 'Stable'}
            </span>
          </div>
        </div>
      </button>
    </Reveal>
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
    <div className="glass-card p-4 transition hover:-translate-y-1">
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
