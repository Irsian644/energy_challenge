import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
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
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { StatusBar } from 'expo-status-bar'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import {
  enqueue,
  flushQueue,
  getApiBase,
  getLastSync,
  getQueue,
  initApiBase,
  isOnline,
  loadCases,
  loadClusters,
  loadRegions,
  loadRoute,
  loadStats,
  login,
  logout,
  setApiBase,
  signup,
  type QueuedInspection,
} from './src/api'
import type { Case, ClusterInfo, RegionInfo, StatsInfo } from './src/data'
import Grid3D from './src/Grid3D'
import GeoMap from './src/GeoMap'
import { notifyAlert } from './src/notify'
import {
  clearSession,
  getBookmarks,
  getInspected,
  getRole,
  getSession,
  markInspected,
  setRole,
  setSession,
  toggleBookmark,
  type Role,
  type Session,
} from './src/store'
import * as H from './src/haptics'
import CitizenApp from './src/CitizenApp'
import { makeT, type Key, type Lang } from './src/i18n'
import { bandColor, bandFor, bandGradient, colors, gradients } from './src/theme'
import {
  AnimatedBar,
  Chip,
  CountUp,
  FadeSlide,
  GlassCard,
  GlowButton,
  Icon,
  type IconName,
  Pill,
  RiskRing,
  Sparkline,
} from './src/ui'

type Tab = 'cases' | 'map' | 'insights' | 'route' | 'sync'

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  )
}

function Root() {
  const insets = useSafeAreaInsets()
  const [lang, setLang] = useState<Lang>('en')
  const [role, setRoleState] = useState<Role | null | undefined>(undefined)
  const [session, setSessionState] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    ;(async () => {
      await initApiBase()
      const [r, s] = await Promise.all([getRole(), getSession()])
      setRoleState(r)
      setSessionState(s)
      setReady(true)
    })()
  }, [])

  const pickRole = async (r: Role) => {
    H.success()
    await setRole(r)
    setRoleState(r)
  }
  const switchRole = async () => {
    if (session) await logout(session.token)
    await AsyncStorage.removeItem('vg_role')
    await clearSession()
    setSessionState(null)
    setRoleState(null)
  }
  const onAuthed = async (s: Session) => {
    await setSession(s)
    setSessionState(s)
  }
  const onLogout = async () => {
    if (session) await logout(session.token)
    await clearSession()
    setSessionState(null)
  }

  if (!ready || role === undefined) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', alignItems: 'center' }}>
        <LinearGradient colors={gradients.app} style={StyleSheet.absoluteFill} />
        <StatusBar style="dark" />
        <ActivityIndicator color={colors.cyan} size="large" />
      </View>
    )
  }
  if (role === null) {
    return <RoleSelect lang={lang} setLang={setLang} insets={insets} onPick={pickRole} />
  }
  // Logged-out, or session belongs to a different role → show auth for this role.
  if (!session || session.role !== role) {
    return (
      <AuthScreen
        role={role}
        lang={lang}
        setLang={setLang}
        insets={insets}
        onAuthed={onAuthed}
        onBack={switchRole}
      />
    )
  }
  if (role === 'citizen') {
    return (
      <CitizenApp
        lang={lang}
        setLang={setLang}
        insets={insets}
        session={session}
        onSwitchRole={switchRole}
        onLogout={onLogout}
      />
    )
  }
  return <Main lang={lang} setLang={setLang} session={session} onSwitchRole={switchRole} onLogout={onLogout} />
}

