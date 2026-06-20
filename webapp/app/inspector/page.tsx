'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Camera, Check, Navigation, Sparkles, TriangleAlert } from 'lucide-react'
import { EmptyState, ErrorState, LoadingState } from '@/components/AsyncState'
import { Card, Reveal, SectionHeader } from '@/components/primitives'
import { api } from '@/lib/api'
import { useAsyncData } from '@/lib/hooks'

const CHECKLIST = [
  'Verify meter seal integrity',
  'Compare meter reading with billed consumption',
  'Inspect service entrance and wiring',
  'Check for bypass or illegal connections',
  'Photograph meter and surrounding area',
  'Record GPS coordinates at site',
]

export default function InspectorPage() {
  const [done, setDone] = useState<Set<number>>(new Set())
  const queueQ = useAsyncData(() => api.inspectionQueue(55), [])
  const target = queueQ.data?.[0]

  const detailQ = useAsyncData(
    () => (target ? api.customer(target.customer_id) : Promise.reject(new Error('No target'))),
    [target?.customer_id],
  )
  const analysisQ = useAsyncData(
    () => (target ? api.customerAnalysis(target.customer_id) : Promise.reject(new Error('No target'))),
    [target?.customer_id],
  )

  const progress = Math.round((done.size / CHECKLIST.length) * 100)

  const toggle = (i: number) =>
    setDone((prev) => {
      const next = new Set(prev)
      next.has(i) ? next.delete(i) : next.add(i)
      return next
    })

  if (queueQ.loading) {
    return <LoadingState label="Loading inspection queue…" className="min-h-[60vh]" />
  }
  if (queueQ.error || !queueQ.data) {
    return (
      <ErrorState
        message={queueQ.error?.message ?? 'Data source unavailable'}
        onRetry={queueQ.reload}
      />
    )
  }
  if (!target) {
    return (
      <EmptyState
        title="No high-risk inspections pending"
        description="All customers above the risk threshold have been assigned or cleared."
      />
    )
  }

  const customer = detailQ.data
  const recommendation =
    analysisQ.data?.explanations?.[0] ??
    target.primary_factor ??
    'Review consumption patterns and schedule a field visit.'

  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="px-1 text-[22px] font-800 tracking-tight text-ink">Inspection mission</h1>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-danger to-[#EC9384] p-6 text-white shadow-[0_18px_50px_-16px_rgba(224,122,107,0.5)]">
          <div className="absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <span className="pill bg-white/20 text-white">
                <TriangleAlert className="h-3.5 w-3.5" /> High-risk target
              </span>
              <p className="mt-4 text-[12px] font-600 text-white/80">Customer</p>
              <p className="text-[26px] font-800 leading-none tracking-tight">
                {customer?.name ?? target.customer_name}
              </p>
              <p className="mt-1 text-[12.5px] font-500 text-white/85">
                {target.customer_id} · {target.district}
                {customer ? ` · ${customer.segment}` : ''}
              </p>
            </div>
            <div className="flex h-[88px] w-[88px] flex-col items-center justify-center rounded-3xl bg-white/15 backdrop-blur-sm">
              <span className="text-[30px] font-800 leading-none">{Math.round(target.risk_score)}</span>
              <span className="text-[10px] font-700 uppercase tracking-wide text-white/80">Risk</span>
            </div>
          </div>
          {customer && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${customer.lat},${customer.lon}`}
              target="_blank"
              rel="noreferrer"
              className="relative mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-[13.5px] font-700 text-danger"
            >
              <Navigation className="h-4 w-4" /> Navigate to site
            </a>
          )}
        </div>
      </Reveal>

      <div>
        <SectionHeader
          title="Inspection checklist"
          action={<span className="pill bg-brand/10 text-brand">{progress}%</span>}
        />
        <Reveal delay={0.05}>
          <Card hover={false} className="space-y-1 p-3">
            <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-brand to-success"
                animate={{ width: `${progress}%` }}
                transition={{ type: 'spring', stiffness: 200, damping: 26 }}
              />
            </div>
            {CHECKLIST.map((item, i) => {
              const checked = done.has(i)
              return (
                <button
                  key={i}
                  onClick={() => toggle(i)}
                  className="flex w-full items-center gap-3 rounded-3xl px-2.5 py-3 transition-colors hover:bg-slate-50"
                >
                  <motion.span
                    animate={{
                      backgroundColor: checked ? '#4FAE7E' : '#FFFFFF',
                      borderColor: checked ? '#4FAE7E' : '#D7DDD6',
                    }}
                    className="flex h-6 w-6 items-center justify-center rounded-lg border-2"
                  >
                    {checked && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
                  </motion.span>
                  <span
                    className={`text-left text-[14px] font-600 transition-colors ${
                      checked ? 'text-ink-soft line-through' : 'text-ink'
                    }`}
                  >
                    {item}
                  </span>
                </button>
              )
            })}
          </Card>
        </Reveal>
      </div>

      <Reveal delay={0.05}>
        <button className="flex w-full items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-brand/30 bg-brand/5 py-4 text-[13.5px] font-700 text-brand">
          <Camera className="h-5 w-5" /> Capture meter photos
        </button>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-brand-600 to-brand-400 p-5 text-white shadow-glow">
          <div className="absolute -bottom-12 -right-8 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-700 uppercase tracking-wider text-white/80">AI recommendation</p>
              <p className="mt-1 text-[14px] font-600 leading-snug">{recommendation}</p>
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  )
}
