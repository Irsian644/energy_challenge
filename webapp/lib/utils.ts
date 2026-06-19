import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function eur(value: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(value)
}

export function num(value: number): string {
  return new Intl.NumberFormat('en-GB').format(value)
}

export type RiskLevel = 'low' | 'medium' | 'high'

export function riskLevel(score: number): RiskLevel {
  if (score >= 70) return 'high'
  if (score >= 40) return 'medium'
  return 'low'
}

// Soft, pastel risk palette aligned to the eco-tech design system.
export const RISK_COLORS: Record<RiskLevel, { solid: string; soft: string; text: string; label: string }> = {
  low: { solid: '#4FAE7E', soft: '#E2F2E8', text: '#2F7D56', label: 'Low risk' },
  medium: { solid: '#E0B057', soft: '#FBF0D6', text: '#9A7320', label: 'Medium risk' },
  high: { solid: '#E07A6B', soft: '#FAE2DD', text: '#B0503F', label: 'High risk' },
}
