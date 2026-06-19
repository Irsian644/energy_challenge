'use client'

import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { cn, RISK_COLORS, type RiskLevel } from '@/lib/utils'

export function Reveal({
  children,
  delay = 0,
  y = 16,
  className,
}: {
  children: ReactNode
  delay?: number
  y?: number
  className?: string
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function Card({
  children,
  className,
  hover = true,
  onClick,
}: {
  children: ReactNode
  className?: string
  hover?: boolean
  onClick?: () => void
}) {
  return (
    <motion.div
      whileHover={hover ? { y: -3 } : undefined}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      onClick={onClick}
      className={cn('card p-5', onClick && 'cursor-pointer', className)}
    >
      {children}
    </motion.div>
  )
}

export function SectionHeader({
  title,
  action,
}: {
  title: string
  action?: ReactNode
}) {
  return (
    <div className="mb-3 flex items-center justify-between px-1">
      <h2 className="text-[17px] font-700 tracking-tight text-ink">{title}</h2>
      {action}
    </div>
  )
}

export function RiskBadge({ level, score }: { level: RiskLevel; score?: number }) {
  const c = RISK_COLORS[level]
  return (
    <span className="pill" style={{ background: c.soft, color: c.text }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: c.solid }} />
      {score != null ? `${score}/100` : c.label}
    </span>
  )
}

export function Badge({
  children,
  color = '#2563EB',
  soft = '#DBE8FE',
}: {
  children: ReactNode
  color?: string
  soft?: string
}) {
  return (
    <span className="pill" style={{ background: soft, color }}>
      {children}
    </span>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-2xl bg-slate-100', className)}>
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/70 to-transparent" />
    </div>
  )
}
