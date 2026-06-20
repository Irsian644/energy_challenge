/**
 * VoltGuard — Distribution Operator Command Center (V3).
 *
 * A native, offline-first grid-operations experience. Every metric is computed
 * from the operator dataset/metrics engine in operatorData.ts (no hardcoded
 * KPIs). Scoped entirely to the Operator role — imports no other role's code
 * and is imported by none.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import { isOnline } from './api'
import {
  ASSETS,
  computeCrew,
  computeDemand,
  computeGridHealth,
  computeReliability,
  computeSnapshot,
  districtRollup,
  energyLossByDistrict,
  eventTimeline,
  executiveSummary,
  feederInsight,
  feederIntel,
  FEEDERS,
  FIELD_TEAMS,
  OPS_ALERTS,
  operationsBrief,
  OUTAGES,
  outageDurationMin,
  plainReliability,
  predictRestoration,
  predictions,
  priorityActions,
  rankTeamsForOutage,
  recommendedAction,
  TOTAL_CUSTOMERS,
  type Feeder,
  type FieldTeam,
  type OpsAlert,
  type Outage,
  type PriorityAction,
} from './operatorData'
import {
  DemandChart,
  GridHealthGauge,
  healthColor,
  LoadSparkline,
  MeterBar,
  MetricTile,
  OutageTimeline,
  PremiumEmpty,
  PressableCard,
  StatusDot,
  TrendChip,
} from './OperatorComponents'
import { mapHead, mapScriptTail } from './mapHtml'
import MapWebView from './MapWebView'
import ImpactPitchPanel from './ImpactPitchPanel'
import * as H from './haptics'
import { timeGreeting } from './humanize'
import { useThemeSafe } from './ThemeContext'
import { makeT, type Key, type Lang } from './i18n'
import type { Session } from './store'
import { bandColor, colors, gradients, radius, shadow } from './theme'
import {
  CountUp,
  FadeSlide,
  FloatingTabBar,
  GlassCard,
  Icon,
  type IconName,
  Pill,
  ScreenHeader,
  SectionHeader,
} from './ui'

type Tab = 'home' | 'grid' | 'outages' | 'teams' | 'ops'

const PRIORITY_COLOR: Record<string, string> = {
  critical: colors.critical,
  high: colors.high,
  medium: colors.medium,
  low: colors.low,
}
const STATUS_COLOR: Record<string, string> = {
  investigating: colors.high,
  restoring: colors.medium,
  resolved: colors.low,
  available: colors.low,
  on_task: colors.accent,
  traveling: colors.medium,
  offline: colors.muted2,
  normal: colors.low,
  warning: colors.high,
  critical: colors.critical,
  info: colors.accent,
}

function fmtDur(min: number, t: (k: Key) => string): string {
  if (min < 60) return `${Math.round(min)}m`
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return m ? `${h}h ${m}m` : `${h}h`
}

export default function OperatorMain({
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
  const t = useMemo(() => makeT(lang), [lang])
  const [tab, setTab] = useState<Tab>('home')
  const [online, setOnline] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [alerts, setAlerts] = useState<OpsAlert[]>(OPS_ALERTS)
  const [selFeeder, setSelFeeder] = useState<Feeder | null>(null)
  const [selOutage, setSelOutage] = useState<Outage | null>(null)
  const [selTeam, setSelTeam] = useState<FieldTeam | null>(null)
  const [dispatched, setDispatched] = useState<Record<string, string>>({})

  useEffect(() => {
    void isOnline().then(setOnline)
  }, [])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    setOnline(await isOnline())
    setRefreshing(false)
  }, [])

  // ---- the single source of truth: everything computed from the dataset ----
  const rel = useMemo(() => computeReliability(), [])
  const health = useMemo(() => computeGridHealth(FEEDERS, OUTAGES, alerts, rel), [alerts, rel])
  const snapshot = useMemo(() => computeSnapshot(OUTAGES, alerts, FIELD_TEAMS, FEEDERS), [alerts])
  const demand = useMemo(() => computeDemand(), [])
  const crew = useMemo(() => computeCrew(), [])

  const unreadAlerts = alerts.filter((a) => !a.read).length
  const markAllRead = () => setAlerts((prev) => prev.map((a) => ({ ...a, read: true })))

  // ---- detail overlays (in-place, no new navigator) ----
  if (selFeeder) {
    return (
      <RoleScaffold theme={theme}>
        <FeederDetail t={t} lang={lang} feeder={selFeeder} insets={insets} onBack={() => setSelFeeder(null)} />
      </RoleScaffold>
    )
  }
  if (selOutage) {
    return (
      <RoleScaffold theme={theme}>
        <OutageDetail
          t={t}
          lang={lang}
          outage={selOutage}
          insets={insets}
          dispatchedTeam={dispatched[selOutage.id]}
          onDispatch={(teamId) => { H.success(); setDispatched((d) => ({ ...d, [selOutage.id]: teamId })) }}
          onBack={() => setSelOutage(null)}
        />
      </RoleScaffold>
    )
  }
  if (selTeam) {
    return (
      <RoleScaffold theme={theme}>
        <TeamDetail t={t} team={selTeam} insets={insets} onBack={() => setSelTeam(null)} />
      </RoleScaffold>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <LinearGradient colors={theme.gradients.operator} style={StyleSheet.absoluteFill} />
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <View style={[styles.app, { paddingTop: insets.top }]}>
        {tab === 'home' ? (
          <HomeTab
            t={t} lang={lang} setLang={setLang} session={session} online={online}
            health={health} snapshot={snapshot} demand={demand} rel={rel} crew={crew} alerts={alerts}
            onSwitchRole={onSwitchRole} onLogout={onLogout} refreshing={refreshing} onRefresh={onRefresh}
            goTab={setTab}
          />
        ) : tab === 'grid' ? (
          <GridTab t={t} lang={lang} health={health} refreshing={refreshing} onRefresh={onRefresh} onOpenFeeder={setSelFeeder} onOpenOutage={setSelOutage} />
        ) : tab === 'outages' ? (
          <OutagesTab t={t} lang={lang} refreshing={refreshing} onRefresh={onRefresh} onOpen={setSelOutage} />
        ) : tab === 'teams' ? (
          <TeamsTab t={t} lang={lang} crew={crew} refreshing={refreshing} onRefresh={onRefresh} onOpen={setSelTeam} />
        ) : (
          <OpsTab t={t} lang={lang} rel={rel} health={health} demand={demand} alerts={alerts} onMarkRead={markAllRead} refreshing={refreshing} onRefresh={onRefresh} />
        )}
        <TabBar t={t} tab={tab} setTab={setTab} badge={unreadAlerts} />
      </View>
    </View>
  )
}

function RoleScaffold({ theme, children }: { theme: ReturnType<typeof useThemeSafe>['theme']; children: React.ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <LinearGradient colors={theme.gradients.operator} style={StyleSheet.absoluteFill} />
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      {children}
    </View>
  )
}

// ============================================================ HOME (Command)
function HomeTab({
  t, lang, setLang, session, online, health, snapshot, demand, rel, crew, alerts,
  onSwitchRole, onLogout, refreshing, onRefresh, goTab,
}: {
  t: (k: Key) => string; lang: Lang; setLang: (l: Lang) => void; session: Session; online: boolean
  health: ReturnType<typeof computeGridHealth>; snapshot: ReturnType<typeof computeSnapshot>
  demand: ReturnType<typeof computeDemand>; rel: ReturnType<typeof computeReliability>
  crew: ReturnType<typeof computeCrew>; alerts: OpsAlert[]
  onSwitchRole: () => void; onLogout: () => void; refreshing: boolean; onRefresh: () => void; goTab: (x: Tab) => void
}) {
  const insets = useSafeAreaInsets()
  const brief = useMemo(() => operationsBrief(lang, health, snapshot, demand, rel), [lang, health, snapshot, demand, rel])
  const actions = useMemo(() => priorityActions(), [])
  const timeline = useMemo(() => eventTimeline(), [])
  const restorationRate = useMemo(() => {
    const resolved = OUTAGES.filter((o) => o.status === 'resolved')
    const onTarget = resolved.filter((o) => outageDurationMin(o) <= 180).length
    return resolved.length ? Math.round((onTarget / resolved.length) * 100) : 100
  }, [])
  const region = lang === 'sq' ? 'Rrjeti Qendror' : 'Central Network'

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 120 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      {/* Executive header */}
      <View style={styles.execHeader}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.brandRow}>
            <LinearGradient colors={gradients.blue} style={styles.logo}><Icon name="layers" size={18} color="#fff" /></LinearGradient>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.brandName}>VoltGuard</Text>
              <Text style={styles.brandRole} numberOfLines={1}>{t('op_command_center')} · {region}</Text>
            </View>
          </View>
          <Text style={styles.greeting}>{timeGreeting(lang)}, {session.name.split(' ')[0]}</Text>
        </View>
        <View style={styles.headerActions}>
          <View style={styles.langToggle}>
            {(['en', 'sq'] as Lang[]).map((l) => (
              <TouchableOpacity key={l} onPress={() => setLang(l)} style={[styles.langBtn, lang === l && styles.langBtnActive]}>
                <Text style={{ color: lang === l ? '#fff' : colors.muted, fontSize: 11, fontWeight: '800' }}>{l.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity onPress={onSwitchRole} style={styles.iconBtn}><Icon name="repeat" size={15} color={colors.text} /></TouchableOpacity>
          <TouchableOpacity onPress={() => { H.warn(); onLogout() }} style={styles.iconBtn}><Icon name="log-out" size={15} color={colors.text} /></TouchableOpacity>
        </View>
      </View>

      <View style={styles.statusRow}>
        <View style={styles.statusItem}>
          <StatusDot color={online ? colors.low : colors.muted2} live={online} />
          <Text style={styles.statusText}>{online ? t('online') : t('offline')}</Text>
        </View>
        <View style={styles.statusItem}>
          <Icon name="refresh-cw" size={11} color={colors.muted2} />
          <Text style={styles.statusText}>{t('op_last_sync')}: {t('op_just_now')}</Text>
        </View>
      </View>

      {/* Grid Health hero */}
      <FadeSlide delay={30} style={{ paddingHorizontal: 16, marginTop: 6 }}>
        <GlassCard glow={healthColor(health.score)} glass>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ alignItems: 'center', justifyContent: 'center' }}>
              <View pointerEvents="none" style={[styles.gaugeHalo, { backgroundColor: healthColor(health.score) + '14' }]} />
              <GridHealthGauge score={health.score} band={t(health.band === 'strong' ? 'op_strong' : health.band === 'warning' ? 'op_warning' : 'op_critical_state')} label={t('op_grid_health')} />
            </View>
            <View style={{ flex: 1, paddingLeft: 8, gap: 10 }}>
              <View>
                <Text style={styles.miniLabel}>{t('op_stability')}</Text>
                <TrendChip value={health.stabilityTrend} invertGood={false} />
              </View>
              <View>
                <Text style={styles.miniLabel}>{t('op_reliability_trend')}</Text>
                <TrendChip value={health.reliabilityTrend} />
              </View>
              <View>
                <Text style={styles.miniLabel}>{t('op_availability')}</Text>
                <Text style={styles.miniValue}>{Math.round(rel.availability)}%</Text>
              </View>
            </View>
          </View>
          {/* health components breakdown */}
          <View style={styles.compRow}>
            {health.components.map((c) => (
              <View key={c.label} style={{ flex: 1, alignItems: 'center' }}>
                <Text style={styles.compVal}>{c.value}</Text>
                <View style={{ width: '70%', marginTop: 4 }}><MeterBar value={c.value} color={healthColor(c.value)} height={4} /></View>
              </View>
            ))}
          </View>
        </GlassCard>
      </FadeSlide>

      {/* AI operations brief */}
      <FadeSlide delay={60} style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <GlassCard glow={colors.accent} glass>
          <View style={styles.briefHead}>
            <View style={[styles.briefIcon, { backgroundColor: colors.accent + '16' }]}><Icon name="cpu" size={15} color={colors.accent} /></View>
            <Text style={styles.cardTitle}>{t('op_ai_brief')}</Text>
          </View>
          <Text style={styles.briefText}>{brief}</Text>
        </GlassCard>
      </FadeSlide>

      {/* Priority actions — decisions, not alerts */}
      <FadeSlide delay={75} style={{ paddingHorizontal: 16, marginTop: 14 }}>
        <SectionHeader title={t('op_priority_actions')} />
        {actions.length === 0 ? (
          <GlassCard glass glow={colors.low}>
            <PremiumEmpty icon="check-circle" title={t('op_no_actions')} hint={t('op_no_actions_hint')} tint={colors.low} />
          </GlassCard>
        ) : (
          actions.map((a, i) => (
            <FadeSlide key={a.id} delay={10 + i * 40}>
              <ActionCard t={t} lang={lang} action={a} onPress={() => { H.tap(); goTab(a.target.tab) }} />
            </FadeSlide>
          ))
        )}
      </FadeSlide>

      {/* Operations snapshot — interactive tiles */}
      <FadeSlide delay={90} style={{ paddingHorizontal: 16, marginTop: 14 }}>
        <SectionHeader title={t('op_snapshot')} />
        <View style={styles.tileGrid}>
          <MetricTile delay={0} icon="zap-off" label={t('op_active_outages')} value={snapshot.activeOutages} color={colors.critical} onPress={() => { H.tap(); goTab('outages') }} />
          <MetricTile delay={40} icon="users" label={t('op_customers_affected')} value={snapshot.customersAffected.toLocaleString()} color={colors.high} onPress={() => { H.tap(); goTab('outages') }} />
          <MetricTile delay={80} icon="truck" label={t('op_available_crews')} value={snapshot.availableCrews} color={colors.low} onPress={() => { H.tap(); goTab('teams') }} />
        </View>
        <View style={[styles.tileGrid, { marginTop: 10 }]}>
          <MetricTile delay={120} icon="activity" label={t('op_high_risk_feeders')} value={snapshot.highRiskFeeders} color={colors.high} onPress={() => { H.tap(); goTab('grid') }} />
          <MetricTile delay={160} icon="trending-down" label={t('op_energy_loss')} value={`${(snapshot.energyLossKwhDay / 1000).toFixed(1)}k`} color={colors.medium} onPress={() => { H.tap(); goTab('ops') }} />
          <MetricTile delay={200} icon="check-circle" label={t('op_restoration_rate')} value={`${restorationRate}%`} color={colors.low} onPress={() => { H.tap(); goTab('ops') }} />
        </View>
      </FadeSlide>

      {/* Demand intelligence */}
      <FadeSlide delay={130} style={{ paddingHorizontal: 16, marginTop: 14 }}>
        <GlassCard glow={colors.accent} glass>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
            <View>
              <Text style={styles.cardTitle}>{t('op_demand')}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
                <CountUp value={demand.current} decimals={1} style={styles.demandNum} />
                <Text style={{ color: colors.muted, fontSize: 14, marginBottom: 4, fontWeight: '700' }}>MW</Text>
              </View>
              <Text style={styles.miniLabel}>{t('op_current_demand')}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              <TrendChip value={demand.dailyTrendPct} label={t('op_daily_trend')} />
              <TrendChip value={demand.weeklyTrendPct} label={t('op_weekly_trend')} />
            </View>
          </View>
          <DemandChart data={demand.hourly} peakHour={demand.peakHour} startHour={new Date().getHours()} />
          <View style={styles.peakRow}>
            <Icon name="trending-up" size={13} color={colors.accent} />
            <Text style={styles.peakText}>
              {t('op_peak_window')}: <Text style={{ fontWeight: '800', color: colors.text }}>{String(demand.peakHour).padStart(2, '0')}:00 · {demand.peakValue} MW</Text>
            </Text>
          </View>
        </GlassCard>
      </FadeSlide>

      {/* Critical event timeline — makes the platform feel alive */}
      {timeline.length > 0 && (
        <FadeSlide delay={160} style={{ paddingHorizontal: 16, marginTop: 14 }}>
          <GlassCard glass>
            <View style={styles.briefHead}>
              <View style={[styles.briefIcon, { backgroundColor: colors.accent + '16' }]}><Icon name="clock" size={15} color={colors.accent} /></View>
              <Text style={styles.cardTitle}>{t('op_event_timeline')}</Text>
            </View>
            <View style={{ marginTop: 4 }}>
              {timeline.map((e, i) => (
                <View key={i} style={styles.eventRow}>
                  <Text style={styles.eventTime}>{e.time}</Text>
                  <View style={styles.eventTrack}>
                    <View style={[styles.eventDot, { backgroundColor: e.color }]} />
                    {i < timeline.length - 1 && <View style={styles.eventLine} />}
                  </View>
                  <Text style={styles.eventText}>{lang === 'sq' ? e.sq : e.en}</Text>
                </View>
              ))}
            </View>
          </GlassCard>
        </FadeSlide>
      )}

      <FadeSlide delay={190} style={{ paddingHorizontal: 16, marginTop: 14 }}>
        <ImpactPitchPanel lang={lang} compact accent={colors.accent} />
      </FadeSlide>
    </ScrollView>
  )
}

