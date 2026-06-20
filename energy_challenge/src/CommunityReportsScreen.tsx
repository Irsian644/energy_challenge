/** Inspector view — triage citizen-submitted community theft reports. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { listReports, updateReport, type Report } from './api'
import type { Case } from './data'
import { isDisplayableMedia } from './inspectionEvidence'
import * as H from './haptics'
import { type Key, type Lang } from './i18n'
import ReportMediaGallery from './ReportMediaGallery'
import type { Session } from './store'
import { colors, gradients, radius } from './theme'
import { Chip, EmptyState, FadeSlide, GlassCard, GlowButton, Icon, Pill, ScreenHeader, StatStrip } from './ui'

const STATUS_COLOR: Record<string, string> = {
  new: colors.accent,
  investigating: colors.medium,
  resolved: colors.low,
}

const SEED_REPORTS: Report[] = [
  {
    id: 'REP-0001',
    reporter: 'Anonymous citizen',
    type: 'tampering',
    description: 'Meter tampering suspected at neighbour',
    district: 'Tirana',
    customer_id: 'ALB-100042',
    media: [],
    status: 'investigating',
    assigned_to: null,
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'REP-0002',
    reporter: 'Anonymous citizen',
    type: 'illegal_connection',
    description: 'Illegal wire connection on the pole',
    district: 'Durrës',
    customer_id: 'ALB-100088',
    media: ['/api/reports/media/REP-0002/evidence_1.png'],
    status: 'new',
    assigned_to: null,
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'REP-0003',
    reporter: 'Anonymous citizen',
    type: 'meter_fault',
    description: 'Meter running backwards',
    district: 'Vlorë',
    customer_id: 'ALB-100120',
    media: [],
    status: 'resolved',
    assigned_to: 'Inspector Demo',
    created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
]

type StatusFilter = 'all' | 'new' | 'investigating' | 'resolved'

function typeLabel(t: (k: Key) => string, type: string): string {
  const map: Record<string, Key> = {
    tampering: 'rt_tampering',
    illegal_connection: 'rt_illegal',
    bypass: 'rt_bypass',
    meter_fault: 'rt_meter_fault',
    other: 'rt_other',
  }
  const key = map[type]
  return key ? t(key) : type.replace(/_/g, ' ')
}

function statusLabel(t: (k: Key) => string, status: string): string {
  const map: Record<string, Key> = {
    new: 'status_new',
    investigating: 'status_investigating',
    resolved: 'status_resolved',
  }
  const key = map[status]
  return key ? t(key) : status
}

export default function CommunityReportsScreen({
  t,
  lang,
  session,
  cases,
  onOpenCase,
}: {
  t: (k: Key) => string
  lang: Lang
  session: Session
  cases: Case[]
  onOpenCase: (customerId: string) => void
}) {
  const sq = lang === 'sq'
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const rows = await listReports()
    setReports(rows.length ? rows : SEED_REPORTS)
  }, [])

  useEffect(() => {
    void load().finally(() => setLoading(false))
  }, [load])

  const onRefresh = async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }

  const counts = useMemo(
    () => ({
      new: reports.filter((r) => r.status === 'new').length,
      investigating: reports.filter((r) => r.status === 'investigating').length,
      resolved: reports.filter((r) => r.status === 'resolved').length,
    }),
    [reports],
  )

  const shown = useMemo(
    () => (filter === 'all' ? reports : reports.filter((r) => r.status === filter)),
    [filter, reports],
  )

  const patchReport = async (id: string, body: { status?: string; assigned_to?: string }) => {
    setBusyId(id)
    const updated = await updateReport(id, body)
    if (updated) {
      H.success()
      setReports((prev) => prev.map((r) => (r.id === id ? updated : r)))
    } else {
      setReports((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                ...body,
                assigned_to: body.assigned_to ?? r.assigned_to,
              }
            : r,
        ),
      )
      H.tap()
    }
    setBusyId(null)
  }

  const filters: { key: StatusFilter; label: string; count?: number }[] = [
    { key: 'all', label: sq ? 'Të gjitha' : 'All', count: reports.length },
    { key: 'new', label: t('status_new'), count: counts.new },
    { key: 'investigating', label: t('status_investigating'), count: counts.investigating },
    { key: 'resolved', label: t('status_resolved'), count: counts.resolved },
  ]

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.pink} />
      </View>
    )
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={colors.pink} />}
    >
      <ScreenHeader title={t('my_reports')} subtitle={t('insp_community_sub')} />

      <FadeSlide delay={30}>
        <StatStrip
          items={[
            { label: t('status_new'), value: counts.new, color: colors.accent },
            { label: t('status_investigating'), value: counts.investigating, color: colors.medium },
            { label: t('status_resolved'), value: counts.resolved, color: colors.low },
          ]}
        />
      </FadeSlide>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {filters.map((f) => (
          <Chip
            key={f.key}
            label={f.count != null ? `${f.label} · ${f.count}` : f.label}
            active={filter === f.key}
            onPress={() => { H.tap(); setFilter(f.key) }}
            grad={gradients.pinkv}
          />
        ))}
      </ScrollView>

      {shown.length === 0 ? (
        <EmptyState icon="inbox" title={t('insp_no_reports')} />
      ) : (
        shown.map((r, i) => {
          const open = expanded === r.id
          const linked = r.customer_id ? cases.find((c) => c.id === r.customer_id) : null
          return (
            <FadeSlide key={r.id} delay={50 + i * 35}>
              <Pressable onPress={() => { H.tap(); setExpanded(open ? null : r.id) }}>
                <GlassCard glow={STATUS_COLOR[r.status] ?? colors.muted2} glass>
                  <View style={styles.rowTop}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.reportId}>{r.id}</Text>
                      <Text style={styles.reportType}>{typeLabel(t, r.type)}</Text>
                    </View>
                    <Pill label={statusLabel(t, r.status)} color={STATUS_COLOR[r.status] ?? colors.muted2} />
                  </View>
                  <Text style={styles.desc} numberOfLines={open ? 6 : 2}>
                    {r.description || '—'}
                  </Text>

                  {(r.media?.length ?? 0) > 0 ? (
                    <View style={styles.mediaBlock}>
                      <View style={styles.mediaLabelRow}>
                        <Icon name="camera" size={12} color={colors.muted2} />
                        <Text style={styles.mediaLabel}>
                          {sq ? 'Dëshmi foto/video' : 'Photo / video evidence'}
                        </Text>
                      </View>
                      <ReportMediaGallery
                        media={r.media!.filter((m) => isDisplayableMedia(m) || m.startsWith('/api/'))}
                        compact={!open}
                      />
                    </View>
                  ) : null}

                  <View style={styles.metaRow}>
                    <Icon name="map-pin" size={12} color={colors.muted2} />
                    <Text style={styles.meta}>{r.district ?? '—'}</Text>
                    <Text style={styles.metaDot}>·</Text>
                    <Text style={styles.meta}>{r.created_at.slice(0, 10)}</Text>
                  </View>

                  {open ? (
                    <View style={styles.actions}>
                      {r.status === 'new' ? (
                        <GlowButton
                          label={t('insp_take_report')}
                          icon="search"
                          onPress={() => void patchReport(r.id, { status: 'investigating', assigned_to: session.name })}
                          colorsArr={gradients.blue}
                          disabled={busyId === r.id}
                        />
                      ) : null}
                      {r.status === 'investigating' ? (
                        <GlowButton
                          label={t('insp_resolve_report')}
                          icon="check-circle"
                          onPress={() => void patchReport(r.id, { status: 'resolved' })}
                          colorsArr={gradients.success}
                          disabled={busyId === r.id}
                        />
                      ) : null}
                      {r.customer_id && linked ? (
                        <GlowButton
                          label={t('insp_open_case')}
                          icon="external-link"
                          onPress={() => { H.tap(); onOpenCase(r.customer_id!) }}
                          colorsArr={gradients.violet}
                        />
                      ) : null}
                      {r.assigned_to ? (
                        <Text style={styles.assigned}>
                          {sq ? 'Caktuar:' : 'Assigned:'} {r.assigned_to}
                        </Text>
                      ) : (
                        <Text style={styles.anon}>{t('anonymous_note')}</Text>
                      )}
                    </View>
                  ) : null}
                </GlassCard>
              </Pressable>
            </FadeSlide>
          )
        })
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 120, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  filters: { gap: 8, paddingVertical: 2 },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 },
  reportId: { color: colors.muted2, fontSize: 11, fontWeight: '700', fontFamily: 'monospace' },
  reportType: { color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 2 },
  desc: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  mediaBlock: { marginTop: 10, gap: 6 },
  mediaLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  mediaLabel: { color: colors.muted2, fontSize: 11, fontWeight: '700' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, flexWrap: 'wrap' },
  meta: { color: colors.muted2, fontSize: 11 },
  metaDot: { color: colors.muted2, fontSize: 11 },
  actions: { gap: 10, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  assigned: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  anon: { color: colors.muted2, fontSize: 11, lineHeight: 16 },
})
