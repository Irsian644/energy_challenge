import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import { isOnline } from './api'
import {
  SEED_ASSETS,
  SEED_FEEDERS,
  SEED_FIELD_TEAMS,
  SEED_MAINTENANCE,
  SEED_NETWORK,
  SEED_OPS_ALERTS,
  SEED_OUTAGES,
  SEED_RELIABILITY,
  type Feeder,
  type MaintenanceOrder,
  type Outage,
  type OpsAlert,
} from './operatorData'
import OperatorTheftPanel from './OperatorTheftPanel'
import OperatorHeroPanel from './OperatorHeroPanel'
import ImpactPitchPanel from './ImpactPitchPanel'
import * as H from './haptics'
import { timeGreeting } from './humanize'
import { useThemeSafe } from './ThemeContext'
import { makeT, type Key, type Lang } from './i18n'
import type { Session } from './store'
import { bandColor, colors, gradients, radius, shadow } from './theme'
import {
  AnimatedBar,
  FadeSlide,
  FloatingTabBar,
  GlassCard,
  Icon,
  type IconName,
  Pill,
  ScreenHeader,
  SectionHeader,
  StatStrip,
} from './ui'

type Tab = 'home' | 'grid' | 'outages' | 'teams' | 'ops'

const STATUS_COLOR: Record<string, string> = {
  active: colors.critical,
  investigating: colors.high,
  restoring: colors.medium,
  resolved: colors.low,
  scheduled: colors.accent,
  in_progress: colors.medium,
  completed: colors.low,
  normal: colors.low,
  warning: colors.high,
  critical: colors.critical,
  available: colors.low,
  on_task: colors.accent,
  offline: colors.muted2,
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
  const [outages, setOutages] = useState(SEED_OUTAGES)
  const [maintenance] = useState(SEED_MAINTENANCE)
  const [alerts, setAlerts] = useState(SEED_OPS_ALERTS)
  const [newOutageArea, setNewOutageArea] = useState('')

  useEffect(() => {
    void isOnline().then(setOnline)
  }, [])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    setOnline(await isOnline())
    setRefreshing(false)
  }, [])

  const logOutage = () => {
    if (!newOutageArea.trim()) return
    H.success()
    setOutages((prev) => [
      {
        id: `OUT-${Date.now().toString().slice(-4)}`,
        area: newOutageArea.trim(),
        cause: 'Operator logged',
        status: 'investigating',
        customers: 0,
        eta: 'TBD',
        progress: 5,
      },
      ...prev,
    ])
    setNewOutageArea('')
  }

  const unreadAlerts = alerts.filter((a) => !a.read).length

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <LinearGradient colors={theme.gradients.operator} style={StyleSheet.absoluteFill} />
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <View style={[styles.app, { paddingTop: insets.top }]}>
        {tab === 'home' ? (
          <HomeTab
            t={t}
            lang={lang}
            setLang={setLang}
            session={session}
            online={online}
            alerts={alerts}
            onSwitchRole={onSwitchRole}
            onLogout={onLogout}
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        ) : tab === 'grid' ? (
          <GridTab t={t} lang={lang} feeders={SEED_FEEDERS} refreshing={refreshing} onRefresh={onRefresh} />
        ) : tab === 'outages' ? (
          <OutagesTab
            t={t}
            outages={outages}
            newArea={newOutageArea}
            setNewArea={setNewOutageArea}
            onLog={logOutage}
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        ) : tab === 'teams' ? (
          <TeamsTab t={t} maintenance={maintenance} teams={SEED_FIELD_TEAMS} refreshing={refreshing} onRefresh={onRefresh} />
        ) : (
          <OpsTab t={t} assets={SEED_ASSETS} alerts={alerts} setAlerts={setAlerts} refreshing={refreshing} onRefresh={onRefresh} />
        )}
        <TabBar t={t} tab={tab} setTab={setTab} badge={unreadAlerts} />
      </View>
    </View>
  )
}

