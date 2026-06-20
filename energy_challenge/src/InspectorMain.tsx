import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Linking,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import {
  enqueue,
  flushQueue,
  flushQueueDetailed,
  getApiBase,
  getLastSync,
  getQueue,
  getQueueStats,
  isOnline,
  loadCaseDetail,
  loadCases,
  loadClusters,
  loadRegions,
  loadRoute,
  loadStats,
  setApiBase,
  casesFromGeo,
  loadGeo,
  loadInspectionQueue,
  loadDataSource,
  loadCaseAnalysis,
  loadNetworkHotspot,
  buildRouteFromCases,
  loadSpatialHotspots,
  loadModelIntelligence,
  loadFeederNtlRisk,
  listReports,
  type QueuedInspection,
  type InspectionQueueItem,
  type CaseAnalysis,
  type DataSourceInfo,
  type NetworkHotspot,
  type SpatialZone,
  type ModelIntelligence,
  type FeederNtlRisk,
} from './api'
import { loadInspectorPrefetch } from './bootstrap'
import { invalidateCache } from './apiCache'
import { CASE_STATUS_COLOR, clearCaseStatusData, markCaseInvestigating, markCaseResolved } from './caseStatus'
import { assignFieldTaskFromCase } from './fieldBridge'
import { getUnreadCount, notifyHighRiskCases, subscribeNotifications } from './notifications'
import { isExpoGo } from './expoGo'
import { formatLastSync } from './offlineSync'
import { actionHint, dataSourceLabel, inspectorBriefing, offlineCaseBriefing, timeGreeting } from './humanize'
import CommunityReportsScreen from './CommunityReportsScreen'
import EvidenceCapture from './EvidenceCapture'
import { buildCaseBrief } from './inspectionBrief'
import type { CapturedPhoto, GpsStamp } from './inspectionEvidence'
import { formatGpsLine } from './inspectionEvidence'
import type { Case, ClusterInfo, RegionInfo, StatsInfo } from './data'
import { SEED_CASES, SEED_CLUSTERS, SEED_REGIONS, SEED_STATS } from './data'
import { notifyAlert } from './notify'
import { getBookmarks, getInspected, markInspected, toggleBookmark, type Session } from './store'
import * as H from './haptics'
import { useThemeSafe } from './ThemeContext'
import { makeT, type Key, type Lang } from './i18n'
import { bandColor, bandFor, bandGradient, colors, gradients, radius, shadow } from './theme'
import {
  AnimatedBar,
  Chip,
  EmptyState,
  FadeSlide,
  GlassCard,
  FloatingTabBar,
  GlowButton,
  Icon,
  type IconName,
  Pill,
  RiskRing,
  ScreenHeader,
  SectionHeader,
  StatStrip,
} from './ui'

import InspectorHeroPanel from './InspectorHeroPanel'
import ImpactPitchPanel from './ImpactPitchPanel'
import RouteTimelinePanel from './RouteTimelinePanel'
import CaseLocationMap from './CaseLocationMap'
import AIIntelligenceCard from './AIIntelligenceCard'
import SpatialZonesPanel from './SpatialZonesPanel'
import { estimateLiveKw, fallbackTimeseries } from './data'

const LiveMap = lazy(() => import('./LiveMap'))
const RouteMap = lazy(() => import('./RouteMap'))
const ConsumptionChart = lazy(() => import('./ConsumptionChart'))
const BusinessInsightsPanel = lazy(() => import('./BusinessInsightsPanel'))

function MapFallback({ height = 200 }: { height?: number }) {
  return (
    <View style={{ height, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSoft, borderRadius: 22 }}>
      <ActivityIndicator color={colors.accent} />
    </View>
  )
}

type Tab = 'cases' | 'reports' | 'map' | 'insights' | 'route' | 'sync'