// ============================================================ GRID (Network)
function GridTab({
  t, lang, health, refreshing, onRefresh, onOpenFeeder, onOpenOutage,
}: {
  t: (k: Key) => string; lang: Lang; health: ReturnType<typeof computeGridHealth>
  refreshing: boolean; onRefresh: () => void; onOpenFeeder: (f: Feeder) => void; onOpenOutage: (o: Outage) => void
}) {
  const { theme } = useThemeSafe()
  const [showMap, setShowMap] = useState(false)
  const intel = useMemo(() => FEEDERS.map(feederIntel).sort((a, b) => b.riskScore - a.riskScore), [])

  const mapNodeHtml = useMemo(() => buildNetworkMap(theme.isDark), [theme.isDark])

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 12 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      <ScreenHeader
        title={t('op_feeder_intel')}
        subtitle={`${FEEDERS.length} ${t('op_feeders')} · ${t('op_grid_health')} ${health.score}`}
        right={
          <TouchableOpacity onPress={() => { H.tap(); setShowMap((v) => !v) }} style={styles.mapToggle}>
            <Icon name={showMap ? 'list' : 'map'} size={15} color={colors.accent} />
            <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 12 }}>{showMap ? t('op_feeders') : t('op_view_map')}</Text>
          </TouchableOpacity>
        }
      />

      {showMap ? (
        <FadeSlide delay={20}>
          <GlassCard pad={0} glow={colors.accent} style={{ overflow: 'hidden' }}>
            <MapWebView html={mapNodeHtml} height={420} borderRadius={radius.xl} />
          </GlassCard>
        </FadeSlide>
      ) : (
        intel.map((fi, i) => (
          <FadeSlide key={fi.feeder.id} delay={30 + i * 35}>
            <PressableCard onPress={() => onOpenFeeder(fi.feeder)} haptic={H.tap}>
              <GlassCard glow={STATUS_COLOR[fi.feeder.status]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.feederName}>{fi.feeder.name}</Text>
                    <Text style={styles.feederMeta}>{fi.feeder.id} · {fi.feeder.substation} · {fi.feeder.customers.toLocaleString()} {t('op_connected_customers').toLowerCase()}</Text>
                  </View>
                  <Pill label={fi.feeder.status} color={STATUS_COLOR[fi.feeder.status]} />
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.feederStatRow}>
                      <Text style={styles.feederStatLabel}>{t('op_load')}</Text>
                      <Text style={[styles.feederStatVal, { color: STATUS_COLOR[fi.feeder.status] }]}>{fi.feeder.loadPct}%</Text>
                    </View>
                    <MeterBar value={fi.feeder.loadPct} color={STATUS_COLOR[fi.feeder.status]} />
                    <View style={[styles.feederStatRow, { marginTop: 10 }]}>
                      <Text style={styles.feederStatLabel}>{t('op_peak')} {fi.feeder.peakPct}% · {t('op_power_quality')} {fi.feeder.powerQuality}%</Text>
                    </View>
                  </View>
                  <View style={{ alignItems: 'center', gap: 4 }}>
                    <LoadSparkline data={fi.feeder.loadHistory} color={STATUS_COLOR[fi.feeder.status]} />
                    <TrendChip value={fi.trendPct} invertGood />
                  </View>
                </View>

                {(() => {
                  const rec = recommendedAction(fi.feeder)
                  if (rec) {
                    const c = lang === 'sq' ? rec.sq : rec.en
                    return (
                      <View style={[styles.recBox, { borderColor: riskColor(fi.riskScore) + '33', backgroundColor: riskColor(fi.riskScore) + '0C' }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Icon name="zap" size={12} color={riskColor(fi.riskScore)} />
                          <Text style={[styles.recLabel, { color: riskColor(fi.riskScore) }]}>{t('op_recommended')}</Text>
                        </View>
                        <Text style={styles.recAction}>{c.action}</Text>
                        <View style={styles.recMetaRow}>
                          <Text style={styles.recImpact}>{c.impact}</Text>
                          <View style={styles.recConf}><Text style={{ color: colors.accent, fontWeight: '800', fontSize: 11 }}>{rec.confidence}%</Text></View>
                        </View>
                      </View>
                    )
                  }
                  return (
                    <View style={styles.insightRow}>
                      <Icon name="zap" size={12} color={riskColor(fi.riskScore)} />
                      <Text style={styles.insightText} numberOfLines={1}>{feederOneLiner(fi, lang)}</Text>
                    </View>
                  )
                })()}

                <View style={styles.feederFooter}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.feederStatLabel}>{t('op_risk')}</Text>
                    <View style={[styles.riskBadge, { backgroundColor: riskColor(fi.riskScore) + '18' }]}>
                      <Text style={{ color: riskColor(fi.riskScore), fontWeight: '800', fontSize: 12 }}>{fi.riskScore}</Text>
                    </View>
                  </View>
                  <Text style={styles.feederLink}>{t('op_view_detail')} ›</Text>
                </View>
              </GlassCard>
            </PressableCard>
          </FadeSlide>
        ))
      )}
    </ScrollView>
  )
}

