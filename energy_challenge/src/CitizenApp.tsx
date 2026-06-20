import { useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import {
  citizenCompare,
  citizenMe,
  citizenSeries,
  createReport,
  getCachedOverview,
  listReports,
  SEED_OVERVIEW,
  type CitizenOverview,
  type Compare,
  type Report,
  type SeriesPoint,
} from './api'
import * as H from './haptics'
import { citizenCoach, timeGreeting } from './humanize'
import { makeT, type Key, type Lang } from './i18n'
import { useThemeSafe } from './ThemeContext'
import { colors, gradients, radius, shadow } from './theme'
import { ChartSkeleton, CountUp, FadeSlide, FloatingTabBar, GlassCard, GlowButton, Icon, type IconName, Pill, BrandPill, ScreenHeader } from './ui'
import type { PieSlice } from './EnergyPieChart'
import UsageBarChart from './UsageBarChart'
import type { Session } from './store'
import EvidenceCapture from './EvidenceCapture'
import { mediaForReportSubmit, type CapturedMedia, type GpsStamp } from './inspectionEvidence'
import ReportMediaGallery from './ReportMediaGallery'
import ImpactPitchPanel from './ImpactPitchPanel'

const EnergyPieChart = lazy(() => import('./EnergyPieChart'))

const AssistantChat = lazy(() => import('./AssistantChat'))
const ProfileScreen = lazy(() => import('./ProfileScreen'))
const EnergyCostCalculator = lazy(() => import('./EnergyCostCalculator'))

type CTab = 'home' | 'usage' | 'assistant' | 'report'

const PIE_SIZE = 260
const TARIFF = 14 // ALL per kWh, matches backend tariff

type CatKey = 'lighting' | 'appliances' | 'heating' | 'cooling' | 'suspicious'
interface CatMeta {
  key: CatKey
  color: string
  icon: IconName
  labelKey: Key
  devicesKey: Key
  rating: string
  tipKey: Key
}

function categories(): CatMeta[] {
  return [
    { key: 'lighting', color: '#34C77B', icon: 'sun', labelKey: 'cat_lighting', devicesKey: 'cat_lighting', rating: 'A+', tipKey: 'cat_lighting' },
    { key: 'appliances', color: '#F2C14E', icon: 'coffee', labelKey: 'cat_appliances', devicesKey: 'cat_appliances', rating: 'B', tipKey: 'cat_appliances' },
    { key: 'heating', color: '#F08A3C', icon: 'thermometer', labelKey: 'cat_heating', devicesKey: 'cat_heating', rating: 'C', tipKey: 'cat_heating' },
    { key: 'cooling', color: '#E5564B', icon: 'wind', labelKey: 'cat_cooling', devicesKey: 'cat_cooling', rating: 'C', tipKey: 'cat_cooling' },
    { key: 'suspicious', color: '#8E2A24', icon: 'alert-octagon', labelKey: 'cat_suspicious', devicesKey: 'cat_suspicious', rating: '!', tipKey: 'cat_suspicious' },
  ]
}

const CAT_LABELS: Record<CatKey, { en: { label: string; devices: string; tip: string }; sq: { label: string; devices: string; tip: string } }> = {
  lighting: {
    en: { label: 'Lighting', devices: 'LED bulbs, outdoor lights', tip: 'Switch remaining bulbs to LED to cut lighting cost up to 80%.' },
    sq: { label: 'Ndriçimi', devices: 'Llampa LED, ndriçim i jashtëm', tip: 'Kaloni në LED për të kursyer deri në 80% në ndriçim.' },
  },
  appliances: {
    en: { label: 'Appliances', devices: 'TV, washer, dishwasher, microwave', tip: 'Run heavy appliances during off-peak hours.' },
    sq: { label: 'Pajisjet', devices: 'TV, lavatriçe, enëlarëse, mikrovalë', tip: 'Përdor pajisjet e rënda në oraret me tarifë të ulët.' },
  },
  heating: {
    en: { label: 'Heating', devices: 'Boiler, radiators, water heater', tip: 'Lower heating by 1°C to save about 6% energy.' },
    sq: { label: 'Ngrohja', devices: 'Bojler, radiatorë, ngrohës uji', tip: 'Ul ngrohjen me 1°C — kursen ~6% energji.' },
  },
  cooling: {
    en: { label: 'Cooling & AC', devices: 'Air conditioning, fans, refrigeration', tip: 'Set AC to 24°C and clean filters monthly.' },
    sq: { label: 'Ftohja & kondicioneri', devices: 'Kondicioner, ventilatorë, frigorifer', tip: 'Vendos kondicionerin në 24°C dhe pastro filtrat çdo muaj.' },
  },
  suspicious: {
    en: { label: 'Suspicious draw', devices: 'Unusual background consumption', tip: 'Hidden draw detected — inspect wiring or report theft.' },
    sq: { label: 'Konsum i dyshimtë', devices: 'Konsum i pazakontë në sfond', tip: 'Konsum i fshehtë — kontrollo instalimin ose raporto vjedhjen.' },
  },
}

function catMeta(meta: CatMeta, lang: Lang): { label: string; devices: string; tip: string } {
  return CAT_LABELS[meta.key][lang]
}

interface BreakItem { meta: CatMeta & { label: string; devices: string; tip: string }; pct: number; kwh: number; cost: number }

type RiskBand = 'low' | 'medium' | 'high' | 'critical'

function riskBand(score: number): RiskBand {
  if (score >= 75) return 'critical'
  if (score >= 55) return 'high'
  if (score >= 30) return 'medium'
  return 'low'
}

/** Household mix (percent weights) calibrated to meter risk band — sums to 100. */
const RISK_PROFILES: Record<RiskBand, Record<CatKey, number>> = {
  low: { lighting: 14, appliances: 26, heating: 28, cooling: 27, suspicious: 5 },
  medium: { lighting: 12, appliances: 24, heating: 26, cooling: 24, suspicious: 14 },
  high: { lighting: 10, appliances: 22, heating: 23, cooling: 21, suspicious: 24 },
  critical: { lighting: 8, appliances: 18, heating: 20, cooling: 18, suspicious: 36 },
}

function breakdown(ov: CitizenOverview, lang: Lang): BreakItem[] {
  const cats = categories()
  const band = riskBand(ov.risk_score)
  const w: Record<CatKey, number> = { ...RISK_PROFILES[band] }

  // Suspicious slice tracks exact risk score (not flat 100%).
  w.suspicious = Math.round((4 + (ov.risk_score / 100) * 34) * 10) / 10
  if (band === 'low' && !ov.anomaly) w.suspicious = Math.min(w.suspicious, 7)
  if (band === 'critical') w.suspicious = Math.max(w.suspicious, 28)

  if (ov.change_pct > 15) {
    w.heating += 3
    w.cooling += 2
    w.lighting -= 2
  }
  if (ov.anomaly) {
    w.suspicious += 6
    w.appliances += 2
    w.lighting = Math.max(6, w.lighting - 2)
  }

  const total = Object.values(w).reduce((a, b) => a + b, 0)
  return cats.map((meta) => {
    const pct = w[meta.key] / total
    const kwh = pct * ov.month_kwh
    const copy = catMeta(meta, lang)
    return {
      meta: { ...meta, label: copy.label, devices: copy.devices, tip: copy.tip },
      pct,
      kwh,
      cost: kwh * TARIFF,
    }
  })
}


export default function CitizenApp({
  lang,
  setLang,
  insets,
  session,
  onSwitchRole,
  onLogout,
}: {
  lang: Lang
  setLang: (l: Lang) => void
  insets: { top: number; bottom: number }
  session: Session
  onSwitchRole: () => void
  onLogout: () => void
}) {
  const t = useMemo(() => makeT(lang), [lang])
  const { theme } = useThemeSafe()
  const [tab, setTab] = useState<CTab>('home')
  const [ov, setOv] = useState<CitizenOverview>(SEED_OVERVIEW)
  const [networkBusy, setNetworkBusy] = useState(false)
  const [showProfile, setShowProfile] = useState(false)

  const load = useCallback(async (showBusy = false) => {
    if (showBusy) setNetworkBusy(true)
    const live = await citizenMe(lang, session.customer_id ?? undefined)
    setOv(live)
    if (showBusy) setNetworkBusy(false)
    if (live.anomaly) {
      import('./notify').then(({ notifyAlert }) =>
        notifyAlert(t('usage_high'), `${live.name}: +${live.change_pct}% ${t('vs_last_month')}`),
      )
    }
  }, [t, lang, session.customer_id])

  useEffect(() => {
    getCachedOverview().then((cached) => {
      if (cached) setOv(cached)
    })
    const id = requestAnimationFrame(() => {
      void load()
    })
    return () => cancelAnimationFrame(id)
  }, [load])

  if (showProfile) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
        <LinearGradient colors={theme.gradients.citizen} style={StyleSheet.absoluteFill} />
        <Suspense fallback={<ActivityIndicator color={theme.colors.cyan} style={{ marginTop: 80 }} />}>
          <ProfileScreen
            lang={lang}
            setLang={setLang}
            session={session}
            ov={ov}
            insets={insets}
            onClose={() => setShowProfile(false)}
            onLogout={onLogout}
            onSwitchRole={onSwitchRole}
          />
        </Suspense>
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <LinearGradient colors={theme.gradients.citizen} style={StyleSheet.absoluteFill} />
      {networkBusy && (
        <View style={{ position: 'absolute', top: 52, alignSelf: 'center', zIndex: 20, backgroundColor: colors.surface, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: colors.border }}>
          <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '600' }}>{t('syncing')}</Text>
        </View>
      )}
      <View style={[styles.app, { paddingTop: insets.top }]}>
        {tab === 'home' ? (
          <HomeScreen t={t} lang={lang} setLang={setLang} ov={ov} userName={session.name} onSwitchRole={onSwitchRole} onLogout={onLogout} go={setTab} onProfile={() => { H.tap(); setShowProfile(true) }} />
        ) : tab === 'usage' ? (
          <UsageScreen t={t} lang={lang} ov={ov} />
        ) : tab === 'assistant' ? (
          <View style={{ flex: 1 }}>
            <Suspense fallback={<ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />}>
              <AssistantChat
                lang={lang}
                ov={ov}
                userName={session.name}
                placeholder={t('ask_anything')}
                bottomInset={insets.bottom + 96}
              />
            </Suspense>
          </View>
        ) : (
          <ReportScreen t={t} ov={ov} lang={lang} />
        )}
        <CTabBar t={t} tab={tab} setTab={(x) => { H.tap(); setTab(x) }} />
      </View>
    </View>
  )
}