export default function InspectorMain({
  lang,
  setLang,
  session,
  onSwitchRole,
  onLogout,
}: {
  lang: Lang
  setLang: (l: Lang) => void
  session: Session
  onSwitchRole: () => void
  onLogout: () => void
}) {
  const insets = useSafeAreaInsets()
  const { theme } = useThemeSafe()
  const [tab, setTab] = useState<Tab>('cases')
  const [cases, setCases] = useState<Case[]>(SEED_CASES)
  const [source, setSource] = useState<'live' | 'cached' | 'seed'>('seed')
  const [online, setOnline] = useState(false)
  const [networkBusy, setNetworkBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [selected, setSelected] = useState<Case | null>(null)
  const [inspecting, setInspecting] = useState<Case | null>(null)
  const [route, setRoute] = useState<{ total_km: number; stops: any[] }>({ total_km: 0, stops: [] })
  const [queueLen, setQueueLen] = useState(0)
  const [stats, setStats] = useState<StatsInfo | null>(SEED_STATS)
  const [clusters, setClusters] = useState<ClusterInfo[]>(SEED_CLUSTERS)
  const [regions, setRegions] = useState<RegionInfo[]>(SEED_REGIONS)
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set())
  const [inspected, setInspected] = useState<Set<string>>(new Set())
  const [showSettings, setShowSettings] = useState(false)
  const [inspectQueue, setInspectQueue] = useState<InspectionQueueItem[]>([])
  const [dataSourceInfo, setDataSourceInfo] = useState<DataSourceInfo | null>(null)
  const [hotspot, setHotspot] = useState<NetworkHotspot | null>(null)
  const [spatialZones, setSpatialZones] = useState<SpatialZone[]>([])
  const [spatialSummary, setSpatialSummary] = useState('')
  const [modelIntel, setModelIntel] = useState<ModelIntelligence | null>(null)
  const [feederRisks, setFeederRisks] = useState<FeederNtlRisk[]>([])
  const [insightsLoading, setInsightsLoading] = useState(false)
  const [routeLoading, setRouteLoading] = useState(false)
  const [insightsRefreshing, setInsightsRefreshing] = useState(false)
  const [routeRefreshing, setRouteRefreshing] = useState(false)
  const [notifBadge, setNotifBadge] = useState(0)
  const [newReportsCount, setNewReportsCount] = useState(0)
  const t = useMemo(() => makeT(lang), [lang])
  const casesRef = useRef(cases)
  casesRef.current = cases

  const reloadInsights = useCallback(async () => {
    setInsightsLoading(true)
    try {
      const [st, cl, rg, hs, spatial, model, feeders] = await Promise.all([
        loadStats(),
        loadClusters(),
        loadRegions(),
        loadNetworkHotspot(),
        loadSpatialHotspots(35),
        loadModelIntelligence(),
        loadFeederNtlRisk(5),
      ])
      setStats(st)
      setClusters(cl)
      setRegions(rg)
      setHotspot(hs)
      setSpatialZones(spatial?.zones ?? [])
      setSpatialSummary(spatial?.summary ?? '')
      setModelIntel(model)
      setFeederRisks(feeders)
    } finally {
      setInsightsLoading(false)
    }
  }, [])

  const reloadRoute = useCallback(async () => {
    setRouteLoading(true)
    try {
      const r = await loadRoute(casesRef.current)
      setRoute(r)
    } finally {
      setRouteLoading(false)
    }
  }, [])

  const refreshNewReportsCount = useCallback(async () => {
    const rows = await listReports()
    setNewReportsCount(rows.filter((r) => r.status === 'new').length)
  }, [])

  const refresh = useCallback(async (opts?: { showBusy?: boolean }) => {
    if (opts?.showBusy) setNetworkBusy(true)

    const cz = await loadCases()
    setCases(cz.cases)
    setSource(cz.source)
    if (opts?.showBusy) setNetworkBusy(false)

    setTimeout(() => {
      void notifyHighRiskCases(cz.cases, lang)
      void Promise.all([getQueue(), getBookmarks(), getInspected(), isOnline()]).then(([q, bm, insp, on]) => {
        setQueueLen(q.length)
        setBookmarks(bm)
        setInspected(insp)
        setOnline(on)
        if (on) {
          void loadInspectionQueue().then(setInspectQueue)
          void loadDataSource().then(setDataSourceInfo)
          void loadNetworkHotspot().then(setHotspot)
          void refreshNewReportsCount()
        }
      })
    }, 80)
  }, [lang, refreshNewReportsCount])

  useEffect(() => {
    let cancelled = false
    loadInspectorPrefetch().then((pref) => {
      if (cancelled) return
      setBookmarks(pref.bookmarks)
      setInspected(pref.inspected)
      setQueueLen(pref.queueLen)
      if (pref.cachedCases.length) {
        setCases(pref.cachedCases)
        setSource('cached')
      }
    })
    // Expo Go: skip auto network refresh — seed/cached is instant; user pull-to-refreshes.
    if (!isExpoGo) {
      const t = setTimeout(() => {
        if (!cancelled) void refresh()
      }, 320)
      return () => {
        cancelled = true
        clearTimeout(t)
      }
    }
    return () => {
      cancelled = true
    }
  }, [refresh])

  useEffect(() => {
    void getUnreadCount().then(setNotifBadge)
    return subscribeNotifications(() => {
      void getUnreadCount().then(setNotifBadge)
    })
  }, [])

  useEffect(() => {
    if (tab === 'insights') void reloadInsights()
    else if (tab === 'route') void reloadRoute()
    else if (tab === 'reports') void refreshNewReportsCount()
    else if (tab === 'sync') void getQueue().then((q) => setQueueLen(q.length))
    else if (tab === 'map' && spatialZones.length === 0) {
      void loadSpatialHotspots(35).then((r) => {
        if (r) {
          setSpatialZones(r.zones)
          setSpatialSummary(r.summary)
        }
      })
    }
  }, [tab, reloadInsights, reloadRoute, spatialZones.length, refreshNewReportsCount])

  const onInsightsRefresh = async () => {
    setInsightsRefreshing(true)
    invalidateCache('api:stats')
    invalidateCache('api:clusters')
    invalidateCache('api:regions')
    await reloadInsights()
    setInsightsRefreshing(false)
  }

  const onRouteRefresh = async () => {
    setRouteRefreshing(true)
    invalidateCache('api:route')
    await reloadRoute()
    setRouteRefreshing(false)
  }

  useEffect(() => {
    if (tab !== 'map' || source !== 'live' || cases.length >= 100) return
    loadGeo(0).then((geo) => {
      if (!geo?.features?.length) return
      setCases((prev) => {
        const ids = new Set(prev.map((c) => c.id))
        const extra = casesFromGeo(geo).filter((g) => !ids.has(g.id))
        return extra.length ? [...prev, ...extra] : prev
      })
    })
  }, [tab, source])

  const onToggleBookmark = useCallback(async (id: string) => {
    H.tap()
    await toggleBookmark(id)
    setBookmarks(await getBookmarks())
  }, [])

  const onRefresh = async () => {
    setRefreshing(true)
    invalidateCache('api:')
    await refresh({ showBusy: true })
    setRefreshing(false)
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <LinearGradient colors={theme.gradients.inspector} style={StyleSheet.absoluteFill} />
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <View style={[styles.app, { paddingTop: insets.top }]}>
        {showSettings ? (
          <SettingsScreen
            t={t}
            lang={lang}
            setLang={setLang}
            onClose={() => setShowSettings(false)}
            onSaved={() => refresh()}
            online={online}
            onSwitchRole={onSwitchRole}
            session={session}
            onLogout={onLogout}
          />
        ) : (
          <>
            {networkBusy && (
              <View style={{ position: 'absolute', top: 8, alignSelf: 'center', zIndex: 20, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.border }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600' }}>{t('syncing')}</Text>
              </View>
            )}
            {inspecting ? (
              <InspectionForm
                t={t}
                c={inspecting}
                online={online}
                lang={lang}
                onDone={async () => {
                  setInspecting(null)
                  await refresh()
                }}
                onCancel={() => setInspecting(null)}
              />
            ) : selected ? (
              <CaseDetail
                t={t}
                lang={lang}
                c={selected}
                bookmarked={bookmarks.has(selected.id)}
                inspected={inspected.has(selected.id)}
                onToggleBookmark={() => onToggleBookmark(selected.id)}
                onBack={() => setSelected(null)}
                onInspect={async () => {
                  H.tap()
                  await markCaseInvestigating(selected.id)
                  await assignFieldTaskFromCase(selected, lang)
                  setCases((prev) => prev.map((x) => (x.id === selected.id ? { ...x, status: 'investigating' } : x)))
                  setInspecting(selected)
                  setSelected(null)
                }}
              />
            ) : tab === 'cases' ? (
              <CaseList
                t={t}
                lang={lang}
                setLang={setLang}
                session={session}
                cases={cases}
                online={online}
                source={source}
                dataSourceInfo={dataSourceInfo}
                inspectQueue={inspectQueue}
                bookmarks={bookmarks}
                inspected={inspected}
                onToggleBookmark={onToggleBookmark}
                onOpenSettings={() => {
                  H.tap()
                  setShowSettings(true)
                }}
                onSelect={(c) => {
                  H.tap()
                  setSelected(c)
                }}
                refreshing={refreshing}
                onRefresh={onRefresh}
              />
            ) : tab === 'reports' ? (
              <CommunityReportsScreen
                t={t}
                lang={lang}
                session={session}
                cases={cases}
                onOpenCase={(customerId) => {
                  const match = cases.find((c) => c.id === customerId)
                  if (match) {
                    setSelected(match)
                    setTab('cases')
                  } else {
                    H.warn()
                  }
                }}
              />
            ) : tab === 'map' ? (
              <MapScreen
                t={t}
                cases={cases}
                onSelect={setSelected}
                online={online}
                source={source}
                spatialZones={spatialZones}
                spatialSummary={spatialSummary}
              />
            ) : tab === 'insights' ? (
              <InsightsScreen
                t={t}
                lang={lang}
                stats={stats}
                clusters={clusters}
                regions={regions}
                hotspot={hotspot}
                spatialZones={spatialZones}
                spatialSummary={spatialSummary}
                modelIntel={modelIntel}
                feederRisks={feederRisks}
                loading={insightsLoading}
                refreshing={insightsRefreshing}
                onRefresh={onInsightsRefresh}
              />
            ) : tab === 'route' ? (
              <RouteScreen
                t={t}
                route={route}
                loading={routeLoading}
                refreshing={routeRefreshing}
                onRefresh={onRouteRefresh}
                onSelect={setSelected}
                cases={cases}
              />
            ) : (
              <SyncScreen t={t} queueLen={queueLen} onChange={refresh} />
            )}

            {!selected && !inspecting && (
              <TabBar
                t={t}
                tab={tab}
                setTab={(x) => {
                  H.tap()
                  setTab(x)
                }}
                queueLen={queueLen}
                notifBadge={notifBadge}
                newReportsCount={newReportsCount}
              />
            )}
          </>
        )}
      </View>
    </View>
  )
}

// ----------------------------------------------------------------- HOME / CASES
function CaseList({
  t,
  lang,
  setLang,
  session,
  cases,
  online,
  source,
  dataSourceInfo,
  inspectQueue,
  bookmarks,
  inspected,
  onToggleBookmark,
  onOpenSettings,
  onSelect,
  refreshing,
  onRefresh,
}: {
  t: (k: Key) => string
  lang: Lang
  setLang: (l: Lang) => void
  session: Session
  cases: Case[]
  online: boolean
  source: string
  dataSourceInfo: DataSourceInfo | null
  inspectQueue: InspectionQueueItem[]
  bookmarks: Set<string>
  inspected: Set<string>
  onToggleBookmark: (id: string) => void
  onOpenSettings: () => void
  onSelect: (c: Case) => void
  refreshing: boolean
  onRefresh: () => void
}) {
  const [query, setQuery] = useState('')
  const [bandFilter, setBandFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all')
  const [segFilter, setSegFilter] = useState<'all' | 'residential' | 'commercial' | 'industrial'>('all')
  const [savedOnly, setSavedOnly] = useState(false)

  const { high, critical, medium, low, filtered } = useMemo(() => {
    let h = 0
    let cr = 0
    let med = 0
    let lo = 0
    const q = query.toLowerCase()
    const out: Case[] = []
    for (const c of cases) {
      const band = bandFor(c.risk_score)
      if (band === 'high') h++
      if (band === 'critical') cr++
      if (band === 'medium') med++
      if (band === 'low') lo++
      if (savedOnly && !bookmarks.has(c.id)) continue
      if (bandFilter !== 'all' && band !== bandFilter) continue
      if (segFilter !== 'all' && c.segment !== segFilter) continue
      if (q && !c.name.toLowerCase().includes(q) && !c.id.toLowerCase().includes(q) && !c.district.toLowerCase().includes(q)) continue
      out.push(c)
    }
    return { high: h, critical: cr, medium: med, low: lo, filtered: out }
  }, [cases, savedOnly, bookmarks, bandFilter, segFilter, query])

  const listHeader = useMemo(
    () => (
      <View>
          <View style={styles.hero}>
            <InspectorHeroPanel cases={cases} height={260} />
            <LinearGradient colors={['transparent', 'rgba(244,246,244,0.55)', colors.bg]} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <View style={styles.heroTop} pointerEvents="box-none">
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <LinearGradient colors={gradients.pinkv} style={styles.logo}>
                  <Icon name="radio" size={20} color="#ffffff" />
                </LinearGradient>
                <View>
                  <Text style={[styles.brand, { color: '#fff' }]}>{t('app_name')}</Text>
                  <Text style={[styles.brandSub, { color: 'rgba(255,255,255,0.75)' }]}>{t('role_inspector')}</Text>
                </View>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Pill label={online ? t('online') : t('offline')} color={online ? colors.low : colors.muted2} />
                  <TouchableOpacity onPress={onOpenSettings} style={[styles.gearBtn, { backgroundColor: 'rgba(255,255,255,0.15)', borderColor: 'rgba(255,255,255,0.2)' }]}>
                    <Icon name="settings" size={16} color="#fff" />
                  </TouchableOpacity>
                </View>
                <View style={styles.langToggle}>
                  {(['en', 'sq'] as Lang[]).map((l) => (
                    <TouchableOpacity key={l} onPress={() => setLang(l)} style={[styles.langBtn, lang === l && styles.langBtnActive]}>
                      <Text style={{ color: lang === l ? '#ffffff' : colors.muted, fontSize: 11, fontWeight: '800' }}>{l.toUpperCase()}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
            <View style={styles.heroCaption} pointerEvents="none">
              <Text style={[styles.heroTitle, { color: '#fff' }]}>{t('grid_live')}</Text>
              <Text style={[styles.heroSub, { color: 'rgba(255,255,255,0.7)' }]}>{cases.length} {t('nodes')} · {t(source === 'live' ? 'live' : 'cached')}</Text>
            </View>
          </View>

          <View style={{ paddingHorizontal: 16, marginTop: -18 }}>
            <GlassCard glow={colors.accent} glass style={{ marginBottom: 10 }}>
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '600' }}>
                {timeGreeting(lang)}, {session.name.split(' ')[0]}
              </Text>
              <Text style={{ color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 6 }}>
                {inspectorBriefing(lang, session.name, inspectQueue.length, cases.filter((c) => c.risk_score >= 75).length)}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                <Pill
                  label={dataSourceLabel(lang, source as 'live' | 'cached' | 'seed', dataSourceInfo?.mode)}
                  color={source === 'live' ? colors.low : colors.medium}
                />
                {source === 'seed' && (
                  <Text style={{ color: colors.muted2, fontSize: 11, flex: 1 }}>{t('demo_notice')}</Text>
                )}
              </View>
            </GlassCard>

            <View style={{ marginBottom: 12 }}>
              <ImpactPitchPanel lang={lang} accent={colors.pink} />
            </View>

            {inspectQueue.length > 0 && (
              <View style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <Text style={[styles.sectionTitle, { marginTop: 0 }]}>{t('priority_queue')}</Text>
                  <TouchableOpacity
                    onPress={() => {
                      const q = inspectQueue[0]
                      const match = cases.find((c) => c.id === q.customer_id)
                      if (match) onSelect(match)
                    }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                  >
                    <Icon name="navigation" size={14} color={colors.accent} />
                    <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 12 }}>{t('start_next_visit')}</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                  {inspectQueue.slice(0, 6).map((q) => {
                    const match = cases.find((c) => c.id === q.customer_id)
                    const open = () => {
                      if (match) onSelect(match)
                      else
                        onSelect({
                          id: q.customer_id,
                          name: q.customer_name,
                          district: q.district,
                          segment: 'residential',
                          feeder_id: '—',
                          contract_kw: 0,
                          lat: 41.33,
                          lon: 19.82,
                          risk_score: q.risk_score,
                          fraud_probability: q.risk_score / 100,
                          primary_factor: q.primary_factor ?? '',
                          factors: [],
                          timeseries: [],
                          status:
                            q.status === 'investigating' || q.status === 'resolved' || q.status === 'new'
                              ? q.status
                              : 'new',
                        })
                    }
                    return (
                      <TouchableOpacity key={q.customer_id} onPress={open} activeOpacity={0.85}>
                        <GlassCard glow={bandColor[bandFor(q.risk_score)]} pad={12} style={{ width: 168 }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>{q.customer_name}</Text>
                          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>{q.district}</Text>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                            <Pill label={t(bandFor(q.risk_score) as Key)} color={bandColor[bandFor(q.risk_score)]} />
                            <Text style={{ color: bandColor[bandFor(q.risk_score)], fontWeight: '800' }}>{Math.round(q.risk_score)}</Text>
                          </View>
                        </GlassCard>
                      </TouchableOpacity>
                    )
                  })}
                </ScrollView>
              </View>
            )}

            <StatStrip
              items={[
                { label: t('cases'), value: cases.length, color: colors.accent },
                { label: t('low'), value: low, color: colors.low },
                { label: t('medium'), value: medium, color: colors.medium },
                { label: t('high'), value: high, color: colors.high },
                { label: t('critical'), value: critical, color: colors.critical },
              ]}
            />
          </View>

          <View style={{ paddingHorizontal: 16, marginTop: 14 }}>
            <View style={styles.searchBox}>
              <Icon name="search" size={16} color={colors.muted2} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('search')}
                placeholderTextColor={colors.muted2}
                style={styles.searchInput}
              />
              {query.length > 0 && (
                <TouchableOpacity onPress={() => setQuery('')}>
                  <Icon name="x" size={16} color={colors.muted} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, marginTop: 12 }}>
            {(['all', 'critical', 'high', 'medium', 'low'] as const).map((b) => (
              <Chip
                key={b}
                label={t(b === 'all' ? 'all' : (b as Key))}
                active={bandFilter === b}
                onPress={() => setBandFilter(b)}
                grad={b === 'all' ? gradients.blue : bandGradient[b]}
              />
            ))}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, marginTop: 8 }}>
            {(['all', 'residential', 'commercial', 'industrial'] as const).map((s) => (
              <Chip key={s} label={t(s === 'all' ? 'all' : (s as Key))} active={segFilter === s} onPress={() => setSegFilter(s)} grad={gradients.violet} />
            ))}
            <Chip icon="bookmark" label={t('saved')} active={savedOnly} onPress={() => setSavedOnly((v) => !v)} grad={gradients.lime} />
          </ScrollView>

          <SectionHeader title={t('flagged_cases')} action={`${filtered.length} ${t('results')}`} style={{ paddingHorizontal: 16, marginTop: 20, marginBottom: 2 }} />
      </View>
    ),
    [
      t,
      cases,
      online,
      source,
      lang,
      setLang,
      session,
      inspectQueue,
      dataSourceInfo,
      low,
      medium,
      high,
      critical,
      query,
      bandFilter,
      segFilter,
      savedOnly,
      filtered.length,
      onOpenSettings,
      onSelect,
    ],
  )

  const renderCase = useCallback(
    ({ item: c }: { item: Case }) => {
      const band = bandFor(c.risk_score)
      return (
        <View style={{ paddingHorizontal: 16, marginTop: 10 }}>
          <TouchableOpacity onPress={() => onSelect(c)} activeOpacity={0.88} style={styles.caseRow}>
            <LinearGradient colors={bandGradient[band]} style={styles.scoreBubble}>
              <Text style={styles.scoreBubbleText}>{Math.round(c.risk_score)}</Text>
            </LinearGradient>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                <Text style={styles.caseName} numberOfLines={1}>{c.name}</Text>
                {inspected.has(c.id) && <Icon name="check-circle" size={14} color={colors.low} />}
              </View>
              <Text style={styles.caseMeta} numberOfLines={1}>{c.id} · {c.district}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                <Pill label={t(band as Key)} color={bandColor[band]} />
                <Pill label={t(('status_' + c.status) as Key)} color={CASE_STATUS_COLOR[c.status]} />
              </View>
            </View>
            <TouchableOpacity onPress={() => onToggleBookmark(c.id)} hitSlop={10} style={{ paddingLeft: 8 }}>
              <Icon name="bookmark" size={18} color={bookmarks.has(c.id) ? colors.lime : colors.muted2} />
            </TouchableOpacity>
          </TouchableOpacity>
        </View>
      )
    },
    [bookmarks, inspected, onSelect, onToggleBookmark, t],
  )

  return (
    <FlatList
      data={filtered}
      keyExtractor={(c) => c.id}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: 110 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.cyan} />}
      initialNumToRender={12}
      maxToRenderPerBatch={10}
      windowSize={7}
      removeClippedSubviews
      ListHeaderComponent={listHeader}
      ListEmptyComponent={<EmptyState icon="search" title={t('no_results')} />}
      renderItem={renderCase}
    />
  )
}