function FeederDetail({ t, lang, feeder, insets, onBack }: { t: (k: Key) => string; lang: Lang; feeder: Feeder; insets: { top: number }; onBack: () => void }) {
  const fi = useMemo(() => feederIntel(feeder), [feeder])
  const insight = useMemo(() => feederInsight(lang, fi), [lang, fi])
  const incidents = useMemo(() => OUTAGES.filter((o) => o.feederId === feeder.id), [feeder.id])
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 40, gap: 12 }}>
      <BackBar t={t} title={feeder.name} subtitle={`${feeder.id} · ${feeder.substation}`} onBack={onBack} status={feeder.status} />

      <GlassCard glow={STATUS_COLOR[feeder.status]} glass>
        <View style={{ flexDirection: 'row' }}>
          <DetailKpi label={t('op_utilization')} value={`${fi.utilization}%`} color={STATUS_COLOR[feeder.status]} />
          <DetailKpi label={t('op_peak')} value={`${feeder.peakPct}%`} />
          <DetailKpi label={t('op_power_quality')} value={`${feeder.powerQuality}%`} />
          <DetailKpi label={t('op_risk')} value={`${fi.riskScore}`} color={riskColor(fi.riskScore)} last />
        </View>
      </GlassCard>

      <GlassCard glass>
        <Text style={styles.cardTitle}>{t('op_load_history')}</Text>
        <View style={{ height: 90, marginTop: 4 }}>
          <LoadSparkline data={feeder.loadHistory} color={STATUS_COLOR[feeder.status]} height={90} width={300} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
          <TrendChip value={fi.trendPct} label={t('op_weekly_trend')} invertGood />
          <Text style={styles.feederStatLabel}>{t('op_headroom')}: {fi.headroomKva.toLocaleString()} kVA</Text>
        </View>
      </GlassCard>

      <GlassCard glow={colors.accent} glass>
        <View style={styles.briefHead}>
          <View style={[styles.briefIcon, { backgroundColor: colors.accent + '16' }]}><Icon name="cpu" size={15} color={colors.accent} /></View>
          <Text style={styles.cardTitle}>{t('op_feeder_insight')}</Text>
        </View>
        <Text style={styles.briefText}>{insight}</Text>
      </GlassCard>

      <GlassCard glass>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <DetailKpi label={t('op_connected_customers')} value={feeder.customers.toLocaleString()} />
          <DetailKpi label={t('op_energy_loss')} value={`${fi.estLossKwhDay.toLocaleString()}`} />
          <DetailKpi label={t('op_headroom')} value={`${fi.headroomKva.toLocaleString()}`} last />
        </View>
      </GlassCard>

      <SectionHeader title={t('op_recent_incidents')} />
      {incidents.length === 0 ? (
        <GlassCard><Text style={{ color: colors.muted }}>{t('op_no_incidents')}</Text></GlassCard>
      ) : (
        incidents.map((o) => (
          <GlassCard key={o.id} glow={STATUS_COLOR[o.status]} style={{ marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13, flex: 1 }}>{o.cause}</Text>
              <Pill label={t(`status_${o.status}` as Key)} color={STATUS_COLOR[o.status]} />
            </View>
            <Text style={styles.feederMeta}>{o.id} · {o.customers} {t('op_customers_affected').toLowerCase()} · {fmtDur(outageDurationMin(o), t)}</Text>
          </GlassCard>
        ))
      )}
    </ScrollView>
  )
}