function AuthScreen({
  role,
  lang,
  setLang,
  insets,
  onAuthed,
  onBack,
}: {
  role: Role
  lang: Lang
  setLang: (l: Lang) => void
  insets: { top: number; bottom: number }
  onAuthed: (s: Session) => void
  onBack: () => void
}) {
  const t = makeT(lang)
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const grad = role === 'citizen' ? gradients.success : gradients.pinkv
  const accent = role === 'citizen' ? colors.cyan : colors.pink

  const submit = async () => {
    setErr('')
    setBusy(true)
    const res =
      mode === 'login'
        ? await login(email, password)
        : await signup(name, email, password, role)
    setBusy(false)
    if (res.ok) {
      const u = res.data.user
      if (u.role !== role) {
        setErr(role === 'citizen' ? 'This account is not a citizen account.' : 'This account is not an operator account.')
        return
      }
      H.success()
      onAuthed({ token: res.data.token, name: u.name, email: u.email, role: u.role, customer_id: u.customer_id })
    } else {
      H.warn()
      setErr(res.error === 'offline' ? t('auth_offline') : res.error)
    }
  }

  const fillDemo = () => {
    H.tap()
    setMode('login')
    setEmail(role === 'citizen' ? 'citizen@voltguard.al' : 'inspector@voltguard.al')
    setPassword('demo1234')
    setErr('')
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LinearGradient colors={gradients.hero} style={StyleSheet.absoluteFill} />
      <StatusBar style="dark" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 22, paddingTop: insets.top + 20, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity onPress={onBack} hitSlop={12} style={{ marginBottom: 18, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="chevron-left" size={16} color={colors.muted} />
            <Text style={{ color: colors.muted, fontWeight: '700' }}>{t('switch_role')}</Text>
          </TouchableOpacity>

          <View style={{ alignItems: 'center', marginBottom: 28 }}>
            <LinearGradient colors={grad} style={{ width: 70, height: 70, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
              <Icon name={role === 'citizen' ? 'home' : 'radio'} size={32} color="#ffffff" />
            </LinearGradient>
            <Text style={{ color: colors.text, fontSize: 26, fontWeight: '700' }}>
              {mode === 'login' ? t('welcome_back') : t('create_account')}
            </Text>
            <Text style={{ color: colors.muted, marginTop: 6, fontSize: 13 }}>
              {mode === 'login' ? t('login_sub') : t('signup_sub')} · {role === 'citizen' ? t('role_citizen') : t('role_inspector')}
            </Text>
          </View>

          <GlassCard glow={accent}>
            {mode === 'signup' && (
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={t('full_name')}
                placeholderTextColor={colors.muted2}
                style={styles.authInput}
              />
            )}
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder={t('email')}
              placeholderTextColor={colors.muted2}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={styles.authInput}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder={t('password')}
              placeholderTextColor={colors.muted2}
              secureTextEntry
              style={styles.authInput}
            />
            {err ? <Text style={{ color: colors.high, fontSize: 12.5, marginBottom: 10, fontWeight: '600' }}>{err}</Text> : null}
            <GlowButton
              label={busy ? '…' : mode === 'login' ? t('log_in') : t('sign_up')}
              onPress={submit}
              disabled={busy}
              colorsArr={grad}
            />
            <TouchableOpacity onPress={() => { H.tap(); setMode(mode === 'login' ? 'signup' : 'login'); setErr('') }} style={{ marginTop: 14, alignItems: 'center' }}>
              <Text style={{ color: accent, fontWeight: '700', fontSize: 13 }}>
                {mode === 'login' ? t('no_account') : t('have_account')}
              </Text>
            </TouchableOpacity>
          </GlassCard>

          <TouchableOpacity onPress={fillDemo} style={{ marginTop: 18, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
            <Icon name="zap" size={13} color={colors.muted2} />
            <Text style={{ color: colors.muted2, fontSize: 12.5 }}>{t('use_demo')}</Text>
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 26 }}>
            {(['en', 'sq'] as Lang[]).map((l) => (
              <TouchableOpacity
                key={l}
                onPress={() => setLang(l)}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 7,
                  borderRadius: 999,
                  backgroundColor: lang === l ? accent : 'rgba(255,255,255,0.7)',
                  borderWidth: 1,
                  borderColor: colors.glassBorder,
                }}
              >
                <Text style={{ color: lang === l ? '#ffffff' : colors.muted, fontWeight: '800', fontSize: 12 }}>
                  {l === 'en' ? 'English' : 'Shqip'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}

function RoleSelect({
  lang,
  setLang,
  insets,
  onPick,
}: {
  lang: Lang
  setLang: (l: Lang) => void
  insets: { top: number; bottom: number }
  onPick: (r: Role) => void
}) {
  const t = makeT(lang)
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LinearGradient colors={gradients.hero} style={StyleSheet.absoluteFill} />
      <StatusBar style="dark" />
      <View style={{ flex: 1, paddingTop: insets.top + 30, paddingHorizontal: 20, justifyContent: 'center', paddingBottom: 40 }}>
        <View style={{ alignItems: 'center', marginBottom: 36 }}>
          <LinearGradient colors={gradients.blue} style={{ width: 78, height: 78, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
            <Icon name="zap" size={38} color="#ffffff" />
          </LinearGradient>
          <Text style={{ color: colors.text, fontSize: 30, fontWeight: '700', letterSpacing: 0.5 }}>VoltGuard</Text>
          <Text style={{ color: colors.muted, marginTop: 6, fontSize: 14 }}>{t('choose_role')}</Text>
        </View>

        <FadeSlide delay={80}>
          <TouchableOpacity activeOpacity={0.85} onPress={() => onPick('citizen')}>
            <GlassCard glow={colors.cyan}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <LinearGradient colors={gradients.success} style={styles.roleIcon}><Icon name="home" size={28} color="#ffffff" /></LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 19, fontWeight: '800' }}>{t('role_citizen')}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12.5, marginTop: 4, lineHeight: 17 }}>{t('role_citizen_desc')}</Text>
                </View>
                <Icon name="arrow-right" size={20} color={colors.accent} />
              </View>
            </GlassCard>
          </TouchableOpacity>
        </FadeSlide>

        <View style={{ height: 16 }} />

        <FadeSlide delay={160}>
          <TouchableOpacity activeOpacity={0.85} onPress={() => onPick('inspector')}>
            <GlassCard glow={colors.pink}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <LinearGradient colors={gradients.pinkv} style={styles.roleIcon}><Icon name="radio" size={28} color="#ffffff" /></LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 19, fontWeight: '800' }}>{t('role_inspector')}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12.5, marginTop: 4, lineHeight: 17 }}>{t('role_inspector_desc')}</Text>
                </View>
                <Icon name="arrow-right" size={20} color={colors.pink} />
              </View>
            </GlassCard>
          </TouchableOpacity>
        </FadeSlide>

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 36 }}>
          {(['en', 'sq'] as Lang[]).map((l) => (
            <TouchableOpacity
              key={l}
              onPress={() => setLang(l)}
              style={{
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: lang === l ? colors.cyan : 'rgba(255,255,255,0.7)',
                borderWidth: 1,
                borderColor: colors.glassBorder,
              }}
            >
              <Text style={{ color: lang === l ? '#ffffff' : colors.muted, fontWeight: '800', fontSize: 12 }}>
                {l === 'en' ? 'English' : 'Shqip'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  )
}

function Main({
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
  const t = makeT(lang)

  const [tab, setTab] = useState<Tab>('cases')
  const [cases, setCases] = useState<Case[]>([])
  const [source, setSource] = useState<'live' | 'cached' | 'seed'>('seed')
  const [online, setOnline] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [selected, setSelected] = useState<Case | null>(null)
  const [inspecting, setInspecting] = useState<Case | null>(null)
  const [route, setRoute] = useState<{ total_km: number; stops: any[] }>({ total_km: 0, stops: [] })
  const [queueLen, setQueueLen] = useState(0)
  const [stats, setStats] = useState<StatsInfo | null>(null)
  const [clusters, setClusters] = useState<ClusterInfo[]>([])
  const [regions, setRegions] = useState<RegionInfo[]>([])
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set())
  const [inspected, setInspected] = useState<Set<string>>(new Set())
  const [showSettings, setShowSettings] = useState(false)

  const reloadLocal = useCallback(async () => {
    setBookmarks(await getBookmarks())
    setInspected(await getInspected())
  }, [])

  const onToggleBookmark = useCallback(
    async (id: string) => {
      H.tap()
      await toggleBookmark(id)
      setBookmarks(await getBookmarks())
    },
    [],
  )

  const refresh = useCallback(async () => {
    const [cz, on, r, q, st, cl, rg] = await Promise.all([
      loadCases(),
      isOnline(),
      loadRoute(),
      getQueue(),
      loadStats(),
      loadClusters(),
      loadRegions(),
    ])
    setCases(cz.cases)
    setSource(cz.source)
    setOnline(on)
    setRoute(r)
    setQueueLen(q.length)
    setStats(st)
    setClusters(cl)
    setRegions(rg)
    await reloadLocal()
    setLoading(false)
  }, [reloadLocal])

  useEffect(() => {
    initApiBase().then(() => refresh())
  }, [refresh])

  const onRefresh = async () => {
    setRefreshing(true)
    await refresh()
    setRefreshing(false)
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LinearGradient colors={gradients.app} style={StyleSheet.absoluteFill} />
      <StatusBar style="dark" />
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
        ) : loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.cyan} size="large" />
            <Text style={{ color: colors.muted, marginTop: 14, letterSpacing: 2 }}>
              VOLTGUARD
            </Text>
          </View>
        ) : (
          <>
            {inspecting ? (
              <InspectionForm
                t={t}
                c={inspecting}
                online={online}
                onDone={async () => {
                  setInspecting(null)
                  await refresh()
                }}
                onCancel={() => setInspecting(null)}
              />
            ) : selected ? (
              <CaseDetail
                t={t}
                c={selected}
                bookmarked={bookmarks.has(selected.id)}
                inspected={inspected.has(selected.id)}
                onToggleBookmark={() => onToggleBookmark(selected.id)}
                onBack={() => setSelected(null)}
                onInspect={() => {
                  H.tap()
                  setInspecting(selected)
                  setSelected(null)
                }}
              />
            ) : tab === 'cases' ? (
              <CaseList
                t={t}
                lang={lang}
                setLang={setLang}
                cases={cases}
                online={online}
                source={source}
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
            ) : tab === 'map' ? (
              <MapScreen t={t} cases={cases} onSelect={setSelected} />
            ) : tab === 'insights' ? (
              <InsightsScreen t={t} stats={stats} clusters={clusters} regions={regions} />
            ) : tab === 'route' ? (
              <RouteScreen t={t} route={route} onSelect={setSelected} cases={cases} />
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
  cases,
  online,
  source,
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
  cases: Case[]
  online: boolean
  source: string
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

  const high = cases.filter((c) => c.risk_score >= 55).length
  const critical = cases.filter((c) => c.risk_score >= 75).length

  const filtered = cases.filter((c) => {
    if (savedOnly && !bookmarks.has(c.id)) return false
    if (bandFilter !== 'all' && bandFor(c.risk_score) !== bandFilter) return false
    if (segFilter !== 'all' && c.segment !== segFilter) return false
    if (query) {
      const q = query.toLowerCase()
      if (
        !c.name.toLowerCase().includes(q) &&
        !c.id.toLowerCase().includes(q) &&
        !c.district.toLowerCase().includes(q)
      )
        return false
    }
    return true
  })

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 110 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.cyan} />}
    >
      {/* 3D hero */}
      <View style={styles.hero}>
        <Grid3D total={48} highCount={Math.max(6, high)} />
        <LinearGradient
          colors={['transparent', 'rgba(232,241,236,0.5)', colors.bg]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={styles.heroTop} pointerEvents="box-none">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <LinearGradient colors={gradients.blue} style={styles.logo}>
              <Icon name="zap" size={20} color="#ffffff" />
            </LinearGradient>
            <View>
              <Text style={styles.brand}>{t('app_name')}</Text>
              <Text style={styles.brandSub}>{t('tagline')}</Text>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pill
                label={online ? t('online') : t('offline')}
                color={online ? colors.low : colors.muted2}
              />
              <TouchableOpacity onPress={onOpenSettings} style={styles.gearBtn}>
                <Icon name="settings" size={16} color={colors.text} />
              </TouchableOpacity>
            </View>
            <View style={styles.langToggle}>
              {(['en', 'sq'] as Lang[]).map((l) => (
                <TouchableOpacity
                  key={l}
                  onPress={() => setLang(l)}
                  style={[styles.langBtn, lang === l && styles.langBtnActive]}
                >
                  <Text style={{ color: lang === l ? '#ffffff' : colors.muted, fontSize: 11, fontWeight: '800' }}>
                    {l.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
        <View style={styles.heroCaption} pointerEvents="none">
          <Text style={styles.heroTitle}>{t('grid_live')}</Text>
          <Text style={styles.heroSub}>
            {cases.length} {t('nodes')} · {t(source === 'live' ? 'live' : 'cached')}
          </Text>
        </View>
      </View>

      {/* KPI row */}
      <View style={styles.kpiRow}>
        <KpiChip delay={60} label={t('cases')} value={cases.length} grad={gradients.blue} />
        <KpiChip delay={140} label={t('high')} value={high} grad={gradients.danger} />
        <KpiChip delay={220} label={t('critical')} value={critical} grad={gradients.violet} />
      </View>

      {/* Search + filters */}
      <FadeSlide delay={260} style={{ paddingHorizontal: 16, marginTop: 16 }}>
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
      </FadeSlide>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, marginTop: 12 }}
      >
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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, marginTop: 8 }}
      >
        {(['all', 'residential', 'commercial', 'industrial'] as const).map((s) => (
          <Chip
            key={s}
            label={t(s === 'all' ? 'all' : (s as Key))}
            active={segFilter === s}
            onPress={() => setSegFilter(s)}
            grad={gradients.violet}
          />
        ))}
        <Chip
          icon="bookmark"
          label={t('saved')}
          active={savedOnly}
          onPress={() => setSavedOnly((v) => !v)}
          grad={gradients.lime}
        />
      </ScrollView>

      <View style={{ paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <Text style={styles.sectionTitle}>{t('flagged_cases')}</Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>
          {filtered.length} {t('results')}
        </Text>
      </View>

      {filtered.length === 0 && (
        <Text style={{ color: colors.muted, paddingHorizontal: 16, marginTop: 16 }}>
          {t('no_results')}
        </Text>
      )}

      {filtered.map((c, i) => {
        const band = bandFor(c.risk_score)
        const [g0] = bandGradient[band]
        return (
          <FadeSlide key={c.id} delay={Math.min(120 + i * 60, 600)} style={{ paddingHorizontal: 16, marginTop: 12 }}>
            <Pressable onPress={() => onSelect(c)}>
              <GlassCard glow={g0}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <LinearGradient colors={bandGradient[band]} style={styles.scoreBubble}>
                    <Text style={styles.scoreBubbleText}>{Math.round(c.risk_score)}</Text>
                  </LinearGradient>
                  <View style={{ flex: 1, marginLeft: 14 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.caseName}>{c.name}</Text>
                      {inspected.has(c.id) && (
                        <Icon name="check" size={13} color={colors.low} />
                      )}
                    </View>
                    <Text style={styles.caseMeta}>
                      {c.id} · {c.district}
                    </Text>
                    <Text style={[styles.caseMeta, { color: g0, marginTop: 3 }]}>
                      {c.primary_factor}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 8 }}>
                    <TouchableOpacity onPress={() => onToggleBookmark(c.id)} hitSlop={10}>
                      <Icon name="bookmark" size={18} color={bookmarks.has(c.id) ? colors.lime : colors.muted2} />
                    </TouchableOpacity>
                    <Pill label={t(band as Key)} color={bandColor[band]} />
                  </View>
                </View>
              </GlassCard>
            </Pressable>
          </FadeSlide>
        )
      })}
    </ScrollView>
  )
}

function KpiChip({
  label,
  value,
  grad,
  delay,
}: {
  label: string
  value: number
  grad: readonly [string, string]
  delay: number
}) {
  return (
    <FadeSlide delay={delay} style={{ flex: 1 }}>
      <GlassCard glow={grad[0]} style={{ flex: 1 }}>
        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600' }}>{label}</Text>
        <CountUp
          value={value}
          style={{
            color: grad[0],
            fontSize: 30,
            fontWeight: '700',
            marginTop: 4,
          }}
        />
      </GlassCard>
    </FadeSlide>
  )
}

// ----------------------------------------------------------------- CASE DETAIL
function CaseDetail({
  t,
  c,
  bookmarked,
  inspected,
  onToggleBookmark,
  onBack,
  onInspect,
}: {
  t: (k: Key) => string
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

  const navigate = () => {
    H.tap()
    const url = `https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lon}#map=17/${c.lat}/${c.lon}`
    Linking.openURL(url).catch(() => {})
  }
  const share = async () => {
    H.tap()
    try {
      await Share.share({
        message:
          `VoltGuard — ${t('case_report')}\n` +
          `${c.name} (${c.id})\n${c.district} · ${c.segment}\n` +
          `${t('risk')}: ${Math.round(c.risk_score)}/100 (${t(band as Key)})\n` +
          `${t('fraud_prob')}: ${(c.fraud_probability * 100).toFixed(0)}%\n` +
          `${c.primary_factor}`,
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
        <GlassCard glow={g0}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <RiskRing score={c.risk_score} size={118} />
            <View style={{ flex: 1, marginLeft: 16 }}>
              <Text style={styles.caseName}>{c.name}</Text>
              <Text style={styles.caseMeta}>{c.id}</Text>
              <Text style={styles.caseMeta}>
                {c.district} · {c.segment}
              </Text>
              <View style={{ marginTop: 8, flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <Pill label={t(band as Key)} color={bandColor[band]} />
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

      <FadeSlide delay={120}>
        <GlassCard glow={colors.accent}>
          <Text style={styles.cardTitle}>{t('consumption')}</Text>
          <Sparkline data={c.timeseries.length ? c.timeseries : [1, 1, 1]} height={70} />
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={200}>
        <GlassCard glow={colors.high}>
          <Text style={styles.cardTitle}>{t('why_flagged')}</Text>
          {c.factors.map((f, i) => (
            <View key={f.feature} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.text, fontSize: 13 }}>{f.label}</Text>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                  {(f.contribution * 100).toFixed(0)}%
                </Text>
              </View>
              <AnimatedBar value={f.contribution} delay={300 + i * 120} />
            </View>
          ))}
          <Detail label={t('fraud_prob')} value={`${(c.fraud_probability * 100).toFixed(0)}%`} />
          <Detail label={t('feeder')} value={c.feeder_id} />
          <Detail label={t('contract')} value={`${c.contract_kw} kW`} last />
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={250}>
        <GlassCard glow={colors.violet}>
          <Text style={styles.cardTitle}>{t('location')}</Text>
          <GeoMap cases={[c]} width={width - 64} height={150} onSelect={() => {}} />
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
  onDone,
  onCancel,
}: {
  t: (k: Key) => string
  c: Case
  online: boolean
  onDone: () => void
  onCancel: () => void
}) {
  const [outcome, setOutcome] = useState<'confirmed' | 'cleared' | null>(null)
  const [notes, setNotes] = useState('')
  const [photos, setPhotos] = useState(0)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const fade = useRef(new Animated.Value(0)).current

  const save = async () => {
    if (!outcome) return
    setBusy(true)
    const item: QueuedInspection = {
      customer_id: c.id,
      customer_name: c.name,
      outcome,
      notes,
      photos,
      created_at: new Date().toISOString(),
    }
    const syncedNow = await enqueue(item)
    await markInspected(c.id)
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
      <Text style={styles.sectionTitle}>
        {t('inspection')} · {c.name}
      </Text>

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

      <FadeSlide delay={120}>
        <GlassCard glow={colors.accent}>
          <Text style={styles.cardTitle}>{t('notes')}</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="…"
            placeholderTextColor={colors.muted2}
            style={styles.input}
          />
          <TouchableOpacity style={[styles.option, { marginTop: 10 }]} onPress={() => setPhotos((p) => p + 1)}>
            <Icon name="camera" size={17} color={colors.text} />
            <Text style={{ color: colors.text }}>
              {t('add_photo')}
              {photos > 0 ? `  ·  ${photos} ${t('photo_added')}` : ''}
            </Text>
          </TouchableOpacity>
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
function RouteScreen({
  t,
  route,
  cases,
  onSelect,
}: {
  t: (k: Key) => string
  route: { total_km: number; stops: any[] }
  cases: Case[]
  onSelect: (c: Case) => void
}) {
  const open = (id: string) => {
    const found = cases.find((c) => c.id === id)
    if (found) {
      H.tap()
      onSelect(found)
    }
  }
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }}>
      <Text style={[styles.sectionTitle, { marginTop: 6 }]}>{t('optimized_route')}</Text>
      <FadeSlide delay={40}>
        <GlassCard glow={colors.cyan}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: colors.muted }}>{t('total_distance')}</Text>
            <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 22 }}>
              {route.total_km} km
            </Text>
          </View>
        </GlassCard>
      </FadeSlide>
      {route.stops.map((s, i) => (
        <FadeSlide key={s.id} delay={100 + i * 70}>
          <Pressable onPress={() => open(s.id)}>
            <GlassCard glow={bandColor[bandFor(s.risk_score)]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <LinearGradient colors={gradients.blue} style={styles.orderDot}>
                  <Text style={{ color: '#ffffff', fontWeight: '700' }}>{s.order}</Text>
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={styles.caseName}>{s.name}</Text>
                  <Text style={styles.caseMeta}>{s.id}</Text>
                </View>
                <Text style={{ color: bandColor[bandFor(s.risk_score)], fontWeight: '700', fontSize: 18 }}>
                  {Math.round(s.risk_score)}
                </Text>
              </View>
            </GlassCard>
          </Pressable>
        </FadeSlide>
      ))}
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
  const pulse = useRef(new Animated.Value(1)).current

  useEffect(() => {
    getLastSync().then(setLast)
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
    await flushQueue()
    await onChange()
    setLast(await getLastSync())
    setBusy(false)
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }}>
      <Text style={[styles.sectionTitle, { marginTop: 6 }]}>{t('sync')}</Text>
      <FadeSlide delay={40}>
        <GlassCard glow={queueLen ? colors.high : colors.low}>
          <Animated.View style={{ alignItems: 'center', paddingVertical: 18, transform: [{ scale: pulse }] }}>
            <Text
              style={{
                fontSize: 56,
                fontWeight: '700',
                color: queueLen ? colors.high : colors.low,
              }}
            >
              {queueLen}
            </Text>
            <Text style={{ color: colors.muted, marginTop: 6 }}>
              {queueLen ? `${t('pending_sync')} (${t('records')})` : t('nothing_pending')}
            </Text>
          </Animated.View>
        </GlassCard>
      </FadeSlide>
      <FadeSlide delay={120}>
        <GlassCard glow={colors.accent}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.muted }}>{t('last_sync')}</Text>
            <Text style={{ color: colors.text }}>{last ? new Date(last).toLocaleString() : t('never')}</Text>
          </View>
        </GlassCard>
      </FadeSlide>
      <GlowButton label={t('sync_now')} onPress={sync} disabled={busy} colorsArr={gradients.blue} />
    </ScrollView>
  )
}