function HomeTab({
  t,
  lang,
  setLang,
  session,
  online,
  alerts,
  onSwitchRole,
  onLogout,
  refreshing,
  onRefresh,
}: {
  t: (k: Key) => string
  lang: Lang
  setLang: (l: Lang) => void
  session: Session
  online: boolean
  alerts: OpsAlert[]
  onSwitchRole: () => void
  onLogout: () => void
  refreshing: boolean
  onRefresh: () => void
}) {
  const net = SEED_NETWORK
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 110 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      <View style={styles.hero}>
        <OperatorHeroPanel
          availability={net.availability}
          activeOutages={net.activeOutages}
          customersAffected={net.customersAffected}
          feederCount={SEED_FEEDERS.length}
          lang={lang}
          height={252}
        />
        <View style={styles.heroTopBackdrop} pointerEvents="none" />
        <View style={styles.heroTop} pointerEvents="box-none">
          <View style={styles.heroBrandCol}>
            <View style={styles.heroBrandRow}>
              <LinearGradient colors={gradients.blue} style={styles.logo}>
                <Icon name="layers" size={20} color="#fff" />
              </LinearGradient>
              <View style={styles.heroBrandText}>
                <Text style={styles.brand}>VoltGuard</Text>
                <Text style={styles.brandSub} numberOfLines={1}>{t('role_operator')}</Text>
              </View>
            </View>
            <View style={styles.langToggleHero}>
              {(['en', 'sq'] as Lang[]).map((l) => (
                <TouchableOpacity key={l} onPress={() => setLang(l)} style={[styles.langBtn, lang === l && styles.langBtnActive]}>
                  <Text style={{ color: lang === l ? '#fff' : 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '800' }}>{l.toUpperCase()}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.heroActions}>
            <Pill label={online ? t('online') : t('offline')} color={online ? colors.low : colors.muted2} />
            <TouchableOpacity onPress={onSwitchRole} style={styles.gearBtnHero}><Icon name="repeat" size={16} color="#fff" /></TouchableOpacity>
            <TouchableOpacity onPress={() => { H.warn(); onLogout() }} style={styles.gearBtnHero}><Icon name="log-out" size={16} color="#fff" /></TouchableOpacity>
          </View>
        </View>
      </View>

      <FadeSlide delay={30} style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <GlassCard glow={colors.accent} glass>
          <StatStrip
            items={[
              { label: t('op_availability'), value: `${net.availability}%`, color: colors.low },
              { label: t('op_active_outages'), value: net.activeOutages, color: colors.high },
              { label: t('op_affected'), value: net.customersAffected, color: colors.critical },
            ]}
          />
          <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '600', marginTop: 14 }}>
            {timeGreeting(lang)}, {session.name.split(' ')[0]}
          </Text>
          <Text style={{ color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 6 }}>
            {lang === 'sq'
              ? `${net.activeOutages} ndërprerje aktive · ${net.customersAffected.toLocaleString()} klientë të prekur · ${net.maintenanceToday} mirëmbajtje sot.`
              : `${net.activeOutages} active outages · ${net.customersAffected.toLocaleString()} customers affected · ${net.maintenanceToday} maintenance jobs today.`}
          </Text>
          <View style={{ marginTop: 12 }}>
            <AnimatedBar value={net.availability / 100} color={colors.accent} />
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 6 }}>{t('op_availability')}: {net.availability}%</Text>
          </View>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={45} style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <ImpactPitchPanel lang={lang} compact accent={colors.accent} />
      </FadeSlide>

      <FadeSlide delay={60} style={{ paddingHorizontal: 16, marginTop: 14 }}>
        <GlassCard glow={colors.violet} glass pad={0} style={{ overflow: 'hidden' }}>
          <OperatorTheftPanel lang={lang} />
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={80} style={{ paddingHorizontal: 16, marginTop: 14 }}>
        <SectionHeader title={t('op_alerts')} />
        {alerts.slice(0, 4).map((a) => (
          <GlassCard key={a.id} style={{ marginBottom: 10 }} glow={STATUS_COLOR[a.level] ?? colors.accent}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <View style={[styles.alertIcon, { backgroundColor: (STATUS_COLOR[a.level] ?? colors.accent) + '18' }]}>
                <Icon name={a.level === 'critical' ? 'alert-octagon' : 'bell'} size={16} color={STATUS_COLOR[a.level]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{a.title}</Text>
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>{a.time}</Text>
              </View>
              {!a.read ? <View style={styles.unreadDot} /> : null}
            </View>
          </GlassCard>
        ))}
      </FadeSlide>

      <FadeSlide delay={120} style={{ paddingHorizontal: 16, marginTop: 6 }}>
        <SectionHeader title={t('op_active_outages')} />
        {SEED_OUTAGES.slice(0, 2).map((o) => (
          <OutageRow key={o.id} t={t} outage={o} compact />
        ))}
      </FadeSlide>
    </ScrollView>
  )
}