// ============================================================ OUTAGES
function OutagesTab({ t, lang, refreshing, onRefresh, onOpen }: { t: (k: Key) => string; lang: Lang; refreshing: boolean; onRefresh: () => void; onOpen: (o: Outage) => void }) {
  const active = useMemo(() => OUTAGES.filter((o) => o.status !== 'resolved'), [])
  const resolved = useMemo(() => OUTAGES.filter((o) => o.status === 'resolved'), [])
  const groups = useMemo(() => {
    const order: Outage['priority'][] = ['critical', 'high', 'medium', 'low']
    return order
      .map((p) => ({ priority: p, items: active.filter((o) => o.priority === p) }))
      .filter((g) => g.items.length > 0)
  }, [active])

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 12 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      <ScreenHeader title={t('op_outage_center')} subtitle={`${active.length} ${t('status_active').toLowerCase()} · ${active.reduce((s, o) => s + o.customers, 0).toLocaleString()} ${t('op_customers_affected').toLowerCase()}`} />

      {active.length === 0 && (
        <GlassCard glass glow={colors.low}>
          <PremiumEmpty
            icon="check-circle"
            title={lang === 'sq' ? 'Asnjë ndërprerje aktive' : 'No active outages'}
            hint={lang === 'sq' ? 'Rrjeti po operon normalisht — të gjitha objektivat e rikthimit janë arritur.' : 'Network operating normally — all restoration targets achieved.'}
            tint={colors.low}
          />
        </GlassCard>
      )}

      {groups.map((g) => (
        <View key={g.priority} style={{ gap: 10 }}>
          <View style={styles.groupHead}>
            <View style={[styles.groupDot, { backgroundColor: PRIORITY_COLOR[g.priority] }]} />
            <Text style={[styles.groupTitle, { color: PRIORITY_COLOR[g.priority] }]}>{t(g.priority as Key)}</Text>
            <Text style={styles.groupCount}>{g.items.length}</Text>
          </View>
          {g.items.map((o, i) => (
            <FadeSlide key={o.id} delay={20 + i * 30}>
              <OutageCard t={t} outage={o} onPress={() => { H.tap(); onOpen(o) }} />
            </FadeSlide>
          ))}
        </View>
      ))}

      {resolved.length > 0 && (
        <>
          <SectionHeader title={t('status_resolved')} style={{ marginTop: 6 }} />
          {resolved.map((o) => (
            <OutageCard key={o.id} t={t} outage={o} onPress={() => { H.tap(); onOpen(o) }} muted />
          ))}
        </>
      )}
    </ScrollView>
  )
}

function OutageCard({ t, outage: o, onPress, muted }: { t: (k: Key) => string; outage: Outage; onPress: () => void; muted?: boolean }) {
  const dur = outageDurationMin(o)
  const live = o.status !== 'resolved'
  return (
    <PressableCard onPress={onPress} haptic={H.tap}>
      <GlassCard glow={STATUS_COLOR[o.status]} style={muted ? { opacity: 0.78 } : undefined}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              {live ? <StatusDot color={STATUS_COLOR[o.status]} size={7} live /> : null}
              <Text style={styles.feederName}>{o.area}</Text>
            </View>
            <Text style={styles.feederMeta}>{o.cause}</Text>
          </View>
          <Pill label={t(`status_${o.status}` as Key)} color={STATUS_COLOR[o.status]} />
        </View>
        <View style={styles.outageStats}>
          <OutageStat icon="users" value={o.customers.toLocaleString()} label={t('op_customers_affected')} />
          <OutageStat icon="clock" value={fmtDur(dur, t)} label={t('op_duration')} />
          <OutageStat icon="navigation" value={o.eta} label={t('op_restoration')} />
        </View>
        {o.status !== 'resolved' && (
          <View style={{ marginTop: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={styles.feederStatLabel}>{t('op_progress')}</Text>
              <Text style={[styles.feederStatLabel, { color: colors.text, fontWeight: '800' }]}>{o.progress}%</Text>
            </View>
            <MeterBar value={o.progress} color={STATUS_COLOR[o.status]} />
          </View>
        )}
      </GlassCard>
    </PressableCard>
  )
}

function OutageDetail({
  t, lang, outage: o, insets, onBack, onDispatch, dispatchedTeam,
}: {
  t: (k: Key) => string; lang: Lang; outage: Outage; insets: { top: number }
  onBack: () => void; onDispatch: (teamId: string) => void; dispatchedTeam?: string
}) {
  const pred = useMemo(() => predictRestoration(o), [o])
  const ranked = useMemo(() => rankTeamsForOutage(o), [o])
  const best = ranked[0]
  const assignedId = dispatchedTeam ?? o.assignedTeam ?? undefined
  const assigned = FIELD_TEAMS.find((tm) => tm.id === assignedId)

  const stages = useMemo(() => {
    const labels = [
      t('op_stage_detection'), t('op_stage_dispatch'), t('op_stage_investigation'),
      t('op_stage_repair'), t('op_stage_verification'), t('op_stage_restoration'), t('op_stage_complete'),
    ]
    const reached = Math.round((o.progress / 100) * (labels.length - 1))
    return labels.map((label, i) => ({ label, done: o.status === 'resolved' ? true : i < reached, active: o.status !== 'resolved' && i === reached }))
  }, [o, t])

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 40, gap: 12 }}>
      <BackBar t={t} title={o.area} subtitle={`${o.id} · ${o.cause}`} onBack={onBack} status={o.status} />

      <GlassCard glow={STATUS_COLOR[o.status]} glass>
        <View style={{ flexDirection: 'row' }}>
          <DetailKpi label={t('op_customers_affected')} value={o.customers.toLocaleString()} color={colors.high} />
          <DetailKpi label={t('op_duration')} value={fmtDur(outageDurationMin(o), t)} />
          <DetailKpi label={t('op_progress')} value={`${o.progress}%`} color={STATUS_COLOR[o.status]} last />
        </View>
      </GlassCard>

      {/* Restoration intelligence */}
      {o.status !== 'resolved' && (
        <GlassCard glow={colors.accent} glass>
          <Text style={styles.cardTitle}>{t('op_restoration_intel')}</Text>
          <View style={{ flexDirection: 'row', marginTop: 4 }}>
            <DetailKpi label={t('op_predicted_restore')} value={fmtDur(pred.etaMin, t)} color={colors.accent} />
            <DetailKpi label={t('op_confidence')} value={`${pred.confidence}%`} />
            <DetailKpi label={t('op_crews_needed')} value={`${pred.crews}`} last />
          </View>
          <View style={{ marginTop: 10 }}>
            <MeterBar value={pred.confidence} color={colors.accent} height={5} />
          </View>
        </GlassCard>
      )}

      {/* Timeline */}
      <GlassCard glass>
        <Text style={styles.cardTitle}>{t('op_timeline')}</Text>
        <View style={{ marginTop: 6 }}><OutageTimeline stages={stages} /></View>
      </GlassCard>

      {/* Smart dispatch */}
      {o.status !== 'resolved' && (
        <GlassCard glow={colors.violet} glass>
          <Text style={styles.cardTitle}>{t('op_smart_dispatch')}</Text>
          {assigned ? (
            <View style={styles.assignedRow}>
              <StatusDot color={STATUS_COLOR[assigned.status]} />
              <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>{assigned.name}</Text>
              <Pill label={t('op_dispatched')} color={colors.low} />
            </View>
          ) : null}
          <Text style={[styles.miniLabel, { marginTop: assigned ? 12 : 0 }]}>{t('op_best_team')}</Text>
          {ranked.slice(0, 3).map((r, i) => (
            <View key={r.team.id} style={[styles.dispatchRow, i === 0 && styles.dispatchBest]}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>{r.team.name}</Text>
                  {i === 0 && <View style={styles.bestTag}><Text style={{ color: '#fff', fontSize: 9, fontWeight: '800' }}>BEST</Text></View>}
                </View>
                <Text style={styles.feederMeta}>{r.distanceKm} km · {r.reasons.join(' · ')}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <View style={[styles.matchBadge, { backgroundColor: colors.accent + '16' }]}>
                  <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 12 }}>{r.score}</Text>
                </View>
                {!assigned && (
                  <Pressable onPress={() => onDispatch(r.team.id)} style={styles.dispatchBtn}>
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11 }}>{t('op_dispatch')}</Text>
                  </Pressable>
                )}
              </View>
            </View>
          ))}
        </GlassCard>
      )}
    </ScrollView>
  )
}

