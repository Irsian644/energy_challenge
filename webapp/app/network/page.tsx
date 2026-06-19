'use client'

import { Sparkles, Zap } from 'lucide-react'
import { Card, Reveal, SectionHeader } from '@/components/primitives'
import { NetworkGraph } from '@/components/NetworkGraph'
import { network } from '@/lib/data'

export default function NetworkPage() {
  const suspicious = network.nodes.filter((n) => n.suspicious)

  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="px-1 text-[22px] font-800 tracking-tight text-ink">AI network analysis</h1>
        <p className="mt-1 px-1 text-[12.5px] font-500 text-ink-soft">
          Topology-aware fraud detection across the grid.
        </p>
      </Reveal>

      <Reveal delay={0.05}>
        <Card hover={false} className="p-3">
          <div className="mb-3 flex items-center justify-between px-1.5 pt-1.5">
            <span className="flex items-center gap-1.5 text-[13px] font-700 text-ink">
              <Zap className="h-4 w-4 text-brand" fill="currentColor" /> {network.transformer.label}
            </span>
            <span className="pill bg-danger/10 text-danger">{suspicious.length} suspicious</span>
          </div>
          <NetworkGraph height={340} />
        </Card>
      </Reveal>

      {/* AI insight */}
      <Reveal delay={0.05}>
        <div className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-brand-600 to-brand-400 p-5 text-white shadow-glow">
          <div className="absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-700 uppercase tracking-wider text-white/80">AI insight</p>
              <p className="mt-1 text-[14px] font-600 leading-snug">
                Multiple customers connected to the same transformer show similar anomalous behaviour —
                indicating a likely coordinated illegal connection.
              </p>
            </div>
          </div>
        </div>
      </Reveal>

      {/* Suspicious nodes */}
      <div>
        <SectionHeader title="Flagged nodes" />
        <div className="space-y-2.5">
          {network.nodes.map((n, i) => (
            <Reveal key={n.id} delay={0.05 + i * 0.05}>
              <div className="flex items-center justify-between rounded-3xl bg-surface p-4 shadow-soft">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-2xl text-[13px] font-800 ${
                      n.suspicious ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'
                    }`}
                  >
                    {n.label.split(' ')[1]}
                  </span>
                  <div>
                    <p className="text-[14px] font-700 text-ink">{n.label}</p>
                    <p className="text-[11.5px] font-500 text-ink-soft">
                      {n.suspicious ? 'Anomalous behaviour' : 'Normal usage'}
                    </p>
                  </div>
                </div>
                <span
                  className={`pill ${n.suspicious ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'}`}
                >
                  {n.risk}/100
                </span>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </div>
  )
}
