/**
 * Field Team — high-precision AI fraud alert card + mini consumption chart.
 * Built on react-native-svg + the shared VoltGuard UI (GlassCard, Icon, etc.).
 * Scoped to the Field Team role; not imported by other roles.
 */
import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native'
import { riskLevel, type FieldTask, type FraudIntel } from './fieldTeamData'
import type { Key } from './i18n'
import { colors, radius, shadow } from './theme'
import { GlassCard, Icon, type IconName, Pill } from './ui'

const LEVEL_COLOR: Record<'critical' | 'high' | 'medium' | 'low', string> = {
  critical: colors.critical,
  high: colors.high,
  medium: colors.medium,
  low: colors.low,
}

const INDICATOR_META: Record<FraudIntel['indicators'][number], { icon: IconName; key: Key }> = {
  drop: { icon: 'trending-down', key: 'ft_ind_drop' },
  spike: { icon: 'trending-up', key: 'ft_ind_spike' },
  night_load: { icon: 'moon', key: 'ft_ind_night_load' },
  zero_days: { icon: 'minus-circle', key: 'ft_ind_zero_days' },
  flat: { icon: 'minus', key: 'ft_ind_flat' },
}

/** 12-month consumption micro-chart. Recent anomalous months are highlighted. */
export function MiniConsumptionChart({
  data,
  level,
  height = 56,
  highlightFrom = 8,
}: {
  data: number[]
  level: 'critical' | 'high' | 'medium' | 'low'
  height?: number
  highlightFrom?: number
}) {
  const max = Math.max(...data, 1)
  const grow = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(grow, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start()
  }, [grow])
  const hot = LEVEL_COLOR[level]
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 3 }}>
      {data.map((v, i) => {
        const pct = Math.max(6, (v / max) * 100)
        const isHot = i >= highlightFrom
        return (
          <Animated.View
            key={i}
            style={{
              flex: 1,
              height: grow.interpolate({ inputRange: [0, 1], outputRange: ['6%', `${pct}%`] }),
              borderRadius: 3,
              backgroundColor: isHot ? hot : colors.bg3,
              opacity: isHot ? 1 : 0.7,
            }}
          />
        )
      })}
    </View>
  )
}