// ----------------------------------------------------------------- CASE DETAIL
function CaseDetail({
  t,
  lang,
  c,
  bookmarked,
  inspected,
  onToggleBookmark,
  onBack,
  onInspect,
}: {
  t: (k: Key) => string
  lang: Lang
  c: Case
  bookmarked: boolean
  inspected: boolean
  onToggleBookmark: () => void
  onBack: () => void
  onInspect: () => void
}) {
  const band = bandFor(c.risk_score)
  const [g0] = bandGradient[band]
  const { width } = useWindowDimensions()
  const [detail, setDetail] = useState(c)
  const [analysis, setAnalysis] = useState<CaseAnalysis | null>(null)
  const [analysisLoading, setAnalysisLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(true)
  const offlineBrief = useMemo(() => offlineCaseBriefing(lang, c), [lang, c])
  const chartSeries = useMemo(() => {
    if (detail.timeseries.length) return detail.timeseries
    return fallbackTimeseries(c.risk_score, detail.contract_kw || c.contract_kw || 30)
  }, [detail.timeseries, detail.contract_kw, c.risk_score, c.contract_kw])

  useEffect(() => {
    setDetail(c)
  }, [c])

  useEffect(() => {
    let cancelled = false
    setDetailLoading(true)
    loadCaseDetail(c.id).then((patch) => {
      if (cancelled) return
      setDetail((prev) => ({ ...prev, ...patch }))
      setDetailLoading(false)
    })
    setAnalysis(null)
    setAnalysisLoading(true)
    loadCaseAnalysis(c.id).then((a) => {
      if (!cancelled) {
        setAnalysis(a)
        setAnalysisLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [c.id])

  const navigate = () => {
    H.tap()
    const url = `https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lon}#map=17/${c.lat}/${c.lon}`
    Linking.openURL(url).catch(() => {})
  }
  const share = async () => {
    H.tap()
    try {
      await Share.share({
        message: buildCaseBrief(c, analysis, lang),
      })
    } catch {
      /* ignore */
    }
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 50, gap: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
        <TouchableOpacity onPress={onBack} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Icon name="chevron-left" size={17} color={colors.accent} />
          <Text style={{ color: colors.accent, fontWeight: '700' }}>{t('back')}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onToggleBookmark} hitSlop={10}>
          <Icon name="bookmark" size={22} color={bookmarked ? colors.lime : colors.muted2} />
        </TouchableOpacity>
      </View>

      <FadeSlide delay={40}>
        <GlassCard glow={g0} glass>
          <LinearGradient colors={[g0 + '18', colors.surface]} style={styles.caseHero}>
            <RiskRing score={c.risk_score} size={128} />
          </LinearGradient>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.caseName}>{c.name}</Text>
              <Text style={styles.caseMeta}>{c.id}</Text>
              <Text style={styles.caseMeta}>
                {c.district} · {c.segment}
              </Text>
              <View style={{ marginTop: 8, flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <Pill label={t(band as Key)} color={bandColor[band]} />
                <Pill label={t(('status_' + c.status) as Key)} color={CASE_STATUS_COLOR[c.status]} />
                {inspected && <Pill label={t('inspected')} color={colors.low} />}
              </View>
            </View>
          </View>
        </GlassCard>
      </FadeSlide>

      {/* quick actions */}
      <FadeSlide delay={90}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <ActionButton icon="navigation" label={t('navigate')} onPress={navigate} grad={gradients.success} />
          <ActionButton icon="share-2" label={t('share')} onPress={share} grad={gradients.violet} />
        </View>
      </FadeSlide>

      <FadeSlide delay={110}>
        <GlassCard glow={colors.cyan} glass pad={0} style={{ overflow: 'hidden' }}>
          <LinearGradient colors={[colors.accent + '14', colors.surface]} style={styles.aiBriefHead}>
            <LinearGradient colors={gradients.blue} style={styles.aiBriefIcon}>
              <Icon name="cpu" size={18} color="#fff" />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{t('ai_briefing')}</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                {lang === 'sq' ? 'Analizë operative për terren' : 'Field-ready operational analysis'}
              </Text>
            </View>
            {analysisLoading ? <ActivityIndicator color={colors.accent} size="small" /> : null}
          </LinearGradient>
          <View style={{ padding: 16 }}>
          {analysisLoading ? (
            <Text style={{ color: colors.muted, fontSize: 13 }}>{t('syncing')}</Text>
          ) : (
            <>
              {(analysis?.explanations?.length ? analysis.explanations : offlineBrief.explanations).slice(0, 4).map((line, i) => (
                <Text key={i} style={{ color: colors.text, fontSize: 13.5, lineHeight: 20, marginBottom: 8 }}>
                  • {line}
                </Text>
              ))}
              <View style={{ marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>{t('peers_say')}</Text>
                <Text style={{ color: colors.text, fontSize: 13 }}>
                  {analysis?.peer_comparison?.message || offlineBrief.peer}
                </Text>
                {analysis?.peer_percentile ? (
                  <View style={{ marginTop: 8, padding: 10, backgroundColor: colors.surfaceSoft, borderRadius: radius.md }}>
                    <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '800' }}>
                      Peer percentile: {analysis.peer_percentile.percentile}%
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>{analysis.peer_percentile.message}</Text>
                  </View>
                ) : null}
              </View>
              <View style={{ marginTop: 8 }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>{t('area_says')}</Text>
                <Text style={{ color: colors.text, fontSize: 13 }}>
                  {analysis?.district_context?.message || offlineBrief.area}
                </Text>
              </View>
              {analysis?.analysis?.events?.length ? (
                <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 6 }}>{t('events_detected')}</Text>
                  {analysis.analysis.events.slice(0, 3).map((ev, i) => (
                    <Text key={i} style={{ color: colors.text, fontSize: 12.5, lineHeight: 18, marginBottom: 4 }}>
                      • {ev.message}
                    </Text>
                  ))}
                </View>
              ) : null}
            </>
          )}
          <View style={{ marginTop: 12, padding: 12, backgroundColor: colors.accentSoft, borderRadius: radius.md }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>{t('recommended')}</Text>
            <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '700', marginTop: 4 }}>{actionHint(lang, c.risk_score)}</Text>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 8, lineHeight: 16 }}>
              {lang === 'sq'
                ? 'Analiza bazohet në konsumin historik, fqinjët dhe kontekstin e zonës.'
                : 'Analysis uses historical consumption, peers, and area context.'}
            </Text>
          </View>
          </View>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={120}>
        <GlassCard glow={colors.accent}>
          <Text style={styles.cardTitle}>{t('consumption')}</Text>
          {detailLoading ? (
            <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} />
          ) : (
            <>
              <Suspense fallback={<ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} />}>
                <ConsumptionChart data={chartSeries} height={220} />
              </Suspense>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
                <Detail label={t('daily_kwh')} value={`${chartSeries.length ? Math.round(chartSeries[chartSeries.length - 1]) : '—'} kWh`} />
                <Detail label={t('live_kw')} value={`${estimateLiveKw(chartSeries, detail.contract_kw || c.contract_kw)} kW`} last />
              </View>
            </>
          )}
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={200}>
        <GlassCard glow={colors.high}>
          <Text style={styles.cardTitle}>{t('why_flagged')}</Text>
          {detailLoading ? (
            <ActivityIndicator color={colors.high} style={{ marginVertical: 16 }} />
          ) : detail.factors.length ? (
            detail.factors.map((f, i) => (
              <View key={f.feature} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: colors.text, fontSize: 13 }}>{f.label}</Text>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                    {(f.contribution * 100).toFixed(0)}%
                  </Text>
                </View>
                <AnimatedBar value={f.contribution} delay={300 + i * 120} color={bandColor[band]} />
              </View>
            ))
          ) : (
            <Text style={{ color: colors.muted, fontSize: 13 }}>{c.primary_factor || '—'}</Text>
          )}
          <Detail label={t('fraud_prob')} value={`${(c.fraud_probability * 100).toFixed(0)}%`} />
          <Detail label={t('contract_kw')} value={`${detail.contract_kw} kW`} />
          <Detail label={t('feeder')} value={detail.feeder_id} last />
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={250}>
        <GlassCard glow={colors.violet}>
          <Text style={styles.cardTitle}>{t('location')}</Text>
          <CaseLocationMap c={c} width={width - 64} height={180} />
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 8 }}>
            {c.lat.toFixed(4)}, {c.lon.toFixed(4)}
          </Text>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={300}>
        <GlowButton label={t('start_inspection')} onPress={onInspect} colorsArr={gradients.blue} />
      </FadeSlide>
    </ScrollView>
  )
}

