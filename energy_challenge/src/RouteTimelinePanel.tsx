/** Premium route timeline — tappable, polished, zero WebGL. */
import { View, Text, StyleSheet, Pressable } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { bandColor, bandFor, bandGradient, colors, gradients, radius, shadow, space } from './theme'
import { Icon } from './ui'

export interface RouteStopView {
  id: string
  name: string
  order: number
  risk_score: number
}

export default function RouteTimelinePanel({
  stops,
  totalKm,
  onPressStop,
}: {
  stops: RouteStopView[]
  totalKm: number
  onPressStop?: (stop: RouteStopView) => void
}) {
  if (stops.length === 0) return null

  return (
    <View style={styles.wrap}>
      <LinearGradient colors={gradients.blue} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.header}>
        <View style={styles.headerIcon}>
          <Icon name="navigation" size={22} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Field route ready</Text>
          <Text style={styles.headerSub}>
            {stops.length} stops · {totalKm} km · tap to open case
          </Text>
        </View>
        <View style={styles.kmBadge}>
          <Text style={styles.kmText}>{totalKm}</Text>
          <Text style={styles.kmUnit}>km</Text>
        </View>
      </LinearGradient>

      <View style={styles.timeline}>
        {stops.map((s, i) => {
          const band = bandFor(s.risk_score)
          const [g0] = bandGradient[band]
          const last = i === stops.length - 1
          return (
            <Pressable
              key={s.id}
              onPress={() => onPressStop?.(s)}
              style={({ pressed }) => [styles.item, pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] }]}
            >
              <View style={styles.rail}>
                <LinearGradient colors={gradients.blue} style={styles.dot}>
                  <Text style={styles.dotNum}>{s.order}</Text>
                </LinearGradient>
                {!last && <View style={styles.line} />}
              </View>
              <View style={[styles.card, { borderLeftColor: g0 }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.name} numberOfLines={1}>{s.name}</Text>
                    <Text style={styles.meta}>{s.id}</Text>
                  </View>
                  <View style={[styles.scoreOrb, { backgroundColor: bandColor[band] + '18' }]}>
                    <Text style={{ color: bandColor[band], fontWeight: '800', fontSize: 16 }}>{Math.round(s.risk_score)}</Text>
                  </View>
                </View>
                <View style={[styles.riskPill, { backgroundColor: bandColor[band] + '16' }]}>
                  <View style={[styles.riskDot, { backgroundColor: bandColor[band] }]} />
                  <Text style={{ color: bandColor[band], fontWeight: '700', fontSize: 11, textTransform: 'capitalize' }}>{band}</Text>
                  <Icon name="chevron-right" size={14} color={colors.muted2} style={{ marginLeft: 'auto' }} />
                </View>
              </View>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { width: '100%', overflow: 'hidden', borderRadius: radius.xl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: space.xl,
    gap: space.md,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#fff', fontSize: 17, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.78)', fontSize: 11.5, marginTop: 3, lineHeight: 16 },
  kmBadge: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  kmText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  kmUnit: { color: 'rgba(255,255,255,0.75)', fontSize: 9, fontWeight: '700' },
  timeline: { padding: space.lg, paddingTop: space.md, backgroundColor: colors.surfaceSoft },
  item: { flexDirection: 'row', gap: space.md, marginBottom: 4 },
  rail: { alignItems: 'center', width: 38 },
  dot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.sm,
    shadowColor: colors.accent,
  },
  dotNum: { color: '#fff', fontWeight: '800', fontSize: 13 },
  line: { width: 2, flex: 1, minHeight: 32, backgroundColor: colors.accent + '33', marginVertical: 4, borderRadius: 1 },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    padding: space.lg,
    marginBottom: space.md,
    ...shadow.sm,
  },
  name: { color: colors.text, fontWeight: '800', fontSize: 15 },
  meta: { color: colors.muted, fontSize: 11, marginTop: 3 },
  scoreOrb: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  riskPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  riskDot: { width: 7, height: 7, borderRadius: 4 },
})
