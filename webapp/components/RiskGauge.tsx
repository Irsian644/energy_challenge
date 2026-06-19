'use client'

import { motion } from 'framer-motion'
import { riskLevel, RISK_COLORS } from '@/lib/utils'

export function RiskGauge({
  score,
  size = 180,
  label = 'Risk score',
}: {
  score: number
  size?: number
  label?: string
}) {
  const level = riskLevel(score)
  const c = RISK_COLORS[level]
  const stroke = 16
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const pct = Math.min(100, Math.max(0, score)) / 100

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="gauge-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={c.solid} />
            <stop offset="100%" stopColor={level === 'high' ? '#EC9384' : level === 'medium' ? '#ECC77E' : '#6FC79A'} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEF2F7" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#gauge-grad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: circ * (1 - pct) }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <motion.span
          className="text-[44px] font-800 leading-none tracking-tight"
          style={{ color: c.text }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, type: 'spring', stiffness: 200, damping: 16 }}
        >
          {score}
        </motion.span>
        <span className="mt-1 text-[11px] font-700 uppercase tracking-wider text-ink-soft">
          {label}
        </span>
      </div>
    </div>
  )
}
