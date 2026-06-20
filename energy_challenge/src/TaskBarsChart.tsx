/** Field team workload bars — 3D on simulator/dev build, animated 2D on Expo Go. */
import { lazy, Suspense } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { ChartSkeleton } from './ui'
import { preferLiteCharts } from './expoGo'
import { colors } from './theme'

const VerticalBars3D = lazy(() =>
  import('./charts3d/Bars3D').then((m) => ({ default: m.VerticalBars3D })),
)
const DeferredChart = lazy(() =>
  import('./charts3d/DeferredChart').then((m) => ({ default: m.DeferredChart })),
)

function Bars2D({
  values,
  barColors,
  labels,
}: {
  values: number[]
  barColors: string[]
  labels: string[]
}) {
  const max = Math.max(...values, 1)
  return (
    <View style={styles.bars2d}>
      <LinearGradient colors={['#1a1530', '#2d2460', '#4a3d8f']} style={StyleSheet.absoluteFill} />
      <View style={styles.row}>
        {values.map((v, i) => (
          <View key={labels[i]} style={styles.col}>
            <Text style={[styles.val, { color: barColors[i] }]}>{v}</Text>
            <View style={styles.barTrack}>
              <LinearGradient
                colors={[barColors[i], barColors[i] + '99']}
                style={[styles.barFill, { height: `${Math.max(12, (v / max) * 100)}%` }]}
              />
            </View>
            <Text style={styles.lbl}>{labels[i]}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

export default function TaskBarsChart({
  active,
  pending,
  done,
  labels,
  height = 200,
}: {
  active: number
  pending: number
  done: number
  labels: [string, string, string]
  height?: number
}) {
  const values = [active, pending, done]
  const barColors = [colors.accent, colors.high, colors.low]
  const skel = <ChartSkeleton height={height} radius={0} />
  const fallback = <Bars2D values={values} barColors={barColors} labels={labels} />

  if (preferLiteCharts) {
    return <View style={{ height }}>{fallback}</View>
  }

  return (
    <Suspense fallback={skel}>
      <DeferredChart height={height} placeholder={fallback}>
        <Suspense fallback={skel}>
          <VerticalBars3D values={values} colors={barColors} height={height} />
        </Suspense>
      </DeferredChart>
    </Suspense>
  )
}

const styles = StyleSheet.create({
  bars2d: { flex: 1, overflow: 'hidden', justifyContent: 'center', paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 18 },
  col: { alignItems: 'center', flex: 1, maxWidth: 72 },
  val: { fontSize: 20, fontWeight: '800', marginBottom: 6 },
  barTrack: {
    width: 32,
    height: 72,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  barFill: { width: '100%', borderRadius: 10 },
  lbl: { color: 'rgba(255,255,255,0.65)', fontSize: 9, fontWeight: '700', marginTop: 8, textAlign: 'center', letterSpacing: 0.3 },
})