function GridTab({ t, lang, feeders, refreshing, onRefresh }: { t: (k: Key) => string; lang: Lang; feeders: Feeder[]; refreshing: boolean; onRefresh: () => void }) {
  const warningCount = feeders.filter((f) => f.status !== 'normal').length
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      <ScreenHeader title={t('op_grid')} subtitle={`${feeders.length} ${t('op_feeders')}`} />
      <GlassCard pad={0} glow={colors.accent} style={{ overflow: 'hidden', height: 148 }}>
        <OperatorHeroPanel
          availability={SEED_NETWORK.availability}
          activeOutages={warningCount}
          customersAffected={SEED_NETWORK.customersAffected}
          feederCount={feeders.length}
          lang={lang}
          height={148}
          compact
        />
      </GlassCard>
      {feeders.map((f, i) => (
        <FadeSlide key={f.id} delay={40 + i * 40}>
          <GlassCard glow={STATUS_COLOR[f.status]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{f.name}</Text>
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>{f.id} · {t('op_substation')}: {f.substation}</Text>
              </View>
              <Pill label={f.status} color={STATUS_COLOR[f.status]} />
            </View>
            <View style={{ flexDirection: 'row', gap: 16, marginTop: 14 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.muted, fontSize: 11 }}>{t('op_load')}</Text>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>{f.loadPct}%</Text>
                <AnimatedBar value={f.loadPct / 100} color={STATUS_COLOR[f.status]} delay={i * 50} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.muted, fontSize: 11 }}>{t('op_power_quality')}</Text>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>{f.powerQuality}%</Text>
                <AnimatedBar value={f.powerQuality / 100} color={colors.accent} delay={i * 50 + 30} />
              </View>
            </View>
          </GlassCard>
        </FadeSlide>
      ))}
    </ScrollView>
  )
}

function OutagesTab({
  t,
  outages,
  newArea,
  setNewArea,
  onLog,
  refreshing,
  onRefresh,
}: {
  t: (k: Key) => string
  outages: Outage[]
  newArea: string
  setNewArea: (v: string) => void
  onLog: () => void
  refreshing: boolean
  onRefresh: () => void
}) {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      <ScreenHeader title={t('op_outages')} subtitle={`${outages.filter((o) => o.status !== 'resolved').length} ${t('status_active').toLowerCase()}`} />
      <GlassCard glow={colors.accent} glass>
        <Text style={styles.cardTitle}>{t('op_create_outage')}</Text>
        <TextInput
          value={newArea}
          onChangeText={setNewArea}
          placeholder={t('location')}
          placeholderTextColor={colors.muted2}
          style={styles.input}
        />
        <Pressable onPress={onLog} style={styles.primaryBtn}>
          <LinearGradient colors={gradients.blue} style={styles.primaryBtnInner}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>{t('save')}</Text>
          </LinearGradient>
        </Pressable>
      </GlassCard>
      {outages.map((o, i) => (
        <FadeSlide key={o.id} delay={50 + i * 30}>
          <OutageRow t={t} outage={o} />
        </FadeSlide>
      ))}
    </ScrollView>
  )
}

function OutageRow({ t, outage: o, compact }: { t: (k: Key) => string; outage: Outage; compact?: boolean }) {
  return (
    <GlassCard glow={STATUS_COLOR[o.status]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{o.area}</Text>
        <Pill label={t(`status_${o.status}` as Key)} color={STATUS_COLOR[o.status]} />
      </View>
      <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>{o.id} · {o.customers} {t('monitored').toLowerCase()}</Text>
      {!compact && (
        <>
          <Text style={{ color: colors.text, fontSize: 13, marginTop: 10 }}>{t('op_outage_cause')}: {o.cause}</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>{t('op_restoration')}: {o.eta}</Text>
          <View style={{ marginTop: 12 }}>
            <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 6 }}>{t('op_progress')}</Text>
            <AnimatedBar value={o.progress / 100} color={STATUS_COLOR[o.status]} />
          </View>
        </>
      )}
    </GlassCard>
  )
}

function TeamsTab({
  t,
  maintenance,
  teams,
  refreshing,
  onRefresh,
}: {
  t: (k: Key) => string
  maintenance: MaintenanceOrder[]
  teams: typeof SEED_FIELD_TEAMS
  refreshing: boolean
  onRefresh: () => void
}) {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      <ScreenHeader title={t('op_teams')} subtitle={t('op_team_status')} />
      {teams.map((team, i) => (
        <FadeSlide key={team.id} delay={30 + i * 40}>
          <GlassCard glow={STATUS_COLOR[team.status]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{team.name}</Text>
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>{team.lead} · {team.district}</Text>
              </View>
              <Pill label={t(`status_${team.status}` as Key)} color={STATUS_COLOR[team.status]} />
            </View>
            <Text style={{ color: colors.accent, fontWeight: '700', marginTop: 10, fontSize: 13 }}>{team.activeTasks} {t('active_tasks')}</Text>
          </GlassCard>
        </FadeSlide>
      ))}
      <SectionHeader title={t('op_work_orders')} style={{ marginTop: 8 }} />
      {maintenance.map((m, i) => (
        <FadeSlide key={m.id} delay={80 + i * 30}>
          <GlassCard>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.text, fontWeight: '700', flex: 1, paddingRight: 8 }}>{m.title}</Text>
              <Pill label={t(`status_${m.status}` as Key)} color={STATUS_COLOR[m.status]} />
            </View>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 6 }}>{m.id} · {m.assignedTo} · {m.scheduled}</Text>
          </GlassCard>
        </FadeSlide>
      ))}
    </ScrollView>
  )
}