function ActionButton({
  icon,
  label,
  onPress,
  grad,
}: {
  icon: IconName
  label: string
  onPress: () => void
  grad: readonly [string, string]
}) {
  return (
    <TouchableOpacity style={{ flex: 1 }} onPress={onPress} activeOpacity={0.85}>
      <GlassCard glow={grad[0]} style={{ flex: 1 }}>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Icon name={icon} size={20} color={grad[0]} />
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{label}</Text>
        </View>
      </GlassCard>
    </TouchableOpacity>
  )
}

// ----------------------------------------------------------------- INSPECTION
function InspectionForm({
  t,
  c,
  online,
  lang,
  onDone,
  onCancel,
}: {
  t: (k: Key) => string
  c: Case
  online: boolean
  lang: Lang
  onDone: () => void
  onCancel: () => void
}) {
  const [outcome, setOutcome] = useState<'confirmed' | 'cleared' | null>(null)
  const [notes, setNotes] = useState('')
  const [capturedPhotos, setCapturedPhotos] = useState<CapturedPhoto[]>([])
  const [gps, setGps] = useState<GpsStamp | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const fade = useRef(new Animated.Value(0)).current
  const sq = lang === 'sq'

  const shareBrief = async () => {
    H.tap()
    try {
      await Share.share({
        message: buildCaseBrief(c, null, lang, {
          gps: formatGpsLine(gps),
          photoCount: capturedPhotos.length,
          outcome: outcome ?? undefined,
          notes,
        }),
      })
    } catch {
      /* ignore */
    }
  }

  const save = async () => {
    if (!outcome) return
    setBusy(true)
    const gpsLine = formatGpsLine(gps)
    const fullNotes = [notes.trim(), gpsLine].filter(Boolean).join('\n\n')
    const item: QueuedInspection = {
      customer_id: c.id,
      customer_name: c.name,
      outcome,
      notes: fullNotes,
      photos: capturedPhotos.length,
      photo_uris: capturedPhotos.map((p) => p.uri),
      gps_lat: gps?.lat,
      gps_lon: gps?.lon,
      gps_accuracy: gps?.accuracy,
      created_at: new Date().toISOString(),
    }
    const syncedNow = await enqueue(item)
    await markInspected(c.id)
    await markCaseResolved(c.id)
    H.success()
    setMsg(syncedNow ? t('saved_synced') : t('saved_offline'))
    Animated.timing(fade, { toValue: 1, duration: 300, useNativeDriver: true }).start()
    setBusy(false)
    setTimeout(onDone, 1500)
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 50, gap: 14 }}>
      <TouchableOpacity onPress={onCancel} style={{ marginTop: 4 }}>
        <Text style={{ color: colors.cyan, fontWeight: '700' }}>‹ {t('back')}</Text>
      </TouchableOpacity>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Text style={[styles.sectionTitle, { flex: 1, paddingRight: 12 }]}>
          {t('inspection')} · {c.name}
        </Text>
        <TouchableOpacity onPress={() => void shareBrief()} style={{ padding: 8 }}>
          <Icon name="share-2" size={20} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <FadeSlide delay={40}>
        <GlassCard glow={colors.violet}>
          <Text style={styles.cardTitle}>{t('outcome')}</Text>
          <View style={{ gap: 10 }}>
            {(['confirmed', 'cleared'] as const).map((o) => {
              const active = outcome === o
              const col = o === 'confirmed' ? colors.critical : colors.low
              return (
                <TouchableOpacity
                  key={o}
                  onPress={() => setOutcome(o)}
                  style={[styles.option, active && { borderColor: col, backgroundColor: col + '22' }]}
                >
                  <View style={[styles.radio, { borderColor: active ? col : colors.muted2 }]}>
                    {active && <View style={[styles.radioDot, { backgroundColor: col }]} />}
                  </View>
                  <Text style={{ color: active ? col : colors.text, fontWeight: '700' }}>{t(o)}</Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={80}>
        <GlassCard glow={colors.accent} glass pad={0} style={{ overflow: 'hidden' }}>
          <EvidenceCapture
            photos={capturedPhotos}
            onPhotosChange={setCapturedPhotos}
            gps={gps}
            onGpsChange={setGps}
            labels={{
              title: sq ? 'Dëshmi në terren' : 'Field evidence',
              subtitle: sq ? 'Foto, video + GPS për audit trail' : 'Photo, video + GPS audit trail',
              camera: sq ? 'Kamera' : 'Camera',
              gallery: sq ? 'Galeri' : 'Gallery',
              video: sq ? 'Video' : 'Video',
              gps: 'GPS',
              gpsReady: sq ? 'Koordinatat u regjistruan' : 'Coordinates stamped',
              gpsMissing: sq ? 'Shtyp GPS për të regjistruar lokacionin' : 'Tap GPS to stamp field location',
              noPhotos: sq ? 'Asnjë media ende — kap dëshmi meteri' : 'No media yet — capture meter evidence',
            }}
          />
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={120}>
        <GlassCard glow={colors.accent}>
          <Text style={styles.cardTitle}>{t('notes')}</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder={sq ? 'Vëzhgime në terren…' : 'Field observations…'}
            placeholderTextColor={colors.muted2}
            style={styles.input}
          />
        </GlassCard>
      </FadeSlide>

      <GlowButton
        label={t('save')}
        onPress={save}
        disabled={!outcome || busy}
        colorsArr={gradients.success}
      />

      {msg ? (
        <Animated.View style={{ opacity: fade }}>
          <GlassCard glow={colors.low}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name={online ? 'check-circle' : 'download-cloud'} size={16} color={colors.low} />
              <Text style={{ color: colors.low, fontWeight: '700', flex: 1 }}>{msg}</Text>
            </View>
          </GlassCard>
        </Animated.View>
      ) : null}
    </ScrollView>
  )
}

// ----------------------------------------------------------------- ROUTE
type RouteStop = {
  id: string
  name: string
  lat?: number
  lon?: number
  risk_score: number
  order: number
}

function caseFromStop(stop: RouteStop): Case {
  return {
    id: stop.id,
    name: stop.name,
    district: '—',
    segment: 'residential',
    feeder_id: '—',
    contract_kw: 0,
    lat: stop.lat ?? 41.33,
    lon: stop.lon ?? 19.82,
    risk_score: stop.risk_score,
    fraud_probability: stop.risk_score / 100,
    primary_factor: '',
    factors: [],
    timeseries: [],
    status: 'new',
  }
}

function RouteScreen({
  t,
  route,
  loading,
  refreshing,
  onRefresh,
  cases,
  onSelect,
}: {
  t: (k: Key) => string
  route: { total_km: number; stops: RouteStop[] }
  loading: boolean
  refreshing: boolean
  onRefresh: () => void
  cases: Case[]
  onSelect: (c: Case) => void
}) {
  const open = (stop: RouteStop) => {
    H.tap()
    const found = cases.find((c) => c.id === stop.id)
    onSelect(found ?? caseFromStop(stop))
  }

  const effectiveRoute = useMemo(() => {
    if (route.stops.length >= 2) return route
    const built = buildRouteFromCases(cases)
    return built.stops.length ? built : route
  }, [route, cases])

  return (
    <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.cyan} />}
    >
      <ScreenHeader title={t('optimized_route')} subtitle={`${effectiveRoute.total_km} km · ${effectiveRoute.stops.length} stops`} />

      {loading && effectiveRoute.stops.length === 0 ? (
        <View style={{ paddingVertical: 40, alignItems: 'center' }}>
          <ActivityIndicator color={colors.accent} />
          <Text style={{ color: colors.muted, marginTop: 10 }}>{t('syncing')}</Text>
        </View>
      ) : null}

      {effectiveRoute.stops.length >= 1 ? (
        <FadeSlide delay={30}>
          {effectiveRoute.stops.length >= 2 ? (
            <GlassCard glow={colors.accent} glass pad={0} style={{ overflow: 'hidden', marginBottom: 12 }}>
              <Suspense fallback={<MapFallback height={320} />}>
                <RouteMap
                  stops={effectiveRoute.stops}
                  height={340}
                  onSelectStop={(id) => {
                    const stop = effectiveRoute.stops.find((s) => s.id === id)
                    if (stop) open(stop)
                  }}
                />
              </Suspense>
            </GlassCard>
          ) : null}
          <GlassCard glow={colors.accent} glass pad={0} style={{ overflow: 'hidden' }}>
            <RouteTimelinePanel stops={effectiveRoute.stops} totalKm={effectiveRoute.total_km} onPressStop={open} />
          </GlassCard>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>{t('route_tap_hint')}</Text>
        </FadeSlide>
      ) : !loading ? (
        <EmptyState icon="navigation" title={t('route_empty') as string} hint={t('route_tap_hint') as string} />
      ) : null}
    </ScrollView>
  )
}

