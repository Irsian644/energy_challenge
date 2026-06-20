/** Live NTL / theft intelligence for operator home — wired to VoltGuard API. */
import { useEffect, useState } from 'react'
import { ActivityIndicator, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import {
  isOnline,
  loadFeederNtlRisk,
  loadModelIntelligence,
  loadSpatialHotspots,
  loadStats,
  type FeederNtlRisk,
  type ModelIntelligence,
  type SpatialZone,
} from './api'
import type { StatsInfo } from './data'
import { bandColor, bandFor, colors, gradients, radius } from './theme'
import { AnimatedBar, Icon } from './ui'

export default function OperatorTheftPanel({ lang }: { lang: 'en' | 'sq' }) {
  const sq = lang === 'sq'
  const [loading, setLoading] = useState(true)
  const [online, setOnline] = useState(false)
  const [stats, setStats] = useState<StatsInfo | null>(null)
  const [model, setModel] = useState<ModelIntelligence | null>(null)
  const [zones, setZones] = useState<SpatialZone[]>([])
  const [feeders, setFeeders] = useState<FeederNtlRisk[]>([])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      const on = await isOnline()
      if (cancelled) return
      setOnline(on)
      if (!on) {
        setLoading(false)
        return
      }
      const [s, m, z, f] = await Promise.all([
        loadStats(),
        loadModelIntelligence(),
        loadSpatialHotspots(25),
        loadFeederNtlRisk(4),
      ])
      if (cancelled) return
      setStats(s)
      setModel(m)
      setZones(z?.zones ?? [])
      setFeeders(f)
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (!online && !stats) {
    return (
      <View style={{ padding: 16 }}>
        <Text style={{ color: colors.muted, fontSize: 13 }}>
          {sq ? 'Lidhuni për inteligjencë NTL live.' : 'Connect for live NTL intelligence.'}
        </Text>
      </View>
    )
  }

  if (loading) {
    return (
      <View style={{ padding: 24, alignItems: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    )
  }

  return (
    <View style={{ padding: 16, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <LinearGradient colors={gradients.blue} style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="shield" size={18} color="#fff" />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>
            {sq ? 'Inteligjencë NTL' : 'NTL Intelligence'}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 11 }}>
            {sq ? 'Humbje jo-teknike · live API' : 'Non-technical losses · live API'}
          </Text>
        </View>
      </View>

      {stats ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[
            { label: sq ? 'Klientë' : 'Customers', value: stats.total_customers, color: colors.accent },
            { label: sq ? 'Rrezik lartë' : 'High risk', value: stats.high_risk_count, color: colors.high },
            {
              label: 'ROC-AUC',
              value: model?.metrics?.roc_auc?.toFixed(2) ?? '—',
              color: colors.low,
            },
          ].map((m) => (
            <View
              key={m.label}
              style={{
                flex: 1,
                backgroundColor: colors.surfaceSoft,
                borderRadius: radius.md,
                padding: 12,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ color: colors.muted2, fontSize: 9, fontWeight: '700', textTransform: 'uppercase' }}>{m.label}</Text>
              <Text style={{ color: m.color, fontSize: 20, fontWeight: '800', marginTop: 4 }}>{m.value}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {zones.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>
            {sq ? 'ZONA DBSCAN' : 'DBSCAN HOTSPOTS'} · {zones.length}
          </Text>
          {zones.slice(0, 2).map((z) => {
            const band = bandFor(z.avg_risk)
            return (
              <View
                key={z.cluster_id}
                style={{
                  padding: 12,
                  borderRadius: radius.md,
                  backgroundColor: colors.surfaceSoft,
                  borderLeftWidth: 4,
                  borderLeftColor: bandColor[band],
                }}
              >
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>{z.label}</Text>
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
                  {z.customer_count} · avg {z.avg_risk} · {z.critical_count} critical
                </Text>
              </View>
            )
          })}
        </View>
      ) : null}

      {feeders.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>
            {sq ? 'FEEDER NTL' : 'FEEDER NTL RISK'}
          </Text>
          {feeders.map((f) => (
            <View key={f.feeder_id} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{f.feeder_id}</Text>
                <Text style={{ color: colors.high, fontWeight: '800', fontSize: 12 }}>{f.ntl_risk_score}% NTL</Text>
              </View>
              <AnimatedBar value={Math.min(f.ntl_risk_score / 100, 1)} color={colors.high} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}