// ------------------------------------------------------------------- HOME
function HomeScreen({
  t,
  lang,
  setLang,
  ov,
  userName,
  onSwitchRole,
  onLogout,
  go,
  onProfile,
}: {
  t: (k: Key) => string
  lang: Lang
  setLang: (l: Lang) => void
  ov: CitizenOverview
  userName: string
  onSwitchRole: () => void
  onLogout: () => void
  go: (tab: CTab) => void
  onProfile: () => void
}) {
  const sq = lang === 'sq'
  const bd = useMemo(() => breakdown(ov, lang), [ov, lang])
  const slices: PieSlice[] = useMemo(() => bd.map((b) => ({ key: b.meta.key, color: b.meta.color, pct: b.pct })), [bd])
  const [selected, setSelected] = useState<string | null>(null)
  const sel = selected ? bd.find((b) => b.meta.key === selected) ?? null : null

  // Summary insights derived from the breakdown.
  const highest = bd.reduce((a, b) => (b.kwh > a.kwh ? b : a), bd[0])
  const efficient = bd[0] // green / low-power
  const alertItem = bd.find((b) => b.meta.key === 'suspicious')!
  const savings = Math.round(alertItem.cost + bd.find((b) => b.meta.key === 'cooling')!.cost * 0.15)

  const pulse = useRef(new Animated.Value(1)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.16, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [pulse])

  const pick = (k: string) => { H.tap(); setSelected((cur) => (cur === k ? null : k)) }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <BrandPill label="VoltGuard Citizen" icon="zap" grad={gradients.success} />
          <Text style={[styles.hello, { marginTop: 10 }]}>
            {timeGreeting(lang)}, {(userName || ov.name).split(' ')[0]}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
            <Icon name="map-pin" size={12} color={colors.muted} />
            <Text style={styles.headerSub}>{ov.district}</Text>
            {ov.anomaly && (
              <View style={styles.anomalyPill}>
                <Icon name="alert-circle" size={10} color={colors.high} />
                <Text style={{ color: colors.high, fontSize: 10, fontWeight: '800' }}>+{ov.change_pct}%</Text>
              </View>
            )}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TouchableOpacity onPress={onProfile} style={styles.gearBtn}>
            <Icon name="user" size={16} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.langToggle}>
            {(['en', 'sq'] as Lang[]).map((l) => (
              <TouchableOpacity key={l} onPress={() => setLang(l)} style={[styles.langBtn, lang === l && styles.langBtnActive]}>
                <Text style={{ color: lang === l ? '#ffffff' : colors.muted, fontSize: 11, fontWeight: '800' }}>{l.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity onPress={onSwitchRole} style={styles.gearBtn}>
            <Icon name="repeat" size={16} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => { H.warn(); onLogout() }} style={styles.gearBtn}>
            <Icon name="log-out" size={16} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Hero: predicted bill + live power (decluttered) */}
      <FadeSlide delay={40} style={{ paddingHorizontal: 16 }}>
        <GlassCard glow={colors.accent} glass>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={styles.cardLabel}>{t('predicted_bill')}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 6 }}>
                <CountUp value={ov.predicted_bill} style={styles.bigNum} />
                <Text style={{ color: colors.muted, fontSize: 16, marginBottom: 6 }}>{ov.currency}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                <Text style={{ color: ov.change_pct >= 0 ? colors.high : colors.low, fontWeight: '800' }}>
                  {ov.change_pct >= 0 ? '▲' : '▼'} {Math.abs(ov.change_pct)}%
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{t('vs_last_month')}</Text>
              </View>
            </View>
            <View style={{ alignItems: 'center', gap: 6 }}>
              <Animated.View style={{ transform: [{ scale: pulse }] }}>
                <LinearGradient colors={gradients.success} style={styles.liveOrb}>
                  <Icon name="zap" size={24} color="#ffffff" />
                </LinearGradient>
              </Animated.View>
              <Text style={{ color: colors.muted, fontSize: 11 }}>
                <Text style={{ color: colors.text, fontWeight: '800' }}>{ov.live_kw.toFixed(2)}</Text> kW {t('live_now').toLowerCase()}
              </Text>
            </View>
          </View>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={80} style={{ paddingHorizontal: 16, marginTop: 10 }}>
        <GlassCard glow={ov.anomaly ? colors.high : colors.cyan} glass>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Icon name="message-circle" size={16} color={colors.accent} />
          <Text style={styles.cardTitle}>{t('personal_coach')}</Text>
          </View>
          <Text style={{ color: colors.text, fontSize: 14, lineHeight: 21 }}>
            {citizenCoach(lang, userName || ov.name, ov)}
          </Text>
          {ov.anomaly && (
            <TouchableOpacity
              onPress={() => { H.tap(); go('assistant') }}
              style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}
            >
              <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 13 }}>
                {t('ask_assistant_cta')}
              </Text>
            </TouchableOpacity>
          )}
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={100} style={{ paddingHorizontal: 16, marginTop: 10 }}>
        <ImpactPitchPanel lang={lang} compact accent={colors.green} />
      </FadeSlide>

      {/* Energy breakdown pie */}
      <FadeSlide delay={120} style={{ paddingHorizontal: 16, marginTop: 14 }}>
        <GlassCard pad={18} glass glow={colors.accent} style={styles.pieCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{t('energy_breakdown')}</Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: -6 }}>
                {t('energy_breakdown_hint')}
              </Text>
            </View>
            <View style={[styles.riskChip, { borderColor: riskChipColor(ov.risk_score) + '55', backgroundColor: riskChipColor(ov.risk_score) + '14' }]}>
              <Text style={{ color: riskChipColor(ov.risk_score), fontSize: 10, fontWeight: '800' }}>
                {sq ? 'RREZIKU' : 'RISK'} {Math.round(ov.risk_score)}
              </Text>
            </View>
          </View>

          <View style={styles.pieStage}>
            <View style={styles.pieChartBox}>
              <View style={styles.pieGlow} pointerEvents="none" />
              <Suspense fallback={<ChartSkeleton height={PIE_SIZE} radius={20} />}>
                <EnergyPieChart slices={slices} selected={selected} onSelect={pick} size={PIE_SIZE} />
              </Suspense>
              <PiePctLabels bd={bd} size={PIE_SIZE} />
              <View pointerEvents="none" style={styles.pieCenter}>
                {sel ? (
                  <>
                    <Text style={{ color: sel.meta.color, fontSize: 32, fontWeight: '800' }}>{Math.round(sel.pct * 100)}%</Text>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', textAlign: 'center' }}>{sel.meta.label}</Text>
                  </>
                ) : (
                  <>
                    <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800' }}>{Math.round(ov.month_kwh)}</Text>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600' }}>kWh · {sq ? 'këtë muaj' : 'this month'}</Text>
                  </>
                )}
              </View>
            </View>
          </View>

          {/* legend */}
          <View style={{ marginTop: 4 }}>
            {bd.map((b) => {
              const active = selected === b.meta.key
              return (
                <TouchableOpacity key={b.meta.key} onPress={() => pick(b.meta.key)} activeOpacity={0.7}
                  style={[styles.legendRow, active && { backgroundColor: b.meta.color + '14' }]}>
                  <View style={[styles.legendDot, { backgroundColor: b.meta.color }]}>
                    <Icon name={b.meta.icon} size={12} color="#ffffff" />
                  </View>
                  <Text style={{ flex: 1, color: colors.text, fontWeight: active ? '800' : '600', fontSize: 13 }}>{b.meta.label}</Text>
                  <Text style={{ color: b.meta.color, fontWeight: '800', fontSize: 13, width: 40, textAlign: 'right' }}>{Math.round(b.pct * 100)}%</Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </GlassCard>
      </FadeSlide>

      {/* Detail panel for the selected slice */}
      {sel && (
        <FadeSlide key={sel.meta.key} delay={0} style={{ paddingHorizontal: 16, marginTop: 12 }}>
          <GlassCard style={{ borderColor: sel.meta.color + '55', borderWidth: 1.5 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <LinearGradient colors={[sel.meta.color, sel.meta.color + 'CC']} style={styles.detailIcon}>
                <Icon name={sel.meta.icon} size={22} color="#ffffff" />
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>{sel.meta.label}</Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 1 }}>{sel.meta.devices}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelected(null)} style={styles.gearBtn}>
                <Icon name="x" size={16} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.detailGrid}>
              <DetailStat label={sq ? 'Konsumi mujor' : 'Monthly use'} value={`${Math.round(sel.kwh)} kWh`} />
              <DetailStat label={sq ? 'Kosto e vlerësuar' : 'Est. cost'} value={`${Math.round(sel.cost)} ${ov.currency}`} />
              <DetailStat label={sq ? 'Efikasiteti' : 'Efficiency'} value={sel.meta.rating} color={sel.meta.color} />
            </View>

            <View style={[styles.tipBox, { backgroundColor: sel.meta.color + '12' }]}>
              <Icon name="info" size={15} color={sel.meta.color} />
              <Text style={{ flex: 1, color: colors.text, fontSize: 12.5, lineHeight: 18 }}>{sel.meta.tip}</Text>
            </View>

            {sel.meta.key === 'suspicious' && (
              <TouchableOpacity onPress={() => { H.warn(); go('report') }} style={[styles.alertCta, { backgroundColor: sel.meta.color }]}>
                <Icon name="alert-triangle" size={15} color="#ffffff" />
                <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 13 }}>{t('report_theft')}</Text>
              </TouchableOpacity>
            )}
          </GlassCard>
        </FadeSlide>
      )}

      {/* Summary insights */}
      <FadeSlide delay={200} style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <SummaryCard icon="award" tint={efficient.meta.color} label={sq ? 'Më efikase' : 'Most efficient'} value={efficient.meta.label} />
          <SummaryCard icon="trending-up" tint={highest.meta.color} label={sq ? 'Më konsumues' : 'Highest use'} value={highest.meta.label} />
        </View>
        <View style={{ marginTop: 10 }}>
          <SummaryCard wide icon="dollar-sign" tint={colors.low} label={sq ? 'Kursim i mundshëm në muaj' : 'Potential monthly savings'} value={`${savings} ${ov.currency}`} />
        </View>
      </FadeSlide>

      <FadeSlide delay={240} style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <TouchableOpacity onPress={() => { H.tap(); go('usage') }} activeOpacity={0.85}>
          <LinearGradient colors={['#0E8C7F22', '#0E8C7F08']} style={styles.calcBanner}>
            <View style={styles.calcBannerIcon}>
              <Icon name="dollar-sign" size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
                {t('cost_calculator')}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                {t('cost_calculator_sub')}
              </Text>
            </View>
            <Icon name="chevron-right" size={20} color={colors.muted} />
          </LinearGradient>
        </TouchableOpacity>
      </FadeSlide>

      <FadeSlide delay={280} style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <GlowButton icon="alert-triangle" label={t('report_theft')} onPress={() => { H.tap(); go('report') }} colorsArr={gradients.danger} />
      </FadeSlide>
    </ScrollView>
  )
}

