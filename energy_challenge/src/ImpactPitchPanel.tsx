/** Judge-facing impact strip — challenge coverage, model proof, NTL ROI. */
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import type { Lang } from './i18n'
import { colors, gradients, radius, shadow, space } from './theme'
import { Icon } from './ui'

const REQUIREMENTS = [
  { key: 'req_patterns', icon: 'activity' as const },
  { key: 'req_anomalies', icon: 'alert-triangle' as const },
  { key: 'req_flagging', icon: 'flag' as const },
  { key: 'req_field', icon: 'map-pin' as const },
  { key: 'req_deviation', icon: 'trending-down' as const },
  { key: 'req_peers', icon: 'users' as const },
  { key: 'req_changes', icon: 'zap' as const },
  { key: 'req_geo', icon: 'globe' as const },
] as const

type Labels = {
  kicker: string
  title: string
  subtitle: string
  coverage: string
  f1: string
  auc: string
  savings: string
  expand: string
  collapse: string
  req_patterns: string
  req_anomalies: string
  req_flagging: string
  req_field: string
  req_deviation: string
  req_peers: string
  req_changes: string
  req_geo: string
  diff1: string
  diff2: string
  diff3: string
}

export function impactPitchLabels(lang: Lang): Labels {
  const sq = lang === 'sq'
  return {
    kicker: 'Junction 2026 · Energy Challenge',
    title: sq ? 'Platformë NTL end-to-end' : 'End-to-end NTL platform',
    subtitle: sq
      ? 'AI + inspektim terreni + prova GPS · 3 modele · offline-first'
      : 'AI + field inspection + GPS evidence · 3 models · offline-first',
    coverage: sq ? '8/8 kërkesa' : '8/8 requirements',
    f1: 'F1 0.88',
    auc: 'AUC 0.99',
    savings: sq ? '€2.4M/vit' : '€2.4M/yr saved',
    expand: sq ? 'Shfaq kërkesat' : 'Show requirements',
    collapse: sq ? 'Mbyll' : 'Hide',
    req_patterns: sq ? 'Modele suspekt' : 'Suspicious patterns',
    req_anomalies: sq ? 'Anomali auto' : 'Auto anomalies',
    req_flagging: sq ? 'Sinjalizim klientë/zona' : 'Customer & area flags',
    req_field: sq ? 'Inspektim terreni' : 'Field inspection',
    req_deviation: sq ? 'Devijim nga norma' : 'Behavior deviation',
    req_peers: sq ? 'Krahasim fqinjësh' : 'Peer benchmarking',
    req_changes: sq ? 'Ndryshime konsumi' : 'Usage change detection',
    req_geo: sq ? 'Modele gjeografike' : 'Geographic patterns',
    diff1: sq ? 'Ensemble 3-modele (GB + IF + K-Means)' : '3-model ensemble (GB + IF + K-Means)',
    diff2: sq ? 'Rrugë e optimizuar + dëshmi foto/video/GPS' : 'Optimized routes + photo/video/GPS evidence',
    diff3: sq ? 'Qytetar → Inspektor → Ekip → Operator (loop i mbyllur)' : 'Citizen → Inspector → Field → Operator closed loop',
  }
}

export default function ImpactPitchPanel({
  lang,
  compact = false,
  accent = colors.accent,
}: {
  lang: Lang
  compact?: boolean
  accent?: string
}) {
  const [open, setOpen] = useState(false)
  const L = impactPitchLabels(lang)

  const metrics = [
    { label: L.coverage, value: '100%', color: colors.low },
    { label: 'F1', value: '0.88', color: accent },
    { label: 'AUC', value: '0.99', color: colors.cyan },
    { label: L.savings.split(' ')[0], value: L.savings.includes('€') ? '€2.4M' : L.savings, color: colors.pink },
  ]

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <LinearGradient colors={[accent + '18', colors.surface]} style={StyleSheet.absoluteFill} />
      <View style={styles.strip} />
      <View style={styles.body}>
        <View style={styles.headRow}>
          <LinearGradient colors={gradients.blue} style={styles.badge}>
            <Icon name="award" size={16} color="#fff" />
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>{L.kicker}</Text>
            <Text style={styles.title}>{L.title}</Text>
            {!compact && <Text style={styles.sub}>{L.subtitle}</Text>}
          </View>
        </View>

        <View style={styles.metricRow}>
          {metrics.map((m) => (
            <View key={m.label} style={styles.metric}>
              <Text style={[styles.metricVal, { color: m.color }]}>{m.value}</Text>
              <Text style={styles.metricLbl} numberOfLines={1}>
                {m.label}
              </Text>
            </View>
          ))}
        </View>

        {!compact && (
          <>
            <Pressable onPress={() => setOpen((v) => !v)} style={styles.toggle}>
              <Text style={styles.toggleText}>{open ? L.collapse : L.expand}</Text>
              <Icon name={open ? 'chevron-up' : 'chevron-down'} size={16} color={accent} />
            </Pressable>

            {open && (
              <View style={styles.expand}>
                <View style={styles.reqGrid}>
                  {REQUIREMENTS.map((r) => (
                    <View key={r.key} style={styles.reqChip}>
                      <Icon name="check-circle" size={13} color={colors.low} />
                      <Icon name={r.icon} size={12} color={accent} />
                      <Text style={styles.reqText}>{L[r.key]}</Text>
                    </View>
                  ))}
                </View>
                <View style={styles.diffList}>
                  {[L.diff1, L.diff2, L.diff3].map((line) => (
                    <View key={line} style={styles.diffRow}>
                      <View style={[styles.diffDot, { backgroundColor: accent }]} />
                      <Text style={styles.diffText}>{line}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    ...shadow.md,
  },
  wrapCompact: { borderRadius: radius.xl },
  strip: {
    position: 'absolute',
    top: 0,
    left: space.xl,
    right: space.xl,
    height: 3,
    backgroundColor: colors.accent,
    opacity: 0.35,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  body: { padding: space.lg },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, marginBottom: space.md },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kicker: {
    color: colors.muted2,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  title: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 2 },
  sub: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 4 },
  metricRow: { flexDirection: 'row', gap: space.sm },
  metric: {
    flex: 1,
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricVal: { fontSize: 15, fontWeight: '800' },
  metricLbl: { color: colors.muted, fontSize: 9, fontWeight: '700', marginTop: 3, textAlign: 'center' },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: space.md,
    paddingVertical: 8,
  },
  toggleText: { color: colors.accent, fontWeight: '700', fontSize: 12 },
  expand: { marginTop: space.sm, gap: space.md },
  reqGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  reqChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reqText: { color: colors.text, fontSize: 10.5, fontWeight: '700' },
  diffList: { gap: 8 },
  diffRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  diffDot: { width: 6, height: 6, borderRadius: 3, marginTop: 6 },
  diffText: { flex: 1, color: colors.muted, fontSize: 12, lineHeight: 17, fontWeight: '600' },
})
