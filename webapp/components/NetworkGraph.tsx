'use client'

import { motion } from 'framer-motion'
import type { NetworkHotspot } from '@/lib/api'

export function NetworkGraph({
  height = 320,
  network,
}: {
  height?: number
  network: NetworkHotspot
}) {
  const cx = 50
  const cy = 48
  const px = (x: number) => 8 + x * 84
  const py = (y: number) => 10 + y * 80

  return (
    <div
      className="relative overflow-hidden rounded-4xl"
      style={{ height, background: 'radial-gradient(120% 90% at 50% 0%, #E4EEF6 0%, #EEF4ED 60%, #E6EECB 100%)' }}
    >
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
        <defs>
          <radialGradient id="hub-glow">
            <stop offset="0%" stopColor="#0B8B82" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#0B8B82" stopOpacity="0" />
          </radialGradient>
        </defs>

        {network.nodes.map((n, i) => (
          <motion.line
            key={`edge-${n.id}`}
            x1={cx}
            y1={cy}
            x2={px(n.x)}
            y2={py(n.y)}
            stroke={n.suspicious ? '#E07A6B' : '#BBD3C8'}
            strokeWidth={n.suspicious ? 1 : 0.7}
            strokeDasharray={n.suspicious ? '0' : '2 2'}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.2 + i * 0.12 }}
          />
        ))}

        {network.nodes
          .filter((n) => n.suspicious)
          .map((n, i) => (
            <motion.circle
              key={`pulse-${n.id}`}
              r="1.3"
              fill="#E07A6B"
              initial={{ cx, cy }}
              animate={{ cx: [cx, px(n.x)], cy: [cy, py(n.y)] }}
              transition={{ duration: 1.6, delay: 1 + i * 0.3, repeat: Infinity, repeatDelay: 1.2, ease: 'easeInOut' }}
            />
          ))}

        <circle cx={cx} cy={cy} r="18" fill="url(#hub-glow)" />
      </svg>

      <Node label={network.transformer.label} sub="Transformer" x={cx} y={cy} center />
      {network.nodes.map((n) => (
        <Node
          key={n.id}
          label={n.label}
          sub={`${n.risk}%`}
          x={px(n.x)}
          y={py(n.y)}
          suspicious={n.suspicious}
        />
      ))}
    </div>
  )
}

function Node({
  label,
  sub,
  x,
  y,
  suspicious,
  center,
}: {
  label: string
  sub: string
  x: number
  y: number
  suspicious?: boolean
  center?: boolean
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 240, damping: 18, delay: center ? 0 : 0.5 }}
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      <div
        className={
          center
            ? 'flex flex-col items-center rounded-2xl bg-gradient-to-br from-brand to-brand-400 px-3.5 py-2 text-white shadow-glow'
            : `flex flex-col items-center rounded-2xl bg-white px-3 py-1.5 shadow-card ${suspicious ? 'ring-2 ring-danger' : 'ring-1 ring-black/5'}`
        }
      >
        <span className={center ? 'text-[11px] font-800' : 'text-[10px] font-700 text-ink'}>{label}</span>
        <span
          className={
            center
              ? 'text-[9px] font-600 text-white/80'
              : `text-[9px] font-700 ${suspicious ? 'text-danger' : 'text-ink-soft'}`
          }
        >
          {sub}
        </span>
      </div>
    </motion.div>
  )
}
