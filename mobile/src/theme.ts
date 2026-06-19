// "Eco Voltage" design system — soft eco-tech light theme (Upstream-inspired):
// environmental gradient backdrop, calm teal accent, pastel status colors.
export const colors = {
  // Background ramp: cool blue-gray top → light neutral → organic green.
  bg: '#E8F1EC',
  bg2: '#DCE8F4',
  bg3: '#EEF1EC',

  // Soft layered surfaces (cards / panels / controls).
  surface: '#FFFFFF',
  surfaceSoft: '#F7F8F6',
  surfaceMuted: '#EEF1EC',

  glass: 'rgba(255,255,255,0.62)',
  glassBorder: 'rgba(22,42,36,0.08)',

  text: '#25302B',
  muted: '#69746D',
  muted2: '#98A19B',

  accent: '#0B8B82', // eco teal
  cyan: '#2FA89E', // lighter teal
  violet: '#4FAE7E', // soft green
  pink: '#E07A6B', // soft coral
  lime: '#9BB95F', // organic leaf
  orange: '#E0B057', // soft amber

  critical: '#E07A6B',
  high: '#E89B5B',
  medium: '#E0B057',
  low: '#4FAE7E',
}

export const gradients = {
  app: ['#DCE8F4', '#E8F1EC', '#C7D89A'] as const,
  hero: ['#CFE8E3', '#DCEFE7', '#E6EFCF'] as const,
  blue: ['#0B8B82', '#2FA89E'] as const,
  violet: ['#4FAE7E', '#0B8B82'] as const,
  pinkv: ['#E07A6B', '#E0B057'] as const,
  danger: ['#E07A6B', '#E89B5B'] as const,
  success: ['#4FAE7E', '#2FA89E'] as const,
  lime: ['#9BB95F', '#4FAE7E'] as const,
  glassTop: ['rgba(255,255,255,0.65)', 'rgba(255,255,255,0.22)'] as const,
}

export type Band = 'critical' | 'high' | 'medium' | 'low'

export const bandColor: Record<Band, string> = {
  critical: colors.critical,
  high: colors.high,
  medium: colors.medium,
  low: colors.low,
}

export const bandGradient: Record<Band, readonly [string, string]> = {
  critical: ['#E07A6B', '#EC9384'],
  high: ['#E89B5B', '#E0B057'],
  medium: ['#E0B057', '#9BB95F'],
  low: ['#4FAE7E', '#2FA89E'],
}

export function bandFor(score: number): Band {
  if (score >= 75) return 'critical'
  if (score >= 55) return 'high'
  if (score >= 35) return 'medium'
  return 'low'
}

// three.js-friendly numeric colors for the 3D scene.
export const band3d: Record<Band, number> = {
  critical: 0xe07a6b,
  high: 0xe89b5b,
  medium: 0xe0b057,
  low: 0x4fae7e,
}
