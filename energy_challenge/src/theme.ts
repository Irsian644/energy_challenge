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
  glass: 'rgba(255,255,255,0.78)',
  glassStrong: 'rgba(255,255,255,0.92)',
  glassBorder: 'rgba(255,255,255,0.65)',
  glassBorderDark: 'rgba(20,40,33,0.07)',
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
  app: ['#E8F3F0', '#F1F5F1', '#F4F6F4'] as const,
  hero: ['#D4EBE6', '#E2F1EE', '#EAF3EC'] as const,
  citizen: ['#D8EDE8', '#EAF3F0', '#F4F6F4'] as const,
  inspector: ['#EDE4E2', '#F0EBE8', '#F4F6F4'] as const,
  operator: ['#DCE8F0', '#E8F0F6', '#F4F6F4'] as const,
  fieldTeam: ['#E4E8F4', '#ECEEF6', '#F4F6F4'] as const,
  blue: ['#0E8C7F', '#159C8E'] as const, // primary teal CTA
  violet: ['#3FB37E', '#2FA37E'] as const, // soft green
  pinkv: ['#E07A6B', '#E0A84F'] as const,
  danger: ['#E07A6B', '#E89B5B'] as const,
  success: ['#3FB37E', '#1FA89B'] as const,
  lime: ['#8FBF66', '#3FB37E'] as const,
  glassTop: ['#FFFFFF', '#FFFFFF'] as const,
  neon: ['#0E8C7F', '#1FA89B'] as const,
  aurora: ['#0E8C7F', '#3FB37E', '#1FA89B'] as const,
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

// ---- Dark mode palette ------------------------------------------------------

export const darkColors = {
  bg: '#0A0F0D',
  bg2: '#0F1613',
  bg3: '#162019',
  surface: '#141C18',
  surfaceSoft: '#1A2420',
  surfaceMuted: '#1E2A25',
  glass: 'rgba(20,28,24,0.82)',
  glassStrong: 'rgba(20,28,24,0.94)',
  glassBorder: 'rgba(255,255,255,0.08)',
  glassBorderDark: 'rgba(255,255,255,0.06)',
  border: '#243029',
  text: '#E8F0EC',
  muted: '#8FA399',
  muted2: '#5C6B64',
  accent: '#2EC4B6',
  accentSoft: '#1A3330',
  cyan: '#3DD9CA',
  violet: '#5FD4A0',
  green: '#5FD4A0',
  greenSoft: '#1A2E24',
  pink: '#F09080',
  lime: '#A8D878',
  orange: '#F0C060',
  critical: '#F09080',
  high: '#F0A868',
  medium: '#F0C868',
  low: '#5FD4A0',
}

export const darkGradients = {
  app: ['#0A0F0D', '#0D1411', '#101916'] as const,
  hero: ['#0D1A16', '#101916', '#0A0F0D'] as const,
  citizen: ['#0B1512', '#0E1A16', '#0A0F0D'] as const,
  inspector: ['#151010', '#121416', '#0A0F0D'] as const,
  operator: ['#0E1418', '#101820', '#0A0F0D'] as const,
  fieldTeam: ['#101018', '#12141E', '#0A0F0D'] as const,
  blue: ['#2EC4B6', '#1FA89B'] as const,
  violet: ['#5FD4A0', '#3FB37E'] as const,
  pinkv: ['#F09080', '#F0C060'] as const,
  danger: ['#F09080', '#F0A868'] as const,
  success: ['#5FD4A0', '#2EC4B6'] as const,
  lime: ['#A8D878', '#5FD4A0'] as const,
  glassTop: ['#141C18', '#141C18'] as const,
  neon: ['#2EC4B6', '#1FA89B'] as const,
  aurora: ['#2EC4B6', '#5FD4A0', '#3DD9CA'] as const,
}

export const lightGradients = {
  ...gradients,
  neon: ['#0E8C7F', '#1FA89B'] as const,
  aurora: ['#0E8C7F', '#3FB37E', '#1FA89B'] as const,
}

export type ColorPalette = typeof colors
export type GradientPalette = typeof gradients

export interface AppTheme {
  colors: ColorPalette
  gradients: typeof lightGradients | typeof darkGradients
  radius: typeof radius
  space: typeof space
  shadow: typeof shadow
  type: typeof type
  isDark: boolean
}

export function buildTheme(isDark: boolean): AppTheme {
  return {
    colors: isDark ? darkColors : colors,
    gradients: isDark ? { ...darkGradients, neon: darkGradients.neon } : lightGradients,
    radius,
    space,
    shadow: isDark
      ? {
          none: {},
          sm: { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
          md: { shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
          lg: { shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 28, shadowOffset: { width: 0, height: 14 }, elevation: 10 },
        }
      : shadow,
    type,
    isDark,
  }
}