// ----------------------------------------------------------------- MAP
function MapScreen({
  t,
  cases,
  onSelect,
}: {
  t: (k: Key) => string
  cases: Case[]
  onSelect: (c: Case) => void
}) {
  const { width } = useWindowDimensions()
  const mapW = width - 32
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }}>
      <Text style={[styles.sectionTitle, { marginTop: 6 }]}>{t('risk_map')}</Text>
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: -6 }}>{t('tap_hotspot')}</Text>
      <FadeSlide delay={40}>
        <View style={{ shadowColor: '#16291f', shadowOpacity: 0.1, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 5 }}>
          <GeoMap cases={cases} width={mapW} height={mapW * 1.05} onSelect={onSelect} />
        </View>
      </FadeSlide>
      <FadeSlide delay={120}>
        <GlassCard glow={colors.accent}>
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
    </ScrollView>
  )
}

// ----------------------------------------------------------------- INSIGHTS
function InsightsScreen({
  t,
  stats,
  clusters,
  regions,
}: {
  t: (k: Key) => string
  stats: StatsInfo | null
  clusters: ClusterInfo[]
  regions: RegionInfo[]
}) {
  const [notifMsg, setNotifMsg] = useState('')
  const sendTest = async () => {
    const ok = await notifyAlert(t('alert_title'), t('alert_body'))
    setNotifMsg(ok ? '✓' : t('notif_off'))
    setTimeout(() => setNotifMsg(''), 2500)
  }
  if (!stats) return null
  const loss = (stats.estimated_annual_loss_all / 1_000_000).toFixed(1)
  const maxRegion = Math.max(...regions.map((r) => r.avg_risk), 1)

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }}>
      <Text style={[styles.sectionTitle, { marginTop: 6 }]}>{t('insights')}</Text>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <KpiChip delay={40} label={t('monitored')} value={stats.total_customers} grad={gradients.blue} />
        <KpiChip delay={100} label={t('open_alerts')} value={stats.open_alerts} grad={gradients.danger} />
        <KpiChip delay={160} label={t('high_risk')} value={stats.high_risk_count} grad={gradients.violet} />
      </View>

      <FadeSlide delay={200}>
        <GlassCard glow={colors.pink}>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{t('est_loss')}</Text>
          <Text style={{ color: colors.pink, fontSize: 32, fontWeight: '700', marginTop: 4 }}>
            {loss}M {stats.currency}
          </Text>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={260}>
        <GlassCard glow={colors.cyan}>
          <Text style={styles.cardTitle}>{t('model_perf')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            <Metric label={t('precision')} value={stats.metrics.precision} />
            <Metric label={t('recall')} value={stats.metrics.recall} />
            <Metric label={t('f1')} value={stats.metrics.f1} />
            <Metric label={t('auc')} value={stats.metrics.roc_auc} />
          </View>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={320}>
        <GlassCard glow={colors.violet}>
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

      <FadeSlide delay={380}>
        <GlassCard glow={colors.high}>
          <Text style={styles.cardTitle}>{t('regions_title')}</Text>
          {regions.slice(0, 7).map((r) => (
            <View key={r.district} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.text, fontSize: 13 }}>{r.district}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{Math.round(r.avg_risk)}</Text>
              </View>
              <View style={{ height: 7, backgroundColor: colors.bg3, borderRadius: 999, marginTop: 5, overflow: 'hidden' }}>
                <LinearGradient
                  colors={gradients.danger}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ height: '100%', width: `${(r.avg_risk / maxRegion) * 100}%`, borderRadius: 999 }}
                />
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

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ width: '50%', paddingVertical: 8 }}>
      <Text style={{ color: colors.muted, fontSize: 11 }}>{label}</Text>
      <Text style={{ color: colors.accent, fontSize: 24, fontWeight: '700' }}>
        {(value * 100).toFixed(1)}%
      </Text>
    </View>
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
    setMsg(t('cache_cleared'))
    setTimeout(() => setMsg(''), 2500)
    onSaved()
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
        <Text style={styles.sectionTitle}>{t('settings')}</Text>
        <TouchableOpacity onPress={onClose} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={{ color: colors.accent, fontWeight: '700' }}>{t('close')}</Text>
          <Icon name="x" size={16} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <FadeSlide delay={20}>
        <GlassCard glow={colors.cyan}>
          <Text style={styles.cardTitle}>{t('account')}</Text>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{session.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12.5, marginTop: 2 }}>{session.email}</Text>
          <Text style={{ color: colors.muted2, fontSize: 11.5, marginTop: 2 }}>
            {t('logged_in_as')} {session.role === 'citizen' ? t('role_citizen') : t('role_inspector')}
          </Text>
          <View style={{ marginTop: 12 }}>
            <GlowButton icon="log-out" label={t('logout')} onPress={() => { H.warn(); onLogout() }} colorsArr={gradients.danger} />
          </View>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={40}>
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
            style={[styles.input, { minHeight: 0 }]}
          />
          <View style={{ marginTop: 12 }}>
            <GlowButton label={testing ? '…' : t('test_save')} onPress={testSave} disabled={testing} colorsArr={gradients.blue} />
          </View>
          {result !== null && (
            <Text style={{ color: result ? colors.low : colors.high, fontSize: 13, marginTop: 10, fontWeight: '600' }}>
              {result ? t('connected') : t('not_connected')}
            </Text>
          )}
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={120}>
        <GlassCard glow={colors.violet}>
          <Text style={styles.cardTitle}>{t('language')}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(['en', 'sq'] as Lang[]).map((l) => (
              <Chip
                key={l}
                label={l === 'en' ? 'English' : 'Shqip'}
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
      </FadeSlide>

      <FadeSlide delay={200}>
        <GlassCard glow={colors.cyan}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="bell" size={16} color={colors.text} />
              <Text style={{ color: colors.text, fontWeight: '700' }}>{t('notifications')}</Text>
            </View>
            <Switch
              value={notif}
              onValueChange={toggleNotif}
              trackColor={{ true: colors.accent, false: colors.bg3 }}
              thumbColor="#fff"
            />
          </View>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={280}>
        <GlowButton icon="repeat" label={t('switch_role')} onPress={() => { H.tap(); onSwitchRole() }} colorsArr={gradients.violet} />
      </FadeSlide>

      <FadeSlide delay={320}>
        <GlowButton icon="trash-2" label={t('reset_cache')} onPress={clearCache} colorsArr={gradients.danger} />
      </FadeSlide>

      {msg ? <Text style={{ color: colors.muted, textAlign: 'center', fontSize: 12 }}>{msg}</Text> : null}

      <FadeSlide delay={340}>
        <GlassCard glow={colors.muted2}>
          <Text style={styles.cardTitle}>{t('about')}</Text>
          <Text style={{ color: colors.muted, fontSize: 12.5, lineHeight: 18 }}>{t('about_text')}</Text>
        </GlassCard>
      </FadeSlide>
    </ScrollView>
  )
}

