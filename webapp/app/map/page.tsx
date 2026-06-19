'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, Layers, Search, Users } from 'lucide-react'
import { Reveal } from '@/components/primitives'
import { RiskMap } from '@/components/RiskMap'
import { clusters } from '@/lib/data'
import { eur, num, RISK_COLORS } from '@/lib/utils'

export default function MapPage() {
  const [selected, setSelected] = useState<string | null>('c1')
  const cluster = clusters.find((c) => c.id === selected) ?? null

  return (
    <div className="space-y-4">
      <Reveal>
        <div className="flex items-center justify-between px-1">
          <div>
            <h1 className="text-[22px] font-800 tracking-tight text-ink">Theft heatmap</h1>
            <p className="mt-0.5 text-[12.5px] font-500 text-ink-soft">Tap a cluster to inspect intelligence.</p>
          </div>
          <button className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white shadow-soft">
            <Layers className="h-[18px] w-[18px] text-ink" />
          </button>
        </div>
      </Reveal>

      {/* search */}
      <Reveal delay={0.05}>
        <div className="flex items-center gap-2 rounded-3xl bg-white px-4 py-3 shadow-soft">
          <Search className="h-[18px] w-[18px] text-ink-soft" />
          <span className="text-[13px] font-500 text-ink-soft">Search clusters, meters, locations…</span>
        </div>
      </Reveal>

      {/* map */}
      <Reveal delay={0.1}>
        <div className="relative">
          <RiskMap points={clusters} height={420} selectedId={selected} onSelect={setSelected} />

          <AnimatePresence>
            {cluster && (
              <motion.div
                key={cluster.id}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 30 }}
                transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                className="absolute inset-x-3 bottom-3"
              >
                <div className="rounded-4xl border border-white/60 bg-white/85 p-4 shadow-card backdrop-blur-xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ background: RISK_COLORS[cluster.level].solid }}
                      />
                      <span className="text-[15px] font-800 text-ink">{cluster.name}</span>
                    </div>
                    <span
                      className="pill"
                      style={{ background: RISK_COLORS[cluster.level].soft, color: RISK_COLORS[cluster.level].text }}
                    >
                      {cluster.avgRisk}/100 avg
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <Stat icon={<Users className="h-4 w-4" />} label="Suspicious" value={num(cluster.suspicious)} />
                    <Stat label="Annual loss" value={eur(cluster.annualLoss)} tone="danger" />
                    <Stat label="Avg risk" value={`${cluster.avgRisk}/100`} />
                    <Stat label="Inspections" value={num(cluster.inspections)} tone="brand" />
                  </div>

                  <button className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-brand py-3 text-[13.5px] font-700 text-white shadow-glow">
                    Recommend inspections <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Reveal>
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