// ============================================================ TEAMS (Workforce)
function TeamsTab({ t, lang, crew, refreshing, onRefresh, onOpen }: { t: (k: Key) => string; lang: Lang; crew: ReturnType<typeof computeCrew>; refreshing: boolean; onRefresh: () => void; onOpen: (tm: FieldTeam) => void }) {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 12 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      <ScreenHeader title={t('op_workforce')} subtitle={`${crew.total} ${t('op_teams').toLowerCase()} · ${crew.utilizationPct}% ${t('op_crew_utilization').toLowerCase()}`} />

      <GlassCard glow={colors.accent} glass>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <DetailKpi label={t('op_status_available')} value={crew.available} color={colors.low} />
          <DetailKpi label={t('op_status_on_task')} value={crew.onTask} color={colors.accent} />
          <DetailKpi label={t('op_status_traveling')} value={crew.traveling} color={colors.medium} />
          <DetailKpi label={t('op_status_offline')} value={crew.offline} color={colors.muted2} last />
        </View>
        <View style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={styles.feederStatLabel}>{t('op_crew_utilization')}</Text>
            <Text style={[styles.feederStatLabel, { color: colors.text, fontWeight: '800' }]}>{crew.utilizationPct}%</Text>
          </View>
          <MeterBar value={crew.utilizationPct} color={colors.accent} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 6 }}>
            <Text style={styles.feederStatLabel}>{t('op_completion_rate')} ({t('op_30d')})</Text>
            <Text style={[styles.feederStatLabel, { color: colors.text, fontWeight: '800' }]}>{crew.avgCompletionPct}%</Text>
          </View>
          <MeterBar value={crew.avgCompletionPct} color={colors.low} />
        </View>
      </GlassCard>

      {/* Smart dispatch recommendation — lead with the decision */}
      {(() => {
        const pending = OUTAGES.filter((o) => o.status !== 'resolved').sort((a, b) => b.customers - a.customers)[0]
        if (!pending) return null
        const best = rankTeamsForOutage(pending)[0]
        if (!best) return null
        return (
          <FadeSlide delay={20}>
            <GlassCard glow={colors.accent} glass>
              <View style={styles.briefHead}>
                <View style={[styles.briefIcon, { backgroundColor: colors.accent + '16' }]}><Icon name="cpu" size={15} color={colors.accent} /></View>
                <Text style={styles.cardTitle}>{t('op_smart_dispatch')}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>{t('op_best_team')}</Text>
                  <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 2 }}>{best.team.name}</Text>
                  <Text style={styles.feederMeta}>{best.distanceKm} km · {best.reasons.join(' · ')}</Text>
                  <Text style={[styles.feederMeta, { marginTop: 4 }]}>{pending.area} · {pending.customers.toLocaleString()} {t('op_customers_affected').toLowerCase()}</Text>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <View style={[styles.matchBadge, { backgroundColor: colors.accent + '16', paddingVertical: 8, paddingHorizontal: 14 }]}>
                    <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 18 }}>{best.score}</Text>
                  </View>
                  <Text style={[styles.miniLabel, { marginTop: 4 }]}>{t('op_match_score')}</Text>
                </View>
              </View>
            </GlassCard>
          </FadeSlide>
        )
      })()}

      {FIELD_TEAMS.map((tm, i) => {
        const completion = tm.assigned30d ? Math.round((tm.completed30d / tm.assigned30d) * 100) : 0
        return (
          <FadeSlide key={tm.id} delay={30 + i * 35}>
            <PressableCard onPress={() => onOpen(tm)} haptic={H.tap}>
              <GlassCard glow={STATUS_COLOR[tm.status]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.feederName}>{tm.name}</Text>
                    <Text style={styles.feederMeta}>{tm.lead} · {tm.district}</Text>
                  </View>
                  <View style={styles.teamStatusPill}>
                    <StatusDot color={STATUS_COLOR[tm.status]} live={tm.status === 'on_task' || tm.status === 'traveling'} />
                    <Text style={{ color: STATUS_COLOR[tm.status], fontWeight: '800', fontSize: 11 }}>{t(`op_status_${tm.status}` as Key)}</Text>
                  </View>
                </View>
                <View style={styles.outageStats}>
                  <OutageStat icon="clipboard" value={`${tm.activeTasks}`} label={t('active_tasks')} />
                  <OutageStat icon="check-circle" value={`${completion}%`} label={t('op_completion_rate')} />
                  <OutageStat icon="map-pin" value={tm.etaMin != null ? `${tm.etaMin}m` : '—'} label={t('op_eta')} />
                </View>
              </GlassCard>
            </PressableCard>
          </FadeSlide>
        )
      })}
    </ScrollView>
  )
}

