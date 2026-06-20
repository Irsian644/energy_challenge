/** Operator hero — chart only; toolbar + caption live in OperatorMain. */
import { Suspense, lazy } from 'react'
import { StyleSheet, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { ChartSkeleton } from './ui'

const NetworkGridChart = lazy(() => import('./NetworkGridChart'))

/** Reserved space so chart never sits under toolbar / caption overlays. */
export const OPERATOR_HERO_INSETS = { top: 92, bottom: 16 } as const

export default function OperatorHeroPanel({
  feederCount,
  activeOutages,
  height = 260,
  compact = false,
}: {
  feederCount: number
  activeOutages: number
  height?: number
  compact?: boolean
  /** @deprecated kept for call-site compat — KPIs moved to briefing card */
  availability?: number
  customersAffected?: number
  lang?: 'en' | 'sq'
}) {
  const highCount = Math.max(2, Math.min(12, activeOutages + 3))
  const insets = compact ? { top: 0, bottom: 0 } : OPERATOR_HERO_INSETS
  const chartH = Math.max(80, height - insets.top - insets.bottom)

  return (
    <View style={[styles.wrap, { height }]}>
      <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <Suspense fallback={<ChartSkeleton height={chartH} radius={0} />}>
          <NetworkGridChart total={feederCount + 12} highCount={highCount} height={chartH} />
        </Suspense>
      </View>
      {!compact && (
        <LinearGradient
          colors={['rgba(10,37,56,0.55)', 'transparent', 'rgba(244,246,244,0.95)']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { width: '100%', position: 'relative', overflow: 'hidden', backgroundColor: '#0a2538' },
})
