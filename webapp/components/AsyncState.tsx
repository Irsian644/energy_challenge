'use client'

import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function LoadingState({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div className={cn('glass-panel flex flex-col items-center justify-center gap-3 p-10 text-center', className)}>
      <Loader2 className="h-8 w-8 animate-spin text-brand" />
      <p className="text-[13px] font-600 text-ink-soft">{label}</p>
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <div className={cn('glass-panel flex flex-col items-center justify-center gap-3 p-10 text-center', className)}>
      <span className="icon-chip bg-danger/10 text-danger">
        <AlertTriangle className="h-5 w-5" />
      </span>
      <p className="text-[14px] font-700 text-ink">Could not load data</p>
      <p className="max-w-xs text-[12.5px] font-500 leading-relaxed text-ink-soft">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 inline-flex items-center gap-2 rounded-2xl bg-brand px-4 py-2.5 text-[13px] font-700 text-white shadow-glow transition hover:bg-brand-600"
        >
          <RefreshCw className="h-4 w-4" /> Retry
        </button>
      )}
    </div>
  )
}

export function EmptyState({
  title = 'Nothing here yet',
  description,
  action,
  className,
}: {
  title?: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('glass-panel flex flex-col items-center justify-center gap-3 p-10 text-center', className)}>
      <span className="icon-chip bg-surface-3 text-ink-soft">
        <Inbox className="h-5 w-5" />
      </span>
      <p className="text-[14px] font-700 text-ink">{title}</p>
      {description && <p className="max-w-xs text-[12.5px] font-500 text-ink-soft">{description}</p>}
      {action}
    </div>
  )
}