function TeamDetail({ t, team: tm, insets, onBack }: { t: (k: Key) => string; team: FieldTeam; insets: { top: number }; onBack: () => void }) {
  const completion = tm.assigned30d ? Math.round((tm.completed30d / tm.assigned30d) * 100) : 0
  const task = tm.currentTask ? OUTAGES.find((o) => o.id === tm.currentTask) : null
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 40, gap: 12 }}>
      <BackBar t={t} title={tm.name} subtitle={`${tm.lead} · ${tm.district}`} onBack={onBack} status={tm.status} />

      <GlassCard glow={STATUS_COLOR[tm.status]} glass>
        <View style={{ flexDirection: 'row' }}>
          <DetailKpi label={t('active_tasks')} value={tm.activeTasks} color={colors.accent} />
          <DetailKpi label={t('op_completion_rate')} value={`${completion}%`} color={colors.low} />
          <DetailKpi label={t('op_eta')} value={tm.etaMin != null ? `${tm.etaMin}m` : '—'} last />
        </View>
      </GlassCard>

      <GlassCard glass>
        <Text style={styles.cardTitle}>{t('op_current_task')}</Text>
        {task ? (
          <View>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>{task.area}</Text>
            <Text style={styles.feederMeta}>{task.id} · {task.cause}</Text>
            <View style={{ marginTop: 10 }}><MeterBar value={task.progress} color={STATUS_COLOR[task.status]} /></View>
          </View>
        ) : (
          <Text style={{ color: colors.muted }}>{t('op_status_available')}</Text>
        )}
      </GlassCard>

      <GlassCard glass>
        <Text style={styles.cardTitle}>{t('op_completion_rate')} · {t('op_30d')}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 4 }}>
          <Text style={{ color: colors.text, fontSize: 34, fontWeight: '800', letterSpacing: -1 }}>{completion}%</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 8 }}>{tm.completed30d}/{tm.assigned30d}</Text>
        </View>
        <View style={{ marginTop: 8 }}><MeterBar value={completion} color={colors.low} /></View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
          {tm.skills.map((s) => (
            <View key={s} style={styles.skillChip}><Text style={{ color: colors.accent, fontSize: 11, fontWeight: '700' }}>{s}</Text></View>
          ))}
        </View>
      </GlassCard>
    </ScrollView>
  )
}

// ============================================================ OPS (Executive)
function OpsTab({
  t, lang, rel, health, demand, alerts, onMarkRead, refreshing, onRefresh,
}: {
  t: (k: Key) => string; lang: Lang; rel: ReturnType<typeof computeReliability>
  health: ReturnType<typeof computeGridHealth>; demand: ReturnType<typeof computeDemand>
  alerts: OpsAlert[]; onMarkRead: () => void; refreshing: boolean; onRefresh: () => void
}) {
  const exec = useMemo(() => executiveSummary(lang, rel, health, demand), [lang, rel, health, demand])
  const preds = useMemo(() => predictions(), [])
  const plain = useMemo(() => plainReliability(rel, health), [rel, health])
  const loss = useMemo(() => energyLossByDistrict(), [])
  const totalRecovery = useMemo(() => loss.reduce((s, d) => s + d.recoveryAll, 0), [loss])
  const [showMetrics, setShowMetrics] = useState(false)

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 12 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      <ScreenHeader title={t('op_intelligence')} subtitle={t('op_executive')} />

      {/* Executive summary */}
      <GlassCard glow={colors.accent} glass>
        <View style={styles.briefHead}>
          <View style={[styles.briefIcon, { backgroundColor: colors.accent + '16' }]}><Icon name="file-text" size={15} color={colors.accent} /></View>
          <Text style={styles.cardTitle}>{t('op_executive')}</Text>
        </View>
        <Text style={styles.briefText}>{exec}</Text>
      </GlassCard>

      {/* Reliability intelligence — plain language first */}
      <GlassCard glow={colors.violet} glass>
        <Text style={styles.cardTitle}>{t('op_reliability_intel')}</Text>
        <View style={{ marginTop: 6, gap: 10 }}>
          {plain.map((p, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={[styles.plainIcon, { backgroundColor: (p.positive ? colors.low : colors.high) + '16' }]}>
                <Icon name={p.positive ? 'trending-up' : 'alert-triangle'} size={14} color={p.positive ? colors.low : colors.high} />
              </View>
              <Text style={{ flex: 1, color: colors.text, fontSize: 13, fontWeight: '600', lineHeight: 18 }}>{lang === 'sq' ? p.sq : p.en}</Text>
            </View>
          ))}
        </View>
        <TouchableOpacity onPress={() => { H.tap(); setShowMetrics((v) => !v) }} style={styles.metricsToggle}>
          <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 12.5 }}>{showMetrics ? t('op_hide_metrics') : t('op_show_metrics')}</Text>
          <Icon name={showMetrics ? 'chevron-up' : 'chevron-down'} size={15} color={colors.accent} />
        </TouchableOpacity>
        {showMetrics && (
          <View>
            <View style={styles.relGrid}>
              <RelMetric label={t('op_saidi')} value={rel.saidi} unit={t('op_min_per_cust')} />
              <RelMetric label={t('op_saifi')} value={rel.saifi} unit={t('op_int_per_cust')} />
              <RelMetric label={t('op_caidi')} value={rel.caidi} unit={t('op_hours')} small />
              <RelMetric label={t('op_asai')} value={`${Math.round(rel.asai)}%`} unit="" />
              <RelMetric label={t('op_mttr')} value={`${rel.mttr}h`} unit="" />
              <RelMetric label={t('op_availability')} value={`${Math.round(rel.availability)}%`} unit="" color={colors.low} />
            </View>
            <Text style={styles.formulaNote}>{t('op_30d')} · IEEE 1366 · {TOTAL_CUSTOMERS.toLocaleString()} {t('monitored').toLowerCase()}</Text>
          </View>
        )}
      </GlassCard>

      {/* Energy loss intelligence — ties to the challenge */}
      <GlassCard glow={colors.high} glass>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{t('op_loss_intel')}</Text>
            <Text style={styles.miniLabel}>{t('op_potential_recovery')}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: colors.high, fontSize: 22, fontWeight: '800', letterSpacing: -0.5 }}>{(totalRecovery / 1000).toFixed(0)}k</Text>
            <Text style={styles.miniLabel}>ALL{t('op_per_month')}</Text>
          </View>
        </View>
        <View style={{ marginTop: 12, gap: 8 }}>
          {loss.map((d) => (
            <View key={d.district} style={styles.lossRow}>
              <View style={[styles.lossLevel, { backgroundColor: d.level === 'high' ? colors.critical : d.level === 'medium' ? colors.medium : colors.low }]} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{d.district}</Text>
                <Text style={styles.feederMeta}>{d.lossKwhDay.toLocaleString()} kWh/d · {d.suspiciousFeeders} {t('op_suspicious_feeders')}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>{(d.recoveryAll / 1000).toFixed(0)}k</Text>
                <View style={[styles.lossPill, { backgroundColor: (d.level === 'high' ? colors.critical : d.level === 'medium' ? colors.medium : colors.low) + '16' }]}>
                  <Text style={{ color: d.level === 'high' ? colors.critical : d.level === 'medium' ? colors.medium : colors.low, fontSize: 9.5, fontWeight: '800', textTransform: 'uppercase' }}>{t(d.level as Key)}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      </GlassCard>

      {/* Asset intelligence */}
      <SectionHeader title={t('op_asset_intel')} />
      {ASSETS.map((a, i) => (
        <FadeSlide key={a.id} delay={20 + i * 25}>
          <GlassCard glow={bandColor[a.risk]} style={{ marginBottom: 2 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.feederName}>{a.type}</Text>
                <Text style={styles.feederMeta}>{a.id} · {a.location} · {a.installedYear}</Text>
              </View>
              <Pill label={a.risk} color={bandColor[a.risk]} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 }}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
                  <Text style={styles.feederStatLabel}>{t('op_condition')}</Text>
                  <Text style={[styles.feederStatLabel, { color: colors.text, fontWeight: '800' }]}>{a.condition}%</Text>
                </View>
                <MeterBar value={a.condition} color={bandColor[a.risk]} />
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.feederStatLabel}>{t('op_degradation')}</Text>
                <Text style={{ color: colors.high, fontWeight: '800', fontSize: 13 }}>{a.degradationPct}%{t('op_per_year')}</Text>
              </View>
            </View>
          </GlassCard>
        </FadeSlide>
      ))}

      {/* Predictive analytics */}
      <SectionHeader title={t('op_predictive')} />
      {preds.map((p, i) => (
        <FadeSlide key={p.id} delay={20 + i * 25}>
          <GlassCard glow={PRIORITY_COLOR[p.severity]} style={{ marginBottom: 2 }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <View style={[styles.predIcon, { backgroundColor: PRIORITY_COLOR[p.severity] + '16' }]}>
                <Icon name={p.icon as IconName} size={16} color={PRIORITY_COLOR[p.severity]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 13, lineHeight: 19, fontWeight: '600' }}>{lang === 'sq' ? p.sq : p.en}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                  <View style={{ flex: 1 }}><MeterBar value={p.confidence} color={PRIORITY_COLOR[p.severity]} height={4} /></View>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>{p.confidence}% {t('op_confidence').toLowerCase()}</Text>
                </View>
              </View>
            </View>
          </GlassCard>
        </FadeSlide>
      ))}

      {/* Alerts */}
      <SectionHeader title={t('op_alerts')} action={t('close')} onAction={onMarkRead} />
      {alerts.map((a) => (
        <GlassCard key={a.id} glow={STATUS_COLOR[a.level]} style={{ marginBottom: 8, opacity: a.read ? 0.7 : 1 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <View style={[styles.alertIcon, { backgroundColor: STATUS_COLOR[a.level] + '16' }]}>
              <Icon name={a.level === 'critical' ? 'alert-octagon' : a.level === 'warning' ? 'alert-triangle' : 'bell'} size={15} color={STATUS_COLOR[a.level]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13, lineHeight: 18 }}>{a.title}</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 3 }}>{a.time}</Text>
            </View>
            {!a.read && <View style={styles.unreadDot} />}
          </View>
        </GlassCard>
      ))}
    </ScrollView>
  )
}

