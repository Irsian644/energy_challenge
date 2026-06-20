/** Field team hero — chart only; toolbar + caption live in FieldTeamMain. */
import { Suspense, lazy } from 'react'
import { StyleSheet, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { ChartSkeleton } from './ui'

const TaskBarsChart = lazy(() => import('./TaskBarsChart'))

export const FIELD_HERO_INSETS = { top: 92, bottom: 16 } as const

export default function FieldTeamHeroPanel({
  active,
  pending,
  done,
  height = 260,
  lang,
}: {
  active: number
  pending: number
  done: number
  height?: number
  lang: 'en' | 'sq'
}) {
  const sq = lang === 'sq'
  const labels: [string, string, string] = sq
    ? ['AKTIVE', 'PRITJE', 'KRYER']
    : ['ACTIVE', 'PENDING', 'DONE']
  const chartH = Math.max(100, height - FIELD_HERO_INSETS.top - FIELD_HERO_INSETS.bottom)

  return (
    <View style={[styles.wrap, { height }]}>
      <View
        style={{
          flex: 1,
          paddingTop: FIELD_HERO_INSETS.top,
          paddingBottom: FIELD_HERO_INSETS.bottom,
        }}
      >
        <Suspense fallback={<ChartSkeleton height={chartH} radius={0} />}>
          <TaskBarsChart active={active} pending={pending} done={done} labels={labels} height={chartH} />
        </Suspense>
      </View>
      <LinearGradient
        colors={['rgba(26,21,48,0.55)', 'transparent', 'rgba(244,246,244,0.95)']}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { width: '100%', position: 'relative', overflow: 'hidden', backgroundColor: '#1a1530' },
})
