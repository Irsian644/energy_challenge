/** DBSCAN spatial anomaly zones — theft-prone geographic clusters. */
import { Text, TouchableOpacity, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { bandColor, bandFor, colors, gradients, radius } from './theme'
import type { SpatialZone } from './api'
import { Icon } from './ui'

export default function SpatialZonesPanel({
  zones,
  summary,
  onSelectZone,
}: {
  zones: SpatialZone[]
  summary?: string
  onSelectZone?: (zone: SpatialZone) => void
}) {
  if (!zones.length) {
    return (
      <View style={{ padding: 18 }}>
        <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>
          {summary ?? 'No spatial clusters detected.'}
        </Text>
      </View>
    )
  }

  return (
    <View style={{ padding: 18, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <LinearGradient colors={gradients.pinkv} style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="map" size={16} color="#fff" />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>Geographic anomaly zones</Text>
          <Text style={{ color: colors.muted, fontSize: 11 }}>DBSCAN spatial clustering</Text>
        </View>
        <View style={{ backgroundColor: colors.accentSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill }}>
          <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 12 }}>{zones.length}</Text>
        </View>
      </View>

      {summary ? <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>{summary}</Text> : null}

      {zones.map((z, i) => {
        const band = bandFor(z.avg_risk)
        return (
          <TouchableOpacity
            key={z.cluster_id}
            activeOpacity={0.88}
            onPress={() => onSelectZone?.(z)}
            style={{
              backgroundColor: colors.surface,
              borderRadius: radius.lg,
              padding: 14,
              borderWidth: 1,
              borderColor: colors.border,
              borderLeftWidth: 5,
              borderLeftColor: bandColor[band],
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, flex: 1, paddingRight: 8 }}>{z.label}</Text>
              <View style={{ backgroundColor: bandColor[band] + '22', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm }}>
                <Text style={{ color: bandColor[band], fontSize: 10, fontWeight: '800' }}>{Math.round(z.avg_risk)}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 }}>
              <StatChip icon="users" label={`${z.customer_count} customers`} />
              <StatChip icon="alert-triangle" label={`${z.critical_count} critical`} />
              <StatChip icon="maximize" label={`${z.radius_km} km`} />
            </View>
            {z.districts.length ? (
              <Text style={{ color: colors.muted2, fontSize: 10, marginTop: 8 }}>{z.districts.join(' · ')}</Text>
            ) : null}
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

function StatChip({ icon, label }: { icon: 'users' | 'alert-triangle' | 'maximize'; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Icon name={icon} size={11} color={colors.muted} />
      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600' }}>{label}</Text>
    </View>
  )
}