function riskChipColor(score: number): string {
  if (score >= 75) return colors.critical
  if (score >= 55) return colors.high
  if (score >= 30) return colors.medium
  return colors.low
}

function DetailStat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600' }}>{label}</Text>
      <Text style={{ color: color ?? colors.text, fontSize: 17, fontWeight: '800', marginTop: 3 }}>{value}</Text>
    </View>
  )
}

/** Percentage badges positioned around the pie (same coordinate space as chart). */
function PiePctLabels({ bd, size = PIE_SIZE }: { bd: BreakItem[]; size?: number }) {
  const cx = size / 2
  const cy = size / 2
  const r = size * 0.41
  let a = -Math.PI / 2
  const labels = bd
    .map((b) => {
      const span = b.pct * Math.PI * 2
      const mid = a + span / 2
      a += span
      if (b.pct < 0.06) return null
      return {
        key: b.meta.key,
        x: cx + Math.cos(mid) * r,
        y: cy + Math.sin(mid) * r,
        pct: Math.round(b.pct * 100),
        color: b.meta.color,
      }
    })
    .filter(Boolean) as { key: string; x: number; y: number; pct: number; color: string }[]

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {labels.map((l) => (
        <View
          key={l.key}
          style={[
            styles.pctBadge,
            {
              left: l.x - 20,
              top: l.y - 12,
              backgroundColor: l.color + 'EE',
              shadowColor: l.color,
            },
          ]}
        >
          <Text style={styles.pctBadgeText}>{l.pct}%</Text>
        </View>
      ))}
    </View>
  )
}

