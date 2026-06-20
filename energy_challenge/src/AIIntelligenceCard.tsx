/** AI model card — challenge coverage for operator/analyst view. */
import { Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { colors, gradients, radius, shadow } from './theme'
import type { ModelIntelligence } from './api'
import { Icon } from './ui'

export default function AIIntelligenceCard({ data }: { data: ModelIntelligence }) {
  const coverage = data.challenge_coverage ?? {}
  const covered = Object.values(coverage).filter(Boolean).length
  const total = Object.keys(coverage).length

  return (
    <View style={{ padding: 18, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <LinearGradient colors={gradients.blue} style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="cpu" size={20} color="#fff" />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800' }}>VoltGuard AI Engine</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 3, lineHeight: 18 }}>
            Hybrid: Isolation Forest + Gradient Boosting + K-Means + DBSCAN
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {data.methods.map((m) => (
          <View
            key={m.name}
            style={{
              backgroundColor: colors.surface,
              borderRadius: radius.md,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderWidth: 1,
              borderColor: colors.border,
              minWidth: '47%',
              flexGrow: 1,
              ...shadow.sm,
            }}
          >
            <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '800' }}>{m.name}</Text>
            <Text style={{ color: colors.muted, fontSize: 10, marginTop: 4, lineHeight: 14 }}>{m.role}</Text>
            <Text style={{ color: colors.muted2, fontSize: 9, marginTop: 4, fontWeight: '700' }}>{m.weight}</Text>
          </View>
        ))}
      </View>

      {data.metrics?.roc_auc != null && (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Metric label="ROC-AUC" value={String(data.metrics.roc_auc)} accent={colors.accent} />
          <Metric label="Precision" value={String(data.metrics.precision ?? '—')} accent={colors.violet} />
          <Metric label="Scored" value={String(data.customers_scored)} accent={colors.low} />
        </View>
      )}

      <View
        style={{
          paddingTop: 12,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.surfaceSoft,
          borderRadius: radius.md,
          padding: 12,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>Challenge coverage</Text>
          <Text style={{ color: colors.low, fontSize: 12, fontWeight: '800' }}>
            {covered}/{total}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {Object.entries(coverage).map(([k, ok]) => (
            <View
              key={k}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                backgroundColor: ok ? colors.greenSoft : colors.surfaceMuted,
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderRadius: radius.sm,
              }}
            >
              <Icon name={ok ? 'check-circle' : 'circle'} size={10} color={ok ? colors.low : colors.muted2} />
              <Text style={{ color: ok ? colors.text : colors.muted2, fontSize: 10, fontWeight: '700' }}>
                {k.replace(/_/g, ' ')}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  )
}

function Metric({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, padding: 12, borderWidth: 1, borderColor: colors.border }}>
      <Text style={{ color: colors.muted2, fontSize: 9, fontWeight: '700', textTransform: 'uppercase' }}>{label}</Text>
      <Text style={{ color: accent, fontSize: 18, fontWeight: '800', marginTop: 4 }}>{value}</Text>
    </View>
  )
}