function OpsTab({
  t,
  assets,
  alerts,
  setAlerts,
  refreshing,
  onRefresh,
}: {
  t: (k: Key) => string
  assets: typeof SEED_ASSETS
  alerts: OpsAlert[]
  setAlerts: (a: OpsAlert[]) => void
  refreshing: boolean
  onRefresh: () => void
}) {
  const rel = SEED_RELIABILITY
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      <ScreenHeader title={t('op_ops')} subtitle={t('op_reports')} />
      <GlassCard glow={colors.violet} glass>
        <Text style={styles.cardTitle}>{t('op_reliability')}</Text>
        <StatStrip
          items={[
            { label: t('op_saidi'), value: rel.saidi },
            { label: t('op_saifi'), value: rel.saifi },
            { label: t('op_uptime'), value: `${rel.uptime}%`, color: colors.low },
          ]}
        />
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 10 }}>{t('op_mttr')}: {rel.mttr}h</Text>
      </GlassCard>
      <SectionHeader title={t('op_assets')} />
      {assets.map((a, i) => (
        <FadeSlide key={a.id} delay={40 + i * 30}>
          <GlassCard glow={bandColor[a.risk]}>
            <Text style={{ color: colors.text, fontWeight: '800' }}>{a.type}</Text>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>{a.id} · {a.location}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{t('op_condition')}: {a.condition}%</Text>
              <Pill label={a.risk} color={bandColor[a.risk]} />
            </View>
          </GlassCard>
        </FadeSlide>
      ))}
      <SectionHeader title={t('op_alerts')} action={t('close')} onAction={() => setAlerts(alerts.map((x) => ({ ...x, read: true })))} />
      {alerts.map((a) => (
        <Pressable key={a.id} onPress={() => { H.tap(); setAlerts(alerts.map((x) => (x.id === a.id ? { ...x, read: true } : x))) }}>
          <GlassCard style={{ marginBottom: 8 }}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{a.title}</Text>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>{a.time}</Text>
          </GlassCard>
        </Pressable>
      ))}
    </ScrollView>
  )
}

function TabBar({ t, tab, setTab, badge }: { t: (k: Key) => string; tab: Tab; setTab: (x: Tab) => void; badge: number }) {
  const items: { key: Tab; icon: IconName; label: string }[] = [
    { key: 'home', icon: 'home', label: t('op_home') },
    { key: 'grid', icon: 'activity', label: t('op_grid') },
    { key: 'outages', icon: 'zap-off', label: t('op_outages') },
    { key: 'teams', icon: 'users', label: t('op_teams') },
    { key: 'ops', icon: 'bar-chart-2', label: t('op_ops') },
  ]
  return (
    <FloatingTabBar
      items={items}
      active={tab}
      onSelect={(k) => { H.tap(); setTab(k) }}
      badge={{ ops: badge }}
      accent={colors.accent}
    />
  )
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  hero: { height: 252, position: 'relative' },
  heroTopBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 96,
    backgroundColor: 'rgba(10,37,56,0.42)',
  },
  heroTop: {
    position: 'absolute',
    top: 8,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    zIndex: 2,
  },
  heroBrandCol: { flex: 1, minWidth: 0, paddingRight: 10, gap: 8 },
  heroBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroBrandText: { flex: 1, minWidth: 0 },
  heroActions: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0, paddingTop: 2 },
  langToggleHero: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  heroCaption: { position: 'absolute', bottom: 14, left: 18, right: 18 },
  heroTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 3, fontWeight: '600' },
  brand: { color: '#fff', fontSize: 17, fontWeight: '800' },
  brandSub: { color: 'rgba(255,255,255,0.72)', fontSize: 11, marginTop: 1, fontWeight: '600' },
  gearBtnHero: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, alignItems: 'flex-start' },
  logo: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 10, ...shadow.sm },
  hello: { color: colors.text, fontSize: 22, fontWeight: '800' },
  headerSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  langToggle: { flexDirection: 'row', backgroundColor: colors.surfaceSoft, borderRadius: 999, padding: 3, borderWidth: 1, borderColor: colors.border },
  langBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  langBtnActive: { backgroundColor: 'rgba(255,255,255,0.28)' },
  gearBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: colors.text, fontWeight: '800', fontSize: 16, marginBottom: 12 },
  alertIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.critical },
  input: {
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 14,
    marginBottom: 12,
  },
  primaryBtn: { borderRadius: radius.md, overflow: 'hidden' },
  primaryBtnInner: { paddingVertical: 14, alignItems: 'center' },
})