// ------------------------------------------------------------------ shared bits
function ActionCard({ t, lang, action, onPress }: { t: (k: Key) => string; lang: Lang; action: PriorityAction; onPress: () => void }) {
  const copy = lang === 'sq' ? action.sq : action.en
  const col = PRIORITY_COLOR[action.severity]
  const verbKey: Record<PriorityAction['kind'], Key> = {
    monitor: 'op_act_monitor', dispatch: 'op_act_dispatch', investigate: 'op_act_investigate', rebalance: 'op_act_rebalance',
  }
  return (
    <PressableCard onPress={onPress} haptic={action.severity === 'critical' ? H.warn : H.tap} style={{ marginBottom: 10 }}>
      <GlassCard glow={col}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <View style={[styles.actionRail, { backgroundColor: col }]} />
          <View style={[styles.actionIcon, { backgroundColor: col + '16' }]}>
            <Icon name={action.icon as IconName} size={17} color={col} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.actionTitle}>{copy.title}</Text>
            <Text style={styles.actionDetail}>{copy.detail}</Text>
          </View>
          <View style={[styles.actionVerb, { backgroundColor: col + '14' }]}>
            <Text style={{ color: col, fontWeight: '800', fontSize: 11 }}>{t(verbKey[action.kind])}</Text>
            <Icon name="chevron-right" size={13} color={col} />
          </View>
        </View>
      </GlassCard>
    </PressableCard>
  )
}

function BackBar({ t, title, subtitle, onBack, status }: { t: (k: Key) => string; title: string; subtitle: string; onBack: () => void; status?: string }) {
  return (
    <View style={styles.backBar}>
      <TouchableOpacity onPress={() => { H.tap(); onBack() }} style={styles.backBtn} hitSlop={10}>
        <Icon name="chevron-left" size={20} color={colors.text} />
      </TouchableOpacity>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.backTitle} numberOfLines={1}>{title}</Text>
        <Text style={styles.backSub} numberOfLines={1}>{subtitle}</Text>
      </View>
      {status ? <Pill label={status} color={STATUS_COLOR[status] ?? colors.accent} /> : null}
    </View>
  )
}

function DetailKpi({ label, value, color, last }: { label: string; value: string | number; color?: string; last?: boolean }) {
  return (
    <View style={[styles.detailKpi, !last && styles.detailKpiBorder]}>
      <Text style={[styles.detailKpiVal, color ? { color } : null]}>{value}</Text>
      <Text style={styles.detailKpiLabel} numberOfLines={2}>{label}</Text>
    </View>
  )
}

function RelMetric({ label, value, unit, color, small }: { label: string; value: string | number; unit: string; color?: string; small?: boolean }) {
  return (
    <View style={styles.relCell}>
      <Text style={styles.relLabel}>{label}</Text>
      <Text style={[styles.relValue, color ? { color } : null, small ? { fontSize: 18 } : null]}>{value}</Text>
      {unit ? <Text style={styles.relUnit}>{unit}</Text> : null}
    </View>
  )
}

function OutageStat({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <Icon name={icon} size={14} color={colors.muted} />
      <View>
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>{value}</Text>
        <Text style={{ color: colors.muted2, fontSize: 9.5, fontWeight: '600' }} numberOfLines={1}>{label}</Text>
      </View>
    </View>
  )
}

function riskColor(score: number): string {
  if (score >= 75) return colors.critical
  if (score >= 55) return colors.high
  if (score >= 35) return colors.medium
  return colors.low
}

/** One-line operational insight for a feeder card (presentation only). */
function feederOneLiner(fi: ReturnType<typeof feederIntel>, lang: Lang): string {
  const f = fi.feeder
  const sq = lang === 'sq'
  if (f.loadPct >= 90) return sq ? 'Mbingarkesë e mundshme — monitoro pikun e mbrëmjes.' : 'Overload risk — monitor evening peak.'
  if (fi.trendPct >= 6) return sq ? 'Rritje e shpejtë e kërkesës këtë javë.' : 'Demand growth accelerating this week.'
  if (f.powerQuality < 85) return sq ? 'Cilësi e ulët e energjisë — kontrollo feeder-in.' : 'Power quality dropping — inspect feeder.'
  if (fi.trendPct <= -4) return sq ? 'Ngarkesa po qetësohet — stabël.' : 'Load easing — stable operations.'
  return sq ? 'Operim normal brenda kufijve.' : 'Operating normally within limits.'
}

function TabBar({ t, tab, setTab, badge }: { t: (k: Key) => string; tab: Tab; setTab: (x: Tab) => void; badge: number }) {
  const items: { key: Tab; icon: IconName; label: string }[] = [
    { key: 'home', icon: 'grid', label: t('op_home') },
    { key: 'grid', icon: 'activity', label: t('op_grid') },
    { key: 'outages', icon: 'zap-off', label: t('op_outages') },
    { key: 'teams', icon: 'users', label: t('op_teams') },
    { key: 'ops', icon: 'cpu', label: t('op_intelligence') },
  ]
  return <FloatingTabBar items={items} active={tab} onSelect={(k) => { H.tap(); setTab(k) }} badge={{ ops: badge }} accent={colors.accent} />
}

