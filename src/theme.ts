// "Upstream" design system — premium renewable-energy SaaS dashboard.
// Soft off-white backgrounds, solid white cards, calm teal primary +
// soft green secondary, large radii, gentle neutral shadows, generous
// whitespace on an 8px rhythm. Flat & calm (no glassmorphism / glow).
export const colors = {
  // App background ramp: soft off-white, barely-there cool/green tints.
  bg: '#F4F6F4',
  bg2: '#EEF2EE',
  bg3: '#E7ECE8', // track / divider fills

  // Solid layered surfaces (cards / panels / controls).
  surface: '#FFFFFF',
  surfaceSoft: '#F7F9F7',
  surfaceMuted: '#EEF2EE',

  // Kept for back-compat with any glass refs (now near-solid white).
  glass: 'rgba(255,255,255,0.96)',
  glassBorder: 'rgba(20,40,33,0.07)',
  border: '#E6EBE7',

  text: '#1C2A24', // near-black ink
  muted: '#6B776F', // secondary text
  muted2: '#9AA49D', // tertiary / placeholders

  accent: '#0E8C7F', // primary eco teal
  accentSoft: '#E2F1EE', // teal tint surface
  cyan: '#1FA89B', // lighter teal
  violet: '#3FB37E', // soft green secondary
  green: '#3FB37E',
  greenSoft: '#E4F3EA',
  pink: '#E07A6B', // soft coral
  lime: '#8FBF66', // organic leaf
  orange: '#E0A84F', // soft amber

  critical: '#E07A6B',
  high: '#E89B5B',
  medium: '#E0B057',
  low: '#3FB37E',
}

// Gradients are now subtle, mostly used for the primary CTA / accents.
// Tones are close together so fills read as a single calm color, not a glow.
export const gradients = {
  app: ['#F4F6F4', '#F1F5F1', '#EAF1EA'] as const,
  hero: ['#E2F1EE', '#EAF3EC', '#F1F5F1'] as const,
  blue: ['#0E8C7F', '#159C8E'] as const, // primary teal CTA
  violet: ['#3FB37E', '#2FA37E'] as const, // soft green
  pinkv: ['#E07A6B', '#E0A84F'] as const,
  danger: ['#E07A6B', '#E89B5B'] as const,
  success: ['#3FB37E', '#1FA89B'] as const,
  lime: ['#8FBF66', '#3FB37E'] as const,
  glassTop: ['#FFFFFF', '#FFFFFF'] as const,
}

// ---- Token scales -----------------------------------------------------------

// Border radii — large, rounded, premium (20–32px for cards).
export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 28,
  pill: 999,
}

// Spacing — 8px rhythm (with a couple of half-steps for fine alignment).
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
}

// Soft, neutral depth shadows (no colored glow). Pick by elevation.
export const shadow = {
  none: {},
  sm: {
    shadowColor: '#1C2A24',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  md: {
    shadowColor: '#1C2A24',
    shadowOpacity: 0.07,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  lg: {
    shadowColor: '#1C2A24',
    shadowOpacity: 0.09,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
}

// Typography scale (system font: SF Pro on iOS, Roboto on Android).
export const type = {
  display: { fontSize: 30, fontWeight: '700' as const, letterSpacing: 0.2 },
  title: { fontSize: 22, fontWeight: '700' as const, letterSpacing: 0.2 },
  h2: { fontSize: 19, fontWeight: '700' as const, letterSpacing: 0.1 },
  h3: { fontSize: 16, fontWeight: '700' as const },
  cardTitle: { fontSize: 14, fontWeight: '700' as const, letterSpacing: 0.2 },
  body: { fontSize: 14, fontWeight: '500' as const },
  meta: { fontSize: 12, fontWeight: '500' as const },
  label: { fontSize: 11.5, fontWeight: '600' as const, letterSpacing: 0.2 },
}

export type Band = 'critical' | 'high' | 'medium' | 'low'

export const bandColor: Record<Band, string> = {
  critical: colors.critical,
  high: colors.high,
  medium: colors.medium,
  low: colors.low,
}

// Soft tinted backgrounds for status pills / badges.
export const bandSoft: Record<Band, string> = {
  critical: '#FBEAE6',
  high: '#FBF0E3',
  medium: '#FAF2E0',
  low: '#E4F3EA',
}

export const bandGradient: Record<Band, readonly [string, string]> = {
  critical: ['#E07A6B', '#E68C7D'],
  high: ['#E89B5B', '#E0A84F'],
  medium: ['#E0B057', '#C9B85E'],
  low: ['#3FB37E', '#1FA89B'],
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
  low: 0x3fb37e,
}