// ----------------------------------------------------------------- TAB BAR
function TabBar({
  t,
  tab,
  setTab,
  queueLen,
}: {
  t: (k: Key) => string
  tab: Tab
  setTab: (x: Tab) => void
  queueLen: number
}) {
  const items: { key: Tab; icon: IconName }[] = [
    { key: 'cases', icon: 'grid' },
    { key: 'map', icon: 'map-pin' },
    { key: 'insights', icon: 'pie-chart' },
    { key: 'route', icon: 'navigation' },
    { key: 'sync', icon: 'refresh-cw' },
  ]
  return (
    <View style={styles.tabWrap}>
      <BlurView intensity={40} tint="light" style={styles.tabBar}>
        {items.map((it) => {
          const active = tab === it.key
          return (
            <TouchableOpacity key={it.key} style={styles.tab} onPress={() => setTab(it.key)} activeOpacity={0.8}>
              {active && (
                <LinearGradient colors={gradients.blue} style={styles.tabActiveGlow} />
              )}
              <Icon name={it.icon} size={20} color={active ? colors.accent : colors.muted2} />
              <Text style={{ fontSize: 10.5, color: active ? colors.accent : colors.muted2, fontWeight: '700' }}>
                {t(it.key)}
              </Text>
              {it.key === 'sync' && queueLen > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={{ color: '#ffffff', fontSize: 9, fontWeight: '700' }}>{queueLen}</Text>
                </View>
              )}
            </TouchableOpacity>
          )
        })}
      </BlurView>
    </View>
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
  roleIcon: { width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  authInput: {
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: colors.text,
    fontSize: 14,
    marginBottom: 12,
  },
  hero: { height: 320, position: 'relative' },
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
    shadowColor: colors.accent,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  brand: { color: colors.text, fontSize: 17, fontWeight: '700', letterSpacing: 0.3 },
  brandSub: { color: colors.muted, fontSize: 10.5, maxWidth: 150 },
  heroCaption: { position: 'absolute', bottom: 26, left: 18 },
  heroTitle: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  heroSub: { color: colors.muted, fontSize: 12, marginTop: 3, letterSpacing: 1 },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 9,
    padding: 3,
    gap: 3,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  langBtn: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6 },
  langBtnActive: { backgroundColor: colors.cyan },
  gearBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: -6 },
  sectionTitle: { color: colors.text, fontSize: 19, fontWeight: '700', marginTop: 18, letterSpacing: 0.2 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 14, paddingVertical: 11 },
  scoreBubble: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreBubbleText: { color: '#ffffff', fontWeight: '700', fontSize: 19 },
  caseName: { color: colors.text, fontSize: 16, fontWeight: '800' },
  caseMeta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '800', marginBottom: 12, letterSpacing: 0.2 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(22,42,36,0.08)',
  },
  input: {
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 18,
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
    borderColor: colors.glassBorder,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 18,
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
  tabWrap: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    shadowColor: '#16291f',
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  tab: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 2 },
  tabActiveGlow: {
    position: 'absolute',
    top: -12,
    width: 42,
    height: 4,
    borderRadius: 4,
  },
  tabBadge: {
    position: 'absolute',
    top: -6,
    right: '26%',
    backgroundColor: colors.high,
    borderRadius: 9,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
})
