/** Business-focused insights panel — no ML accuracy metrics. */
import { View, Text, StyleSheet } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { colors, gradients, radius, space } from './theme'
import { Icon, type IconName } from './ui'

export interface BusinessInsight {
  riskLevel: string
  riskScore: number
  anomaly: string
  recommendedAction: string
  openAlerts: number
  highRiskCount: number
}

export default function BusinessInsightsPanel({
  insight,
  labels,
}: {
  insight: BusinessInsight
  labels: {
    title: string
    risk: string
    anomaly: string
    action: string
    alerts: string
    highRisk: string
  }
}) {
  const riskColor =
    insight.riskScore >= 75 ? colors.critical : insight.riskScore >= 55 ? colors.high : colors.accent

  const rows: { icon: IconName; label: string; value: string; color?: string }[] = [
    { icon: 'alert-triangle', label: labels.risk, value: insight.riskLevel, color: riskColor },
    { icon: 'activity', label: labels.anomaly, value: insight.anomaly },
    { icon: 'navigation', label: labels.action, value: insight.recommendedAction, color: colors.accent },
  ]

  return (
    <View style={styles.wrap}>
      <LinearGradient colors={gradients.aurora} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Text style={styles.heroEyebrow}>{labels.title}</Text>
        <Text style={[styles.heroValue, { color: riskColor }]}>{Math.round(insight.riskScore)}</Text>
        <Text style={styles.heroSub}>{insight.recommendedAction}</Text>
        <View style={styles.heroPills}>
          <View style={styles.miniPill}>
            <Text style={styles.miniPillText}>{labels.alerts}: {insight.openAlerts}</Text>
          </View>
          <View style={styles.miniPill}>
            <Text style={styles.miniPillText}>{labels.highRisk}: {insight.highRiskCount}</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.list}>
        {rows.map((r) => (
          <View key={r.label} style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: (r.color ?? colors.accent) + '18' }]}>
              <Icon name={r.icon} size={16} color={r.color ?? colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>{r.label}</Text>
              <Text style={[styles.rowValue, r.color ? { color: r.color } : undefined]}>{r.value}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { width: '100%' },
  hero: { padding: space.xxl, paddingTop: 28, paddingBottom: 24, overflow: 'hidden' },
  heroEyebrow: { color: 'rgba(255,255,255,0.82)', fontSize: 10, fontWeight: '800', letterSpacing: 2 },
  heroValue: { color: '#fff', fontSize: 48, fontWeight: '800', marginTop: 6, letterSpacing: -1 },
  heroSub: { color: 'rgba(255,255,255,0.78)', fontSize: 12.5, marginTop: 6, lineHeight: 18 },
  heroPills: { flexDirection: 'row', gap: 8, marginTop: 16, flexWrap: 'wrap' },
  miniPill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  miniPillText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  list: { padding: space.lg, gap: space.md, backgroundColor: colors.surfaceSoft },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
  },
  rowIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  rowValue: { color: colors.text, fontSize: 13.5, fontWeight: '700', marginTop: 4, lineHeight: 19 },
})
