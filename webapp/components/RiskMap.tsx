'use client'

import { motion } from 'framer-motion'
import { RISK_COLORS } from '@/lib/utils'

type Point = {
  id: string
  name: string
  x: number
  y: number
  level: 'low' | 'medium' | 'high'
  r?: number
}

// Simplified Albania silhouette (viewBox 0 0 100 132).
const ALBANIA =
  'M44 6 L52 9 L55 16 L52 23 L57 28 L54 36 L60 41 L57 49 L63 55 L58 63 L62 71 L56 79 L60 88 L52 96 L48 106 L40 112 L34 122 L28 120 L31 110 L26 101 L31 92 L27 83 L32 74 L28 65 L33 56 L29 47 L34 39 L30 31 L36 25 L33 18 L39 13 Z'

export function RiskMap({
  points,
  height = 300,
  selectedId,
  onSelect,
}: {
  points: Point[]
  height?: number
  selectedId?: string | null
  onSelect?: (id: string) => void
}) {
  const px = (x: number) => 8 + x * 84
  const py = (y: number) => 8 + y * 116

  return (
    <div
      className="relative overflow-hidden rounded-4xl"
      style={{ height, background: 'linear-gradient(160deg,#E4EEF6 0%,#EEF4ED 55%,#E6EECB 100%)' }}
    >
      {/* grid */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.5]" preserveAspectRatio="none" viewBox="0 0 100 100">
        {Array.from({ length: 11 }).map((_, i) => (
          <line key={`v${i}`} x1={i * 10} y1="0" x2={i * 10} y2="100" stroke="#BFD3C6" strokeWidth="0.15" />
        ))}
        {Array.from({ length: 11 }).map((_, i) => (
          <line key={`h${i}`} x1="0" y1={i * 10} x2="100" y2={i * 10} stroke="#BFD3C6" strokeWidth="0.15" />
        ))}
      </svg>

      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 132" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="alb-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#D2E7E3" />
            <stop offset="100%" stopColor="#E7F0DD" />
          </linearGradient>
          {points.map((p) => {
            const c = RISK_COLORS[p.level]
            return (
              <radialGradient key={`g-${p.id}`} id={`heat-${p.id}`}>
                <stop offset="0%" stopColor={c.solid} stopOpacity="0.55" />
                <stop offset="100%" stopColor={c.solid} stopOpacity="0" />
              </radialGradient>
            )
          })}
        </defs>

        <path d={ALBANIA} fill="url(#alb-fill)" stroke="#9FC4BD" strokeWidth="0.6" />

        {/* heat blobs */}
        {points.map((p) => (
          <circle key={`heat-${p.id}`} cx={px(p.x)} cy={py(p.y)} r={p.r ?? (p.level === 'high' ? 16 : p.level === 'medium' ? 11 : 7)} fill={`url(#heat-${p.id})`} />
        ))}
      </svg>

      {/* markers (HTML for crisp labels + interaction) */}
      {points.map((p, i) => {
        const c = RISK_COLORS[p.level]
        const active = selectedId === p.id
        return (
          <motion.button
            key={p.id}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 + i * 0.08, type: 'spring', stiffness: 260, damping: 18 }}
            onClick={() => onSelect?.(p.id)}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${(px(p.x) / 100) * 100}%`, top: `${(py(p.y) / 132) * 100}%` }}
          >
            {p.level === 'high' && (
              <span
                className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 animate-pulseRing rounded-full"
                style={{ background: c.solid }}
              />
            )}
            <span
              className="relative flex h-3.5 w-3.5 items-center justify-center rounded-full ring-4 ring-white"
              style={{ background: c.solid, boxShadow: active ? `0 0 0 4px ${c.soft}` : undefined }}
            />
            <span
              className="absolute left-1/2 top-5 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-700 shadow-soft"
              style={{ color: c.text }}
            >
              {p.name}
            </span>
          </motion.button>
        )
      })}
    </div>
  )
}
