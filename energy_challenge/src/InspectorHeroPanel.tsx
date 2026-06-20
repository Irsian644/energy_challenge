/** Inspector cases hero — fast 2D risk overview (no WebGL on first paint). */
import { StyleSheet, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { bandColor } from './theme'
import type { Case } from './data'
import { bandFor } from './theme'

export default function InspectorHeroPanel({ cases, height = 240 }: { cases: Case[]; height?: number }) {
  const bands = ['critical', 'high', 'medium', 'low'] as const
  const counts = bands.map((b) => cases.filter((c) => bandFor(c.risk_score) === b).length)
  const highCount = cases.filter((c) => c.risk_score >= 55).length

  return (
    <View style={[styles.wrap, { height }]}>
      <LinearGradient colors={['#0a3530', '#0e8c7f', '#1aab9c']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.orbA} />
      <View style={styles.orbB} />

      <View style={styles.content} pointerEvents="none">
        <Text style={styles.kicker}>LIVE GRID</Text>
        <Text style={styles.headline}>{cases.length} nodes · {highCount} elevated</Text>
        <View style={styles.orbs}>
          {bands.map((b, i) => (
            <View key={b} style={[styles.orbWrap, { transform: [{ translateY: i % 2 ? 6 : -4 }] }]}>
              <View style={[styles.orbGlow, { backgroundColor: bandColor[b] + '40' }]} />
              <LinearGradient colors={[bandColor[b], bandColor[b] + 'cc']} style={styles.orb}>
                <Text style={styles.orbCount}>{counts[i]}</Text>
              </LinearGradient>
              <Text style={styles.orbLabel}>{b.slice(0, 4).toUpperCase()}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { width: '100%', overflow: 'hidden', backgroundColor: '#0a3530' },
  orbA: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.05)',
    top: -36,
    right: -24,
  },
  orbB: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(229,86,75,0.08)',
    bottom: 16,
    left: 20,
  },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 28 },
  kicker: { color: 'rgba(255,255,255,0.55)', fontSize: 10, fontWeight: '800', letterSpacing: 1.2, marginBottom: 4 },
  headline: { color: '#fff', fontSize: 15, fontWeight: '700', marginBottom: 16 },
  orbs: { flexDirection: 'row', gap: 14 },
  orbWrap: { alignItems: 'center', gap: 6 },
  orbGlow: { position: 'absolute', width: 52, height: 52, borderRadius: 26, top: -4 },
  orb: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  orbCount: { color: '#fff', fontWeight: '800', fontSize: 15 },
  orbLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 8, fontWeight: '700', letterSpacing: 0.5 },
})