// ----------------------------------------------------------------- SYNC
function SyncScreen({
  t,
  queueLen,
  onChange,
}: {
  t: (k: Key) => string
  queueLen: number
  onChange: () => void
}) {
  const [last, setLast] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(0)
  const pulse = useRef(new Animated.Value(1)).current

  useEffect(() => {
    getLastSync().then(setLast)
    void getQueueStats().then((s) => setFailed(s.failed))
    if (queueLen > 0) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.08, duration: 800, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
        ]),
      )
      loop.start()
      return () => loop.stop()
    }
  }, [queueLen, pulse])

  const sync = async () => {
    setBusy(true)
    const before = queueLen
    const result = await flushQueueDetailed()
    await onChange()
    setLast(await getLastSync())
    setFailed(result.failed)
    setBusy(false)
    if (before > 0 && result.remaining === 0) H.success()
    else if (before > 0 && result.remaining > 0) H.warn()
    else H.tap()
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }}>
      <ScreenHeader title={t('sync')} subtitle={queueLen ? t('pending_sync') : t('nothing_pending')} />
      <FadeSlide delay={40}>
        <GlassCard glow={queueLen ? colors.high : colors.low} glass pad={0} style={{ overflow: 'hidden' }}>
          <LinearGradient
            colors={queueLen ? [colors.high + '22', colors.surface] : [colors.low + '18', colors.surface]}
            style={{ alignItems: 'center', paddingVertical: 36, paddingHorizontal: 20 }}
          >
            <Animated.View style={{ transform: [{ scale: pulse }] }}>
              <LinearGradient
                colors={queueLen ? gradients.danger : gradients.success}
                style={{ width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center', ...shadow.md }}
              >
                <Icon name="refresh-cw" size={32} color="#fff" />
              </LinearGradient>
            </Animated.View>
            <Text style={{ fontSize: 52, fontWeight: '800', color: queueLen ? colors.high : colors.low, marginTop: 16 }}>
              {queueLen}
            </Text>
            <Text style={{ color: colors.muted, marginTop: 6, textAlign: 'center', fontSize: 13 }}>
              {queueLen ? `${t('sync_pending_count')}: ${queueLen - failed}` : t('nothing_pending')}
            </Text>
            {failed > 0 ? (
              <Text style={{ color: colors.critical, marginTop: 8, fontWeight: '700', fontSize: 12 }}>
                {t('sync_failed_count')}: {failed}
              </Text>
            ) : null}
          </LinearGradient>
        </GlassCard>
      </FadeSlide>
      <FadeSlide delay={80}>
        <GlassCard glow={colors.accent} glass>
          <Text style={{ color: colors.text, fontSize: 13, lineHeight: 20 }}>{t('sync_help')}</Text>
        </GlassCard>
      </FadeSlide>
      <FadeSlide delay={120}>
        <GlassCard glow={colors.accent}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.muted }}>{t('last_sync')}</Text>
            <Text style={{ color: colors.text }}>{formatLastSync(last, t('never'))}</Text>
          </View>
        </GlassCard>
      </FadeSlide>
      <GlowButton label={busy ? t('syncing') : t('sync_now')} onPress={sync} disabled={busy} colorsArr={gradients.blue} />
    </ScrollView>
  )
}