function SummaryCard({ icon, tint, label, value, wide }: { icon: IconName; tint: string; label: string; value: string; wide?: boolean }) {
  return (
    <GlassCard style={{ flex: 1 }} pad={14}>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'flex-start', gap: wide ? 12 : 8 }}>
        <View style={[styles.summaryIcon, { backgroundColor: tint + '1A' }]}>
          <Icon name={icon} size={18} color={tint} />
        </View>
        <View style={{ flex: wide ? 1 : undefined }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600' }}>{label}</Text>
          <Text style={{ color: colors.text, fontSize: wide ? 20 : 14, fontWeight: '800', marginTop: 2 }}>{value}</Text>
        </View>
      </View>
    </GlassCard>
  )
}

// ------------------------------------------------------------------- USAGE
function UsageScreen({ t, lang, ov }: { t: (k: Key) => string; lang: Lang; ov: CitizenOverview }) {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('weekly')
  const [data, setData] = useState<SeriesPoint[]>([])
  const [cmp, setCmp] = useState<Compare | null>(null)

  useEffect(() => {
    citizenSeries(ov.customer_id, period).then(setData)
  }, [period, ov.customer_id])
  useEffect(() => {
    citizenCompare(ov.customer_id).then(setCmp)
  }, [ov.customer_id])

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }}>
      <ScreenHeader title={t('c_usage')} subtitle={lang === 'sq' ? 'Konsumi dhe kalkulatori i kostos' : 'Usage trends & cost calculator'} />

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((p) => (
          <Pressable key={p} onPress={() => { H.tap(); setPeriod(p) }} style={{ flex: 1 }}>
            {period === p ? (
              <LinearGradient colors={gradients.blue} style={styles.periodBtn}>
                <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>{t(p)}</Text>
              </LinearGradient>
            ) : (
              <View style={[styles.periodBtn, styles.periodIdle]}>
                <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>{t(p)}</Text>
              </View>
            )}
          </Pressable>
        ))}
      </View>

      <FadeSlide delay={40}>
        <GlassCard glow={colors.accent} glass>
          <UsageBarChart data={data} />
        </GlassCard>
      </FadeSlide>

      {cmp && (
        <FadeSlide delay={120}>
          <GlassCard glow={colors.violet} glass>
            <Text style={styles.cardTitle}>{t('current')} vs {t('previous')}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
              <View>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{t('current')}</Text>
                <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700' }}>{cmp.current_kwh} kWh</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{Math.round(cmp.current_bill)} {cmp.currency}</Text>
              </View>
              <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: cmp.change_pct >= 0 ? colors.high : colors.low, fontSize: 24, fontWeight: '700' }}>
                  {cmp.change_pct >= 0 ? '▲' : '▼'} {Math.abs(cmp.change_pct)}%
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{t('previous')}</Text>
                <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700' }}>{cmp.previous_kwh} kWh</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{Math.round(cmp.previous_bill)} {cmp.currency}</Text>
              </View>
            </View>
          </GlassCard>
        </FadeSlide>
      )}

      <FadeSlide delay={180}>
        <Suspense fallback={<ActivityIndicator color={colors.accent} style={{ marginVertical: 24 }} />}>
          <EnergyCostCalculator lang={lang} defaultPrice={TARIFF} currency={ov.currency} />
        </Suspense>
      </FadeSlide>
    </ScrollView>
  )
}

