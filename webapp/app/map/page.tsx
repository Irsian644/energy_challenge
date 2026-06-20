'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, Layers, Search, Users } from 'lucide-react'
import { EmptyState, ErrorState, LoadingState } from '@/components/AsyncState'
import { LiveMap } from '@/components/LiveMap'
import { Reveal } from '@/components/primitives'
import { api, type Region } from '@/lib/api'
import { useAsyncData } from '@/lib/hooks'
import { eur, num, RISK_COLORS, riskLevel } from '@/lib/utils'

export default function MapPage() {
  const router = useRouter()
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null)
  const [minRisk, setMinRisk] = useState(40)

  const { data: regions, error, loading, reload } = useAsyncData(() => api.regions(), [])

  const cluster = useMemo(() => {
    if (!regions?.length) return null
    if (selectedDistrict) return regions.find((x) => x.district === selectedDistrict) ?? null
    return [...regions].sort((a, b) => b.avg_risk - a.avg_risk)[0] ?? null
  }, [regions, selectedDistrict])

  return (
    <div className="space-y-4">
      <Reveal>
        <div className="flex items-center justify-between px-1">
          <div>
            <h1 className="text-[22px] font-800 tracking-tight text-ink md:text-[28px]">Theft heatmap</h1>
            <p className="mt-0.5 text-[12.5px] font-500 text-ink-soft">Live geo intelligence from FastAPI · OpenStreetMap tiles.</p>
          </div>
          <button
            type="button"
            onClick={() => setMinRisk((v) => (v >= 55 ? 25 : v + 15))}
            className="glass-card flex h-10 w-10 items-center justify-center transition hover:-translate-y-0.5"
            title="Toggle risk threshold"
          >
            <Layers className="h-[18px] w-[18px] text-brand" />
          </button>
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="glass-card flex items-center gap-2 px-4 py-3">
          <Search className="h-[18px] w-[18px] text-ink-soft" />
          <span className="text-[13px] font-500 text-ink-soft">
            Showing customers with risk ≥ {minRisk} · tap markers for details
          </span>
        </div>
      </Reveal>

      <Reveal delay={0.1}>
        <div className="relative">
          <LiveMap
            minRisk={minRisk}
            onSelect={(id) => router.push(`/customer?id=${encodeURIComponent(id)}`)}
            height={440}
          />

          <AnimatePresence>
            {cluster && !loading && !error && (
              <motion.div
                key={cluster.district}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 30 }}
                transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                className="absolute inset-x-3 bottom-3"
              >
                <RegionCard
                  region={cluster}
                  onInspect={async () => {
                    const list = await api.customers(`?district=${encodeURIComponent(cluster.district)}&sort=risk_desc&limit=1`)
                    const id = list.items[0]?.id
                    if (id) router.push(`/customer?id=${encodeURIComponent(id)}`)
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Reveal>

      <Reveal delay={0.15}>
        {loading && <LoadingState label="Loading district clusters…" />}
        {error && <ErrorState message={error.message} onRetry={reload} />}
        {!loading && !error && regions && regions.length === 0 && (
          <EmptyState title="No regional data" description="Backend returned an empty region list." />
        )}
        {!loading && !error && regions && regions.length > 0 && (
          <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto pb-1">
            {[...regions]
              .sort((a, b) => b.avg_risk - a.avg_risk)
              .slice(0, 8)
              .map((r) => (
                <button
                  key={r.district}
                  type="button"
                  onClick={() => setSelectedDistrict(r.district)}
                  className="glass-card w-[180px] shrink-0 p-4 text-left transition hover:-translate-y-1"
                >
                  <p className="text-[14px] font-700 text-ink">{r.district}</p>
                  <p className="mt-1 text-[12px] text-ink-soft">{num(r.customers)} customers</p>
                  <p className="mt-2 text-[16px] font-800 text-brand">{r.avg_risk.toFixed(0)}/100</p>
                </button>
              ))}
          </div>
        )}
      </Reveal>
    </div>
  )
}

function RegionCard({ region, onInspect }: { region: Region; onInspect: () => void }) {
  const level = riskLevel(region.avg_risk)
  const col = RISK_COLORS[level]
  const estLoss = region.high_risk * 4200

  return (
    <div className="glass-card p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: col.solid }} />
          <span className="text-[15px] font-800 text-ink">{region.district}</span>
        </div>
        <span className="pill" style={{ background: col.soft, color: col.text }}>
          {region.avg_risk.toFixed(0)}/100 avg
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Stat icon={<Users className="h-4 w-4" />} label="High risk" value={num(region.high_risk)} />
        <Stat label="Est. loss" value={eur(estLoss)} tone="danger" />
        <Stat label="Customers" value={num(region.customers)} />
        <Stat label="Avg risk" value={`${region.avg_risk.toFixed(0)}/100`} tone="brand" />
      </div>

      <button
        type="button"
        onClick={onInspect}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-brand py-3 text-[13.5px] font-700 text-white shadow-glow transition hover:bg-brand-600 active:scale-[0.98]"
      >
        Inspect district <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  )
}

function Stat({
  icon,
  label,
  value,
  tone = 'default',
}: {
  icon?: React.ReactNode
  label: string
  value: string
  tone?: 'default' | 'danger' | 'brand'
}) {
  const color = tone === 'danger' ? '#E07A6B' : tone === 'brand' ? '#0B8B82' : '#25302B'
  return (
    <div className="rounded-2xl bg-white/70 p-3">
      <div className="flex items-center gap-1.5 text-ink-soft">
        {icon}
        <span className="text-[11px] font-600">{label}</span>
      </div>
      <p className="mt-0.5 text-[17px] font-800 tracking-tight" style={{ color }}>
        {value}
      </p>
    </div>
  )
}