// ----------------------------------------------------------------- MAP
function MapScreen({
  t,
  cases,
  onSelect,
  online,
  source,
  spatialZones,
  spatialSummary,
}: {
  t: (k: Key) => string
  cases: Case[]
  onSelect: (c: Case) => void
  online: boolean
  source: 'live' | 'cached' | 'seed'
  spatialZones?: SpatialZone[]
  spatialSummary?: string
}) {
  const { width } = useWindowDimensions()
  const { theme } = useThemeSafe()
  const { colors } = theme
  const mapH = Math.min(width * 1.05, 480)
  const [mapQuery, setMapQuery] = useState('')
  const [mapBand, setMapBand] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all')
  const [preview, setPreview] = useState<string | null>(null)
  const high = cases.filter((c) => c.risk_score >= 55).length
  const filteredCount = cases.filter((c) => {
    if (mapBand !== 'all' && bandFor(c.risk_score) !== mapBand) return false
    const q = mapQuery.trim().toLowerCase()
    if (!q) return true
    return c.name.toLowerCase().includes(q) || c.district.toLowerCase().includes(q)
  }).length

  return (
    <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }}>
      <ScreenHeader
        title={t('risk_map')}
        subtitle={source === 'live' ? (online ? 'OpenStreetMap · Live API' : t('offline')) : t('cached')}
      />

      <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Icon name="search" size={16} color={colors.muted2} />
        <TextInput
          value={mapQuery}
          onChangeText={setMapQuery}
          placeholder={t('search')}
          placeholderTextColor={colors.muted2}
          style={[styles.searchInput, { color: colors.text }]}
        />
        {mapQuery.length > 0 && (
          <TouchableOpacity onPress={() => setMapQuery('')}>
            <Icon name="x" size={16} color={colors.muted} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {(['all', 'critical', 'high', 'medium', 'low'] as const).map((b) => (
          <Chip key={b} label={t(b === 'all' ? 'all' : (b as Key))} active={mapBand === b} onPress={() => setMapBand(b)} grad={b === 'all' ? gradients.blue : bandGradient[b]} />
        ))}
      </ScrollView>

      <FadeSlide delay={40}>
        <View style={{ ...theme.shadow.lg }}>
          {cases.length === 0 ? (
            <View style={{ height: mapH, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
              <EmptyState icon="map-pin" title={t('no_cases') as string} hint={t('tap_hotspot') as string} />
            </View>
          ) : (
            <Suspense fallback={<MapFallback height={mapH} />}>
              <LiveMap
                cases={cases}
                height={mapH}
                onSelect={(c) => { setPreview(c.id); onSelect(c) }}
                searchQuery={mapQuery}
                bandFilter={mapBand}
                highlightId={preview}
                viewCaseLabel={t('view_case')}
                spatialZones={spatialZones ?? []}
              />
            </Suspense>
          )}
        </View>
      </FadeSlide>

      <FadeSlide delay={120}>
        <GlassCard glass>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>{filteredCount} {t('results')}</Text>
            <Text style={{ color: colors.critical, fontSize: 12, fontWeight: '800' }}>{high} {t('high_risk').toLowerCase()}</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            {(['critical', 'high', 'medium', 'low'] as const).map((b) => (
              <View key={b} style={{ alignItems: 'center', gap: 6 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: bandColor[b] }} />
                <Text style={{ color: colors.muted, fontSize: 11 }}>{t(b)}</Text>
              </View>
            ))}
          </View>
        </GlassCard>
      </FadeSlide>

      {(spatialZones?.length ?? 0) > 0 ? (
        <FadeSlide delay={90}>
          <GlassCard glow={colors.high} glass pad={0} style={{ overflow: 'hidden' }}>
            <SpatialZonesPanel
              zones={spatialZones ?? []}
              summary={spatialSummary}
              onSelectZone={(z) => {
                const c = cases.find((x) => z.customer_ids.includes(x.id))
                if (c) onSelect(c)
              }}
            />
          </GlassCard>
        </FadeSlide>
      ) : null}
    </ScrollView>
  )
}

// ----------------------------------------------------------------- INSIGHTS
function InsightsScreen({
  t,
  lang,
  stats,
  clusters,
  regions,
  hotspot,
  spatialZones,
  spatialSummary,
  modelIntel,
  feederRisks,
  loading,
  refreshing,
  onRefresh,
}: {
  t: (k: Key) => string
  lang: Lang
  stats: StatsInfo | null
  clusters: ClusterInfo[]
  regions: RegionInfo[]
  hotspot: NetworkHotspot | null
  spatialZones: SpatialZone[]
  spatialSummary: string
  modelIntel: ModelIntelligence | null
  feederRisks: FeederNtlRisk[]
  loading: boolean
  refreshing: boolean
  onRefresh: () => void
}) {
  const [notifMsg, setNotifMsg] = useState('')
  const sendTest = async () => {
    const ok = await notifyAlert(t('alert_title'), t('alert_body'))
    setNotifMsg(ok ? '✓' : t('notif_off'))
    setTimeout(() => setNotifMsg(''), 2500)
  }

  if (!stats && loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 }}>
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={{ color: colors.muted, marginTop: 12 }}>{t('syncing')}</Text>
      </View>
    )
  }

  if (!stats) return null

  const loss = (stats.estimated_annual_loss_all / 1_000_000).toFixed(1)
  const maxRegion = Math.max(...regions.map((r) => r.avg_risk), 1)
  const topCluster = clusters[0]
  const businessInsight = {
    riskLevel: stats.avg_risk >= 55 ? t('high') : stats.avg_risk >= 35 ? t('medium') : t('low'),
    riskScore: stats.avg_risk,
    anomaly: topCluster?.label ?? t('hotspot_title'),
    recommendedAction: actionHint(lang, stats.avg_risk),
    openAlerts: stats.open_alerts,
    highRiskCount: stats.high_risk_count,
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.cyan} />}
    >
      <ScreenHeader title={t('insights')} subtitle={t('business_insights')} />

      <FadeSlide delay={20}>
        <GlassCard glow={colors.cyan} glass pad={0} style={{ overflow: 'hidden' }}>
          <Suspense fallback={<ActivityIndicator color={colors.accent} style={{ marginVertical: 24 }} />}>
            <BusinessInsightsPanel
              insight={businessInsight}
              labels={{
                title: t('business_insights'),
                risk: t('insight_risk'),
                anomaly: t('insight_anomaly'),
                action: t('insight_action'),
                alerts: t('open_alerts'),
                highRisk: t('high_risk'),
              }}
            />
          </Suspense>
        </GlassCard>
      </FadeSlide>

      {modelIntel ? (
        <FadeSlide delay={35}>
          <GlassCard glow={colors.accent} glass pad={0} style={{ overflow: 'hidden' }}>
            <AIIntelligenceCard data={modelIntel} />
          </GlassCard>
        </FadeSlide>
      ) : null}

      <FadeSlide delay={40}>
        <StatStrip
          items={[
            { label: t('monitored'), value: stats.total_customers, color: colors.accent },
            { label: t('open_alerts'), value: stats.open_alerts, color: colors.high },
            { label: t('high_risk'), value: stats.high_risk_count, color: colors.critical },
          ]}
        />
      </FadeSlide>

      <FadeSlide delay={60}>
        {hotspot ? (
          <GlassCard glow={colors.high} glass>
            <Text style={styles.cardTitle}>{t('hotspot_title')}</Text>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 10 }}>{t('hotspot_sub')}</Text>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{hotspot.transformer_id}</Text>
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
              {hotspot.district} · {hotspot.suspicious_count} {lang === 'sq' ? 'klientë të dyshimtë' : 'suspicious customers'} · avg {Math.round(hotspot.avg_risk)}
            </Text>
            {hotspot.insight ? (
              <Text style={{ color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 10 }}>{hotspot.insight}</Text>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
              {hotspot.nodes.slice(0, 5).map((n) => (
                <Pill key={n.id} label={`${n.label ?? n.name} ${n.risk}`} color={bandColor[bandFor(n.risk)]} />
              ))}
            </View>
          </GlassCard>
        ) : null}
      </FadeSlide>

      {spatialZones.length > 0 ? (
        <FadeSlide delay={90}>
          <GlassCard glow={colors.orange} glass pad={0} style={{ overflow: 'hidden' }}>
            <SpatialZonesPanel zones={spatialZones} summary={spatialSummary} />
          </GlassCard>
        </FadeSlide>
      ) : null}

      {feederRisks.length > 0 ? (
        <FadeSlide delay={100}>
          <GlassCard glow={colors.violet}>
            <Text style={styles.cardTitle}>{lang === 'sq' ? 'Rreziku NTL sipas feeder-it' : 'Feeder NTL risk'}</Text>
            {feederRisks.slice(0, 4).map((f) => (
              <View key={f.feeder_id} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{f.feeder_id}</Text>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>{f.suspicious_count} suspicious · gap {f.capacity_gap_pct}%</Text>
                </View>
                <Text style={{ color: colors.high, fontWeight: '800', fontSize: 16 }}>{f.ntl_risk_score}</Text>
              </View>
            ))}
          </GlassCard>
        </FadeSlide>
      ) : null}

      <FadeSlide delay={120}>
        <GlassCard glow={colors.pink} glass>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{t('est_loss')}</Text>
          <Text style={{ color: colors.pink, fontSize: 32, fontWeight: '700', marginTop: 4 }}>
            {loss}M {stats.currency}
          </Text>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={240}>
        <GlassCard glow={colors.violet} glass>
          <Text style={styles.cardTitle}>{t('clusters_title')}</Text>
          {clusters.map((c) => (
            <View key={c.cluster} style={styles.detailRow}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>{c.label}</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>
                  {c.size} · {(c.theft_rate * 100).toFixed(0)}% {t('theft_rate')}
                </Text>
              </View>
              <Text style={{ color: bandColor[bandFor(c.avg_risk)], fontWeight: '700' }}>
                {Math.round(c.avg_risk)}
              </Text>
            </View>
          ))}
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={300}>
        <GlassCard glow={colors.high} glass>
          <Text style={styles.cardTitle}>{t('regions_title')}</Text>
          {regions.slice(0, 7).map((r) => (
            <View key={r.district} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.text, fontSize: 13 }}>{r.district}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{Math.round(r.avg_risk)}</Text>
              </View>
              <View style={{ height: 8, backgroundColor: colors.bg3, borderRadius: 999, marginTop: 5, overflow: 'hidden' }}>
                <AnimatedBar value={r.avg_risk / maxRegion} color={bandColor[bandFor(r.avg_risk)]} />
              </View>
            </View>
          ))}
        </GlassCard>
      </FadeSlide>

      <GlowButton icon="bell" label={t('test_alert')} onPress={sendTest} colorsArr={gradients.pinkv} />
      {notifMsg ? (
        <Text style={{ color: colors.muted, textAlign: 'center', fontSize: 12 }}>{notifMsg}</Text>
      ) : null}
    </ScrollView>
  )
}