/** Risk-score gauge chip (0.00–1.00): counts up on load, pulses if high risk. */
function RiskChip({ score, t }: { score: number; t: (k: Key) => string }) {
  const level = riskLevel(score)
  const col = LEVEL_COLOR[level]
  const highRisk = level === 'critical' || level === 'high'

  const a = useRef(new Animated.Value(0)).current
  const [display, setDisplay] = useState('0.00')
  const pulse = useRef(new Animated.Value(1)).current

  useEffect(() => {
    const id = a.addListener(({ value }) => setDisplay(value.toFixed(2)))
    Animated.timing(a, { toValue: score, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start()
    return () => a.removeListener(id)
  }, [a, score])

  useEffect(() => {
    if (!highRisk) return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.06, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [highRisk, pulse])

  return (
    <Animated.View style={[styles.riskChip, { backgroundColor: col + '16', borderColor: col + '40', transform: [{ scale: pulse }] }]}>
      <Text style={[styles.riskValue, { color: col }]}>{display}</Text>
      <Text style={styles.riskLabel}>{t('ft_risk_score')}</Text>
    </Animated.View>
  )
}

/**
 * High-precision alert card: customer ID, color-coded risk score, AI reasoning,
 * mini consumption graph, peer/history comparison, location + area density,
 * status badge, and on-site verdict actions.
 */
export function FieldAlertCard({
  task,
  lang,
  t,
  onStart,
  onVerdict,
  onMap,
}: {
  task: FieldTask
  lang: Lang
  t: (k: Key) => string
  onStart: () => void
  onVerdict: (v: 'fraud' | 'safe') => void
  onMap: () => void
}) {
  const f = task.fraud
  if (!f) return null
  const level = riskLevel(f.riskScore)
  const col = LEVEL_COLOR[level]
  const sq = lang === 'sq'

  const statusBadge = f.verdict === 'fraud'
    ? { label: t('ft_status_verified'), color: colors.critical }
    : f.verdict === 'safe'
      ? { label: t('ft_status_false'), color: colors.low }
      : { label: t('ft_status_pending'), color: colors.medium }

  return (
    <GlassCard glow={col}>
      {/* severity rail + header */}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={[styles.rail, { backgroundColor: col }]} />
        <View style={{ flex: 1 }}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.customerId}>#{f.customerId}</Text>
              <Text style={styles.title} numberOfLines={1}>{task.title}</Text>
            </View>
            <RiskChip score={f.riskScore} t={t} />
          </View>

          {/* status + location */}
          <View style={styles.metaRow}>
            <Pill label={statusBadge.label} color={statusBadge.color} />
            <View style={styles.locChip}>
              <Icon name="map-pin" size={11} color={colors.muted} />
              <Text style={styles.locText} numberOfLines={1}>{task.location}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Explainable AI reasoning */}
      <View style={[styles.reasonBox, { backgroundColor: col + '0E', borderColor: col + '2A' }]}>
        <View style={styles.reasonHead}>
          <Icon name="cpu" size={13} color={col} />
          <Text style={[styles.reasonLabel, { color: col }]}>{t('ft_why_flagged')}</Text>
        </View>
        <Text style={styles.reasonText}>{sq ? f.anomaly.sq : f.anomaly.en}</Text>
      </View>

      {/* mini consumption chart */}
      <View style={{ marginTop: 14 }}>
        <View style={styles.chartHead}>
          <Text style={styles.sectionMini}>{t('ft_consumption_12mo')}</Text>
          <Text style={styles.kwhUnit}>kWh</Text>
        </View>
        <MiniConsumptionChart data={f.kwh12mo} level={level} />
      </View>

      {/* comparison stats */}
      <View style={styles.compRow}>
        <CompStat value={`${f.changePct > 0 ? '+' : ''}${f.changePct}%`} label={t('ft_vs_history')} negative={f.changePct < 0} positive={f.changePct > 0} />
        <CompStat value={`${f.vsPeersPct > 0 ? '+' : ''}${f.vsPeersPct}%`} label={t('ft_vs_peers')} negative={f.vsPeersPct < 0} positive={f.vsPeersPct > 0} />
        <CompStat value={`${f.areaDensity}`} label={t('ft_area_density')} />
      </View>

      {/* indicators */}
      <View style={styles.indicatorRow}>
        {f.indicators.map((ind) => {
          const m = INDICATOR_META[ind]
          return (
            <View key={ind} style={styles.indChip}>
              <Icon name={m.icon} size={11} color={col} />
              <Text style={[styles.indText, { color: col }]}>{t(m.key)}</Text>
            </View>
          )
        })}
      </View>

      {/* field action system */}
      {f.verdict ? (
        <View style={[styles.verdictDone, { backgroundColor: statusBadge.color + '12' }]}>
          <Icon name={f.verdict === 'fraud' ? 'alert-octagon' : 'check-circle'} size={15} color={statusBadge.color} />
          <Text style={[styles.verdictDoneText, { color: statusBadge.color }]}>
            {f.verdict === 'fraud' ? t('ft_verdict_fraud') : t('ft_verdict_safe')}
          </Text>
          {f.verdictAt ? <Text style={styles.verdictTime}>{t('ft_logged_at')} {f.verdictAt}</Text> : null}
        </View>
      ) : (
        <View style={styles.actionRow}>
          <Pressable onPress={onStart} style={[styles.actionBtn, styles.actionPrimary]}>
            <Icon name="play" size={14} color="#fff" />
            <Text style={styles.actionPrimaryText}>{t('ft_start_inspection')}</Text>
          </Pressable>
          <Pressable onPress={() => onVerdict('fraud')} style={[styles.actionIconBtn, { backgroundColor: colors.critical + '16' }]}>
            <Icon name="alert-octagon" size={16} color={colors.critical} />
          </Pressable>
          <Pressable onPress={() => onVerdict('safe')} style={[styles.actionIconBtn, { backgroundColor: colors.low + '16' }]}>
            <Icon name="check" size={16} color={colors.low} />
          </Pressable>
          <Pressable onPress={onMap} style={[styles.actionIconBtn, { backgroundColor: colors.accent + '16' }]}>
            <Icon name="map" size={16} color={colors.accent} />
          </Pressable>
        </View>
      )}
    </GlassCard>
  )
}

function CompStat({ value, label, negative, positive }: { value: string; label: string; negative?: boolean; positive?: boolean }) {
  const col = negative ? colors.critical : positive ? colors.high : colors.text
  return (
    <View style={styles.compStat}>
      <Text style={[styles.compValue, { color: col }]}>{value}</Text>
      <Text style={styles.compLabel} numberOfLines={2}>{label}</Text>
    </View>
  )
}

// Lang type imported lazily to avoid a circular import in some setups.
type Lang = 'en' | 'sq'

const styles = StyleSheet.create({
  rail: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  customerId: { color: colors.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.3 },
  title: { color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 2, letterSpacing: -0.2 },
  riskChip: { alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.md, borderWidth: 1 },
  riskValue: { fontSize: 18, fontWeight: '800', letterSpacing: -0.5 },
  riskLabel: { color: colors.muted, fontSize: 9, fontWeight: '700', marginTop: 1, textTransform: 'uppercase', letterSpacing: 0.3 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  locChip: { flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 },
  locText: { color: colors.muted, fontSize: 11.5, fontWeight: '600', flex: 1 },
  reasonBox: { marginTop: 14, padding: 12, borderRadius: radius.md, borderWidth: 1 },
  reasonHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  reasonLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' },
  reasonText: { color: colors.text, fontSize: 12.5, lineHeight: 18, fontWeight: '500' },
  chartHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionMini: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  kwhUnit: { color: colors.muted2, fontSize: 10, fontWeight: '700' },
  compRow: { flexDirection: 'row', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  compStat: { flex: 1, alignItems: 'center' },
  compValue: { fontSize: 16, fontWeight: '800', letterSpacing: -0.3 },
  compLabel: { color: colors.muted, fontSize: 9.5, fontWeight: '600', marginTop: 3, textAlign: 'center', lineHeight: 12 },
  indicatorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  indChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border },
  indText: { fontSize: 10.5, fontWeight: '700' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: radius.md, paddingVertical: 12 },
  actionPrimary: { flex: 1, backgroundColor: colors.accent, ...shadow.sm },
  actionPrimaryText: { color: '#fff', fontWeight: '800', fontSize: 13.5 },
  actionIconBtn: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  verdictDone: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, padding: 12, borderRadius: radius.md },
  verdictDoneText: { fontWeight: '800', fontSize: 13 },
  verdictTime: { color: colors.muted, fontSize: 11, marginLeft: 'auto', fontWeight: '600' },
})