// Build the OSM network map (feeders + outages) — Leaflet, no API key.
function buildNetworkMap(isDark: boolean): string {
  const districts = districtRollup()
  const feederPins = FEEDERS.map((f) => {
    const fi = feederIntel(f)
    const col = fi.riskScore >= 75 ? bandColor.critical : fi.riskScore >= 55 ? bandColor.high : fi.riskScore >= 35 ? bandColor.medium : bandColor.low
    return `L.circleMarker([${f.lat},${f.lon}],{radius:9,color:'#fff',weight:2,fillColor:'${col}',fillOpacity:0.92}).addTo(m).bindPopup('<b>${f.name}</b><div class=\\'vg-meta\\'>${f.id} · ${f.substation}</div>Load ${f.loadPct}% · PQ ${f.powerQuality}%<span class=\\'vg-risk\\' style=\\'background:${col};margin-top:6px\\'>RISK ${fi.riskScore}</span>');`
  }).join('\n')
  const outagePins = OUTAGES.filter((o) => o.status !== 'resolved').map((o) =>
    `L.marker([${o.lat},${o.lon}]).addTo(m).bindPopup('<b>${o.area}</b><div class=\\'vg-meta\\'>${o.cause}</div>${o.customers} affected');`
  ).join('\n')
  const heat = districts.map((d) =>
    `L.circle([${d.lat},${d.lon}],{radius:${1200 + d.affected},color:'transparent',fillColor:'${d.avgLoad >= 80 ? bandColor.critical : d.avgLoad >= 65 ? bandColor.high : bandColor.low}',fillOpacity:0.12}).addTo(m);`
  ).join('\n')
  const tile = isDark
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
  return `${mapHead({ bg: isDark ? '#0A0F0D' : '#EAF3EF', text: colors.text, muted: colors.muted, accent: colors.accent, isDark })}
<div id="map"></div>
<div class="vg-badge">VoltGuard · Network</div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var m = L.map('map',{zoomControl:false,attributionControl:false}).setView([41.2,19.85],8);
  window.__vgMap = m;
  L.tileLayer('${tile}',{maxZoom:19,subdomains:'abcd'}).addTo(m);
  ${heat}
  ${feederPins}
  ${outagePins}
  window.__vgReady();
</script>
${mapScriptTail()}`
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  // header
  execHeader: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, alignItems: 'flex-start', gap: 10 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', ...shadow.sm },
  brandName: { color: colors.text, fontSize: 16, fontWeight: '800', letterSpacing: -0.3 },
  brandRole: { color: colors.muted, fontSize: 11, fontWeight: '600', marginTop: 1 },
  greeting: { color: colors.text, fontSize: 19, fontWeight: '800', marginTop: 12, letterSpacing: -0.3 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  langToggle: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 10, padding: 3, gap: 2, borderWidth: 1, borderColor: colors.border },
  langBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7 },
  langBtnActive: { backgroundColor: colors.accent },
  iconBtn: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', ...shadow.sm },
  statusRow: { flexDirection: 'row', gap: 16, paddingHorizontal: 16, marginTop: 4 },
  statusItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusText: { color: colors.muted, fontSize: 11.5, fontWeight: '600' },
  // cards
  cardTitle: { color: colors.text, fontWeight: '800', fontSize: 15 },
  miniLabel: { color: colors.muted, fontSize: 11, fontWeight: '600', marginBottom: 4 },
  miniValue: { color: colors.text, fontSize: 18, fontWeight: '800' },
  gaugeHalo: { position: 'absolute', width: 150, height: 150, borderRadius: 75 },
  compRow: { flexDirection: 'row', marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  compVal: { color: colors.text, fontSize: 13, fontWeight: '800' },
  // priority action cards
  actionRail: { width: 4, alignSelf: 'stretch', borderRadius: 2, marginRight: 2 },
  actionIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actionTitle: { color: colors.text, fontWeight: '800', fontSize: 14.5, letterSpacing: -0.2 },
  actionDetail: { color: colors.muted, fontSize: 12, marginTop: 3, lineHeight: 17 },
  actionVerb: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 10, paddingRight: 6, paddingVertical: 6, borderRadius: 999, alignSelf: 'flex-start' },
  // event timeline
  eventRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  eventTime: { color: colors.muted, fontSize: 11, fontWeight: '800', width: 42, paddingTop: 1 },
  eventTrack: { alignItems: 'center', width: 12 },
  eventDot: { width: 10, height: 10, borderRadius: 5, marginTop: 2, borderWidth: 2, borderColor: colors.surface },
  eventLine: { width: 2, flex: 1, minHeight: 22, backgroundColor: colors.border, marginVertical: 2 },
  eventText: { flex: 1, color: colors.text, fontSize: 13, fontWeight: '600', paddingBottom: 14 },
  briefHead: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 10 },
  briefIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  briefText: { color: colors.text, fontSize: 13.5, lineHeight: 21 },
  // snapshot tiles
  tileGrid: { flexDirection: 'row', gap: 10 },
  demandNum: { color: colors.accent, fontSize: 34, fontWeight: '800', letterSpacing: -1 },
  peakRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  peakText: { color: colors.muted, fontSize: 12.5, fontWeight: '600' },
  // feeders
  feederName: { color: colors.text, fontWeight: '800', fontSize: 15, letterSpacing: -0.2 },
  feederMeta: { color: colors.muted, fontSize: 11.5, marginTop: 3 },
  feederStatRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  feederStatLabel: { color: colors.muted, fontSize: 11.5, fontWeight: '600' },
  feederStatVal: { fontWeight: '800', fontSize: 14 },
  insightRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12, paddingHorizontal: 11, paddingVertical: 9, borderRadius: radius.md, backgroundColor: colors.surfaceSoft },
  insightText: { flex: 1, color: colors.text, fontSize: 12, fontWeight: '600' },
  recBox: { marginTop: 12, padding: 11, borderRadius: radius.md, borderWidth: 1 },
  recLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' },
  recAction: { color: colors.text, fontSize: 13.5, fontWeight: '800', marginTop: 6 },
  recMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  recImpact: { color: colors.muted, fontSize: 11.5, fontWeight: '600', flex: 1, paddingRight: 8 },
  recConf: { backgroundColor: colors.accent + '16', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  feederFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  riskBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8 },
  feederLink: { color: colors.accent, fontWeight: '700', fontSize: 12 },
  mapToggle: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.accent + '14', paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999 },
  // outages
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  groupDot: { width: 8, height: 8, borderRadius: 4 },
  groupTitle: { fontSize: 13, fontWeight: '800', letterSpacing: 0.3, textTransform: 'uppercase' },
  groupCount: { color: colors.muted2, fontSize: 12, fontWeight: '700' },
  outageStats: { flexDirection: 'row', marginTop: 14, gap: 6 },
  // detail
  backBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 6 },
  backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  backTitle: { color: colors.text, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  backSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  detailKpi: { flex: 1, paddingHorizontal: 4 },
  detailKpiBorder: { borderRightWidth: 1, borderRightColor: colors.border },
  detailKpiVal: { color: colors.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.5 },
  detailKpiLabel: { color: colors.muted, fontSize: 10.5, fontWeight: '600', marginTop: 3, lineHeight: 13 },
  // dispatch
  assignedRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: colors.low + '12', borderRadius: radius.md, marginTop: 4 },
  dispatchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 12, borderRadius: radius.md, marginTop: 8, borderWidth: 1, borderColor: colors.border },
  dispatchBest: { borderColor: colors.accent + '55', backgroundColor: colors.accent + '0A' },
  bestTag: { backgroundColor: colors.accent, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  matchBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  dispatchBtn: { backgroundColor: colors.accent, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  // teams
  teamStatusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surfaceSoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: colors.border },
  skillChip: { backgroundColor: colors.accent + '12', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999 },
  // ops
  plainIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  metricsToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  lossRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lossLevel: { width: 4, height: 34, borderRadius: 2 },
  lossPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, marginTop: 3 },
  relGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  relCell: { width: '33.33%', paddingVertical: 10, alignItems: 'center' },
  relLabel: { color: colors.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  relValue: { color: colors.text, fontSize: 22, fontWeight: '800', marginTop: 4, letterSpacing: -0.5 },
  relUnit: { color: colors.muted2, fontSize: 9.5, fontWeight: '600', marginTop: 1 },
  formulaNote: { color: colors.muted2, fontSize: 10.5, fontWeight: '600', marginTop: 10, textAlign: 'center' },
  predIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  alertIcon: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.critical, marginTop: 4 },
})