// ----------------------------------------------------------------- SETTINGS
function SettingsScreen({
  t,
  lang,
  setLang,
  onClose,
  onSaved,
  online,
  onSwitchRole,
  session,
  onLogout,
}: {
  t: (k: Key) => string
  lang: Lang
  setLang: (l: Lang) => void
  onClose: () => void
  onSaved: () => void
  online: boolean
  onSwitchRole: () => void
  session: Session
  onLogout: () => void
}) {
  const { theme, mode, isDark, setMode, toggle } = useThemeSafe()
  const { colors, gradients } = theme
  const [url, setUrl] = useState(getApiBase())
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState<null | boolean>(online ? true : null)
  const [notif, setNotif] = useState(false)
  const [msg, setMsg] = useState('')

  const testSave = async () => {
    H.tap()
    setTesting(true)
    await setApiBase(url)
    const ok = await isOnline()
    setResult(ok)
    setTesting(false)
    onSaved()
  }

  const toggleNotif = async (v: boolean) => {
    setNotif(v)
    if (v) {
      const ok = await notifyAlert(t('alert_title'), t('alert_body'))
      if (!ok) {
        setNotif(false)
        setMsg(t('notif_off'))
        setTimeout(() => setMsg(''), 2500)
      }
    }
  }

  const clearCache = async () => {
    H.warn()
    await AsyncStorage.multiRemove(['vg_cases', 'vg_sync_queue', 'vg_bookmarks', 'vg_inspected'])
    await clearCaseStatusData()
    setMsg(t('cache_cleared'))
    setTimeout(() => setMsg(''), 2500)
    onSaved()
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 100, gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Text style={styles.sectionTitle}>{t('settings')}</Text>
        <TouchableOpacity onPress={onClose} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 13 }}>{t('close')}</Text>
          <Icon name="x" size={16} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <GlassCard glow={colors.cyan}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <LinearGradient colors={gradients.success} style={{ width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="user" size={24} color="#ffffff" />
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>{session.name}</Text>
            <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>{session.email}</Text>
          </View>
        </View>
        <Text style={{ color: colors.muted2, fontSize: 11.5, marginBottom: 12 }}>
          {t('logged_in_as')} {session.role === 'citizen' ? t('role_citizen') : t('role_inspector')}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <GlowButton icon="repeat" label={t('switch_role')} onPress={() => { H.tap(); onSwitchRole() }} colorsArr={gradients.violet} style={{ flex: 1 }} />
          <GlowButton icon="log-out" label={t('logout')} onPress={() => { H.warn(); onLogout() }} colorsArr={gradients.danger} style={{ flex: 1 }} />
        </View>
      </GlassCard>

      <GlassCard glow={colors.accent}>
        <Text style={styles.cardTitle}>{t('backend_url')}</Text>
        <TextInput
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="http://192.168.0.10:8000"
          placeholderTextColor={colors.muted2}
          style={[styles.input, { minHeight: 48 }]}
        />
        <View style={{ marginTop: 10 }}>
          <GlowButton label={testing ? '…' : t('test_save')} onPress={testSave} disabled={testing} colorsArr={gradients.blue} />
        </View>
        {result !== null && (
          <Text style={{ color: result ? colors.low : colors.high, fontSize: 12.5, marginTop: 10, fontWeight: '600' }}>
            ● {result ? t('connected') : t('not_connected')}
          </Text>
        )}
      </GlassCard>

      <GlassCard glow={colors.violet} glass>
        <Text style={styles.cardTitle}>{lang === 'sq' ? 'Pamja' : 'Appearance'}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name={isDark ? 'moon' : 'sun'} size={18} color={colors.accent} />
            <Text style={{ color: colors.text, fontWeight: '600' }}>{lang === 'sq' ? 'Modaliteti i errët' : 'Dark mode'}</Text>
          </View>
          <Switch value={isDark} onValueChange={toggle} trackColor={{ true: colors.accent, false: colors.bg3 }} thumbColor="#fff" />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['light', 'dark', 'system'] as const).map((m) => (
            <Chip key={m} label={m === 'light' ? (lang === 'sq' ? 'E ndritshme' : 'Light') : m === 'dark' ? (lang === 'sq' ? 'E errët' : 'Dark') : lang === 'sq' ? 'Sistemi' : 'System'} active={mode === m} onPress={() => setMode(m)} grad={gradients.violet} />
          ))}
        </View>
      </GlassCard>

      <GlassCard glow={colors.violet} glass>
        <Text style={styles.cardTitle}>{t('language')}</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {(['en', 'sq'] as Lang[]).map((l) => (
            <Chip
              key={l}
              label={l === 'en' ? '🇬🇧 English' : '🇦🇱 Shqip'}
              active={lang === l}
              onPress={() => {
                H.tap()
                setLang(l)
              }}
              grad={gradients.violet}
            />
          ))}
        </View>
      </GlassCard>

      <GlassCard glow={colors.cyan}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: colors.bg3, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="bell" size={18} color={colors.accent} />
            </View>
            <View>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13.5 }}>{t('notifications')}</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>{notif ? 'Enabled' : 'Disabled'}</Text>
            </View>
          </View>
          <Switch
            value={notif}
            onValueChange={toggleNotif}
            trackColor={{ true: colors.accent, false: colors.bg3 }}
            thumbColor="#fff"
          />
        </View>
      </GlassCard>

      <GlassCard glow={gradients.danger[0]}>
        <Text style={styles.cardTitle}>{t('reset_cache')}</Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 10, lineHeight: 17 }}>Clear all cached data and bookmarks. This will not affect your account.</Text>
        <GlowButton icon="trash-2" label={t('reset_cache')} onPress={clearCache} colorsArr={gradients.danger} />
      </GlassCard>

      {msg ? <Text style={{ color: colors.muted, textAlign: 'center', fontSize: 12.5, marginTop: 8, fontWeight: '600' }}>✓ {msg}</Text> : null}

      <GlassCard glow={colors.muted2}>
        <Text style={styles.cardTitle}>{t('about')}</Text>
        <Text style={{ color: colors.muted, fontSize: 12.5, lineHeight: 18 }}>{t('about_text')}</Text>
      </GlassCard>
    </ScrollView>
  )
}