// ------------------------------------------------------------------- REPORT
const STATUS_COLOR: Record<string, string> = {
  new: colors.accent,
  investigating: colors.medium,
  resolved: colors.low,
}

function ReportScreen({ t, ov, lang }: { t: (k: Key) => string; ov: CitizenOverview; lang: Lang }) {
  const sq = lang === 'sq'
  const [type, setType] = useState<string | null>(null)
  const [desc, setDesc] = useState('')
  const [media, setMedia] = useState<CapturedMedia[]>([])
  const [gps, setGps] = useState<GpsStamp | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [reports, setReports] = useState<Report[]>([])

  const refresh = useCallback(() => listReports().then(setReports), [])
  useEffect(() => {
    refresh()
  }, [refresh])

  const submit = async () => {
    if (!type) return
    setBusy(true)
    const mediaPayload = await mediaForReportSubmit(media)
    const created = await createReport({
      type,
      description: desc,
      customer_id: ov.customer_id,
      district: ov.district,
      media: mediaPayload,
    })
    H.success()
    setMsg(created?.id.startsWith('RPT-OFF') ? t('report_saved_offline') : t('report_submitted'))
    setType(null)
    setDesc('')
    setMedia([])
    setGps(null)
    setBusy(false)
    refresh()
    setTimeout(() => setMsg(''), 3000)
  }

  const types: [string, Key][] = [
    ['tampering', 'rt_tampering'],
    ['illegal_connection', 'rt_illegal'],
    ['bypass', 'rt_bypass'],
    ['other', 'rt_other'],
  ]

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }}>
      <ScreenHeader title={t('report_theft')} subtitle={t('anonymous_note')} />

      <FadeSlide delay={40}>
        <GlassCard glow={colors.high} glass>
          <Text style={styles.cardTitle}>{t('report_type')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {types.map(([val, key]) => {
              const active = type === val
              return (
                <TouchableOpacity key={val} onPress={() => { H.tap(); setType(val) }} style={[styles.typeChip, active && { borderColor: colors.high, backgroundColor: colors.high + '22' }]}>
                  <Text style={{ color: active ? colors.high : colors.text, fontWeight: '700', fontSize: 12.5 }}>{t(key)}</Text>
                </TouchableOpacity>
              )
            })}
          </View>

          <Text style={[styles.cardTitle, { marginTop: 16 }]}>{t('description')}</Text>
          <TextInput
            value={desc}
            onChangeText={setDesc}
            multiline
            placeholder="…"
            placeholderTextColor={colors.muted2}
            style={styles.reportInput}
          />
          <View style={{ marginTop: 14, marginHorizontal: -4, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
            <EvidenceCapture
              photos={media}
              onPhotosChange={setMedia}
              gps={gps}
              onGpsChange={setGps}
              showGps={false}
              labels={{
                title: t('add_evidence'),
                subtitle: sq ? 'Kamera ose galeri — foto & video' : 'Camera or gallery — photos & video',
                camera: sq ? 'Foto' : 'Photo',
                gallery: sq ? 'Galeri' : 'Gallery',
                video: sq ? 'Video' : 'Video',
                gps: 'GPS',
                gpsReady: '',
                gpsMissing: '',
                noPhotos: sq ? 'Shto foto ose video si provë' : 'Add photos or video as evidence',
              }}
            />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
            <Icon name="lock" size={12} color={colors.muted2} />
            <Text style={{ color: colors.muted2, fontSize: 11 }}>{t('anonymous_note')}</Text>
          </View>
        </GlassCard>
      </FadeSlide>

      <GlowButton label={t('submit_report')} onPress={submit} disabled={!type || busy} colorsArr={gradients.danger} />
      {msg ? <Text style={{ color: colors.low, textAlign: 'center', fontWeight: '700' }}>{msg}</Text> : null}

      <Text style={[styles.cardTitle, { fontSize: 16, marginTop: 8 }]}>{t('my_reports')}</Text>
      {reports.map((r, i) => (
        <FadeSlide key={r.id} delay={60 + i * 50}>
          <GlassCard glow={STATUS_COLOR[r.status] ?? colors.muted2}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{r.id} · {r.type.replace('_', ' ')}</Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>{r.description}</Text>
                {r.district && <Text style={{ color: colors.muted2, fontSize: 11, marginTop: 2 }}>{r.district}</Text>}
                {(r.media?.length ?? 0) > 0 ? (
                  <View style={{ marginTop: 10 }}>
                    <ReportMediaGallery media={r.media!} compact />
                  </View>
                ) : null}
              </View>
              <Pill
                label={t(('status_' + r.status) as Key) || r.status}
                color={STATUS_COLOR[r.status] ?? colors.muted2}
              />
            </View>
          </GlassCard>
        </FadeSlide>
      ))}
    </ScrollView>
  )
}

// ------------------------------------------------------------------- shared
function CTabBar({ t, tab, setTab }: { t: (k: Key) => string; tab: CTab; setTab: (x: CTab) => void }) {
  const items: { key: CTab; icon: IconName; label: string }[] = [
    { key: 'home', icon: 'home', label: t('c_home') },
    { key: 'usage', icon: 'bar-chart-2', label: t('c_usage') },
    { key: 'assistant', icon: 'message-circle', label: t('c_assistant') },
    { key: 'report', icon: 'alert-triangle', label: t('c_report') },
  ]
  return <FloatingTabBar items={items} active={tab} onSelect={setTab} accent={colors.accent} />
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
  },
  hello: { color: colors.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  headerSub: { color: colors.muted, fontSize: 12 },
  anomalyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: 6,
    backgroundColor: colors.high + '18',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 3,
    gap: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  langBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7 },
  langBtnActive: { backgroundColor: colors.accent },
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
  cardLabel: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '700', marginBottom: 12 },
  bigNum: { color: colors.accent, fontSize: 40, fontWeight: '700' },
  midNum: { fontSize: 26, fontWeight: '700', marginTop: 4 },
  liveOrb: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.sm,
  },
  kpiRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: 12 },
  pieCard: {},
  pieStage: { alignItems: 'center', paddingVertical: 4 },
  pieChartBox: { width: PIE_SIZE, height: PIE_SIZE, position: 'relative' },
  riskChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, marginLeft: 8 },
  pieGlow: {
    position: 'absolute',
    top: PIE_SIZE * 0.08,
    left: PIE_SIZE * 0.08,
    width: PIE_SIZE * 0.84,
    height: PIE_SIZE * 0.84,
    borderRadius: PIE_SIZE * 0.42,
    backgroundColor: colors.accent + '18',
    shadowColor: colors.accent,
    shadowOpacity: 0.35,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 0 },
  },
  pieCenter: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: PIE_SIZE * 0.22,
  },
  pctBadge: {
    position: 'absolute',
    minWidth: 40,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    alignItems: 'center',
    shadowOpacity: 0.45,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  pctBadgeText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  calcBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.accent + '33',
  },
  calcBannerIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 8, borderRadius: 12 },
  legendDot: { width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  detailIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', ...shadow.sm },
  detailGrid: { flexDirection: 'row', gap: 12, marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  tipBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 14, padding: 12, borderRadius: 14 },
  alertCta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, paddingVertical: 12, borderRadius: 14 },
  summaryIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  periodBtn: { paddingVertical: 11, borderRadius: radius.sm, alignItems: 'center' },
  periodIdle: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  bubble: {
    maxWidth: '85%',
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  suggestion: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accent + '33',
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  chatInput: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: colors.text,
  },
  sendBtn: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  typeChip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  reportInput: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    padding: 14,
    color: colors.text,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  evidenceBtn: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    padding: 14,
  },
})
