/** Operator network globe — 3D on simulator/dev build, premium 2D on Expo Go. */
import { lazy, Suspense } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { ChartSkeleton } from './ui'
import { preferLiteCharts } from './expoGo'
import { colors } from './theme'

const Grid3D = lazy(() => import('./charts3d/Grid3D'))
const DeferredChart = lazy(() =>
  import('./charts3d/DeferredChart').then((m) => ({ default: m.DeferredChart })),
)

function Grid2D({ total, highCount }: { total: number; highCount: number }) {
  const nodes = Array.from({ length: Math.min(total, 18) }, (_, i) => {
    const angle = (i / 18) * Math.PI * 2
    const r = 38 + (i % 3) * 14
    const hot = i < highCount
    return {
      x: 50 + Math.cos(angle) * r * 0.9,
      y: 58 + Math.sin(angle) * r * 0.45,
      hot,
      size: hot ? 11 : 7,
    }
  })

  return (
    <View style={styles.grid2d}>
      <LinearGradient colors={['#0a2538', '#134a6e', '#1a7a8c']} style={StyleSheet.absoluteFill} />
      <View style={styles.hubGlow} />
      <View style={styles.hub}>
        <LinearGradient colors={['#2FA89B', '#0E8C7F']} style={styles.hubInner}>
          <Text style={styles.hubText}>{total}</Text>
        </LinearGradient>
      </View>
      {nodes.map((n, i) => (
        <View
          key={i}
          style={[
            styles.node,
            {
              left: `${n.x}%`,
              top: `${n.y}%`,
              width: n.size,
              height: n.size,
              borderRadius: n.size / 2,
              backgroundColor: n.hot ? colors.high : colors.accent,
              opacity: n.hot ? 1 : 0.75,
              shadowColor: n.hot ? colors.high : colors.accent,
            },
          ]}
        />
      ))}
    </View>
  )
}

export default function NetworkGridChart({
  total = 28,
  highCount = 8,
  height = 220,
}: {
  total?: number
  highCount?: number
  height?: number
}) {
  const skel = <ChartSkeleton height={height} radius={0} />

  if (preferLiteCharts) {
    return (
      <View style={{ height }}>
        <Grid2D total={total} highCount={highCount} />
      </View>
    )
  }

  return (
    <Suspense fallback={skel}>
      <DeferredChart height={height} placeholder={<Grid2D total={total} highCount={highCount} />}>
        <Suspense fallback={skel}>
          <Grid3D total={total} highCount={highCount} />
        </Suspense>
      </DeferredChart>
    </Suspense>
  )
}

const styles = StyleSheet.create({
  grid2d: { flex: 1, overflow: 'hidden', position: 'relative' },
  hubGlow: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(47,168,155,0.25)',
    left: '50%',
    top: '50%',
    marginLeft: -36,
    marginTop: -36,
  },
  hub: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    marginLeft: -26,
    marginTop: -26,
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  hubInner: {
    flex: 1,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  node: {
    position: 'absolute',
    marginLeft: -5,
    marginTop: -5,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
    elevation: 4,
  },
})