// ----------------------------------------------------------------- TAB BAR
function TabBar({
  t,
  tab,
  setTab,
  queueLen,
  notifBadge,
  newReportsCount,
}: {
  t: (k: Key) => string
  tab: Tab
  setTab: (x: Tab) => void
  queueLen: number
  notifBadge: number
  newReportsCount: number
}) {
  const items: { key: Tab; icon: IconName; label: string }[] = [
    { key: 'cases', icon: 'grid', label: t('cases') },
    { key: 'reports', icon: 'flag', label: t('insp_reports_tab') },
    { key: 'map', icon: 'map-pin', label: t('map') },
    { key: 'insights', icon: 'pie-chart', label: t('insights') },
    { key: 'route', icon: 'navigation', label: t('route') },
    { key: 'sync', icon: 'refresh-cw', label: t('sync') },
  ]
  return (
    <FloatingTabBar
      items={items}
      active={tab}
      onSelect={setTab}
      badge={{ sync: queueLen, insights: notifBadge, reports: newReportsCount }}
      accent={colors.pink}
    />
  )
}

function Detail({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.detailRow, last && { borderBottomWidth: 0 }]}>
      <Text style={{ color: colors.muted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>{value}</Text>
    </View>
  )
}
const styles = StyleSheet.create({
  app: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  roleIcon: { width: 60, height: 60, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  roleArrow: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', ...shadow.sm },
  featRow: { flexDirection: 'row', gap: 8, marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  featDot: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  authInput: {
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: colors.text,
    fontSize: 14,
    marginBottom: 12,
  },
  hero: { height: 260, position: 'relative' },
  heroTop: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.sm,
  },
  brand: { color: colors.text, fontSize: 17, fontWeight: '700', letterSpacing: 0.3 },
  brandSub: { color: colors.muted, fontSize: 10.5, maxWidth: 150 },
  heroCaption: { position: 'absolute', bottom: 20, left: 18 },
  heroTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  heroSub: { color: colors.muted, fontSize: 12, marginTop: 3, letterSpacing: 1 },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 3,
    gap: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  langBtn: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 7 },
  langBtnActive: { backgroundColor: colors.pink },
  gearBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.sm,
  },
  kpiRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: -10 },
  sectionTitle: { color: colors.text, fontSize: 19, fontWeight: '700', marginTop: 18, letterSpacing: 0.2 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 4,
    ...shadow.sm,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 14, paddingVertical: 12 },
  scoreBubble: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreBubbleText: { color: '#ffffff', fontWeight: '700', fontSize: 19 },
  caseName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  caseMeta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  caseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.sm,
  },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '700', marginBottom: 12, letterSpacing: 0.2 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    padding: 14,
    color: colors.text,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    padding: 14,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 11, height: 11, borderRadius: 6 },
  orderDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caseHero: {
    alignItems: 'center',
    paddingVertical: 20,
    borderRadius: radius.lg,
    marginBottom: 12,
  },
  aiBriefHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  aiBriefIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
