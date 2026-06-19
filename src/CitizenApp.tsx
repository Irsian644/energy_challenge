import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import {
  askAssistant,
  citizenCompare,
  citizenMe,
  citizenSeries,
  createReport,
  listReports,
  type CitizenOverview,
  type Compare,
  type Report,
  type SeriesPoint,
} from './api'
import * as H from './haptics'
import { notifyAlert } from './notify'
import { makeT, type Key, type Lang } from './i18n'
import { colors, gradients } from './theme'
import { CountUp, FadeSlide, GlassCard, GlowButton, Icon, type IconName, Pill } from './ui'

type CTab = 'home' | 'usage' | 'assistant' | 'report'

const REC_ICONS: Record<string, IconName> = {
  bulb: 'zap',
  moon: 'moon',
  thermometer: 'thermometer',
  leaf: 'feather',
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
  session: { name: string; customer_id: string | null }
  onSwitchRole: () => void
  onLogout: () => void
}) {
  const t = makeT(lang)
  const [tab, setTab] = useState<CTab>('home')
  const [ov, setOv] = useState<CitizenOverview | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const o = await citizenMe(lang, session.customer_id ?? undefined)
    setOv(o)
    setLoading(false)
    if (o.anomaly) notifyAlert(t('usage_high'), `${o.name}: +${o.change_pct}% ${t('vs_last_month')}`)
  }, [t, lang, session.customer_id])

  useEffect(() => {
    load()
  }, [load])

  if (loading || !ov) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.cyan} size="large" />
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LinearGradient colors={gradients.app} style={StyleSheet.absoluteFill} />
      <View style={[styles.app, { paddingTop: insets.top }]}>
        {tab === 'home' ? (
          <HomeScreen t={t} lang={lang} setLang={setLang} ov={ov} userName={session.name} onSwitchRole={onSwitchRole} onLogout={onLogout} go={setTab} />
        ) : tab === 'usage' ? (
          <UsageScreen t={t} ov={ov} />
        ) : tab === 'assistant' ? (
          <AssistantScreen t={t} lang={lang} ov={ov} />
        ) : (
          <ReportScreen t={t} ov={ov} />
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
}: {
  t: (k: Key) => string
  lang: Lang
  setLang: (l: Lang) => void
  ov: CitizenOverview
  userName: string
  onSwitchRole: () => void
  onLogout: () => void
  go: (tab: CTab) => void
}) {
  const pulse = useRef(new Animated.Value(1)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.18, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [pulse])

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 110 }}>
      <View style={styles.header}>
        <View>
          <Text style={styles.hello}>{t('hello')}, {(userName || ov.name).split(' ')[0]}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
            <Icon name="map-pin" size={12} color={colors.muted} />
            <Text style={styles.headerSub}>{ov.district}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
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

      {/* Live power */}
      <FadeSlide delay={40} style={{ paddingHorizontal: 16 }}>
        <GlassCard glow={colors.cyan}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={styles.cardLabel}>{t('live_now')}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 6 }}>
                <CountUp value={ov.live_kw} decimals={2} style={styles.bigNum} />
                <Text style={{ color: colors.muted, fontSize: 16, marginBottom: 6 }}>kW</Text>
              </View>
            </View>
            <Animated.View style={{ transform: [{ scale: pulse }] }}>
              <LinearGradient colors={gradients.success} style={styles.liveOrb}>
                <Icon name="zap" size={26} color="#ffffff" />
              </LinearGradient>
            </Animated.View>
          </View>
        </GlassCard>
      </FadeSlide>

      {/* KPI row */}
      <View style={styles.kpiRow}>
        <MiniKpi delay={120} label={t('today')} value={ov.today_kwh} suffix=" kWh" grad={gradients.blue} />
        <MiniKpi delay={180} label={t('this_month')} value={ov.month_kwh} suffix=" kWh" grad={gradients.violet} />
      </View>

      {/* Predicted bill */}
      <FadeSlide delay={220} style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <GlassCard glow={colors.pink}>
          <Text style={styles.cardLabel}>{t('predicted_bill')}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 6 }}>
            <CountUp value={ov.predicted_bill} style={[styles.bigNum, { color: colors.pink }]} />
            <Text style={{ color: colors.muted, fontSize: 16, marginBottom: 6 }}>{ov.currency}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
            <Text style={{ color: ov.change_pct >= 0 ? colors.high : colors.low, fontWeight: '800' }}>
              {ov.change_pct >= 0 ? '▲' : '▼'} {Math.abs(ov.change_pct)}%
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{t('vs_last_month')}</Text>
          </View>
        </GlassCard>
      </FadeSlide>

      {/* Anomaly banner */}
      <FadeSlide delay={260} style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <GlassCard glow={ov.anomaly ? colors.high : colors.low}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name={ov.anomaly ? 'alert-triangle' : 'check-circle'} size={24} color={ov.anomaly ? colors.high : colors.low} />
            <Text style={{ color: ov.anomaly ? colors.high : colors.low, fontWeight: '700', flex: 1 }}>
              {ov.anomaly ? t('usage_high') : t('usage_normal')}
            </Text>
          </View>
        </GlassCard>
      </FadeSlide>

      {/* CO2 + quick actions */}
      <View style={styles.kpiRow}>
        <MiniKpi delay={300} label={t('carbon')} value={ov.co2_kg} suffix=" kg" grad={gradients.lime} />
        <FadeSlide delay={340} style={{ flex: 1 }}>
          <TouchableOpacity onPress={() => { H.tap(); go('assistant') }} style={{ flex: 1 }}>
            <GlassCard glow={colors.accent} style={{ flex: 1 }}>
              <Icon name="message-circle" size={22} color={colors.accent} />
              <Text style={{ color: colors.text, fontWeight: '700', marginTop: 6 }}>{t('c_assistant')}</Text>
            </GlassCard>
          </TouchableOpacity>
        </FadeSlide>
      </View>

      {/* Saving tips */}
      <FadeSlide delay={380} style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <GlassCard glow={colors.low}>
          <Text style={styles.cardTitle}>{t('saving_tips')}</Text>
          {ov.recommendations.map((r, i) => (
            <View key={i} style={[styles.tipRow, i === ov.recommendations.length - 1 && { borderBottomWidth: 0 }]}>
              <Icon name={REC_ICONS[r.icon] ?? 'zap'} size={19} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{r.title}</Text>
                <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>{r.detail}</Text>
              </View>
              <Text style={{ color: colors.low, fontWeight: '800', fontSize: 12 }}>~{r.saving_kwh}</Text>
            </View>
          ))}
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={420} style={{ paddingHorizontal: 16, marginTop: 14 }}>
        <GlowButton icon="alert-triangle" label={t('report_theft')} onPress={() => { H.tap(); go('report') }} colorsArr={gradients.danger} />
      </FadeSlide>
    </ScrollView>
  )
}

// ------------------------------------------------------------------- USAGE
function UsageScreen({ t, ov }: { t: (k: Key) => string; ov: CitizenOverview }) {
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
      <Text style={[styles.cardTitle, { fontSize: 19, marginTop: 6 }]}>{t('c_usage')}</Text>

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
        <GlassCard glow={colors.accent}>
          <BarChart data={data} />
        </GlassCard>
      </FadeSlide>

      {cmp && (
        <FadeSlide delay={120}>
          <GlassCard glow={colors.violet}>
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
    </ScrollView>
  )
}

function BarChart({ data }: { data: SeriesPoint[] }) {
  const max = Math.max(...data.map((d) => d.kwh), 1)
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 160, gap: 4 }}>
        {data.map((d, i) => (
          <Bar key={i} pct={d.kwh / max} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 4, marginTop: 6 }}>
        {data.map((d, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', color: colors.muted2, fontSize: 9 }} numberOfLines={1}>
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  )
}

function Bar({ pct }: { pct: number }) {
  const h = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(h, { toValue: pct, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start()
  }, [pct, h])
  return (
    <Animated.View style={{ flex: 1, height: h.interpolate({ inputRange: [0, 1], outputRange: ['2%', '100%'] }) }}>
      <LinearGradient colors={gradients.blue} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ flex: 1, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 }} />
    </Animated.View>
  )
}

// ------------------------------------------------------------------- ASSISTANT
const SEED_SUGGESTIONS: Record<string, string[]> = {
  en: ['What will my bill be?', 'How can I save energy?', 'Is my usage normal?', 'How do I report theft?'],
  sq: ['Sa do të jetë fatura ime?', 'Si mund të kursej energji?', 'A është konsumi im normal?', 'Si raportoj një vjedhje?'],
}

function AssistantScreen({ t, lang, ov }: { t: (k: Key) => string; lang: Lang; ov: CitizenOverview }) {
  const [messages, setMessages] = useState<{ role: 'user' | 'bot'; text: string }[]>([
    { role: 'bot', text: t('assistant_hi') },
  ])
  const [suggestions, setSuggestions] = useState<string[]>(SEED_SUGGESTIONS[lang] ?? SEED_SUGGESTIONS.en)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const scrollRef = useRef<ScrollView>(null)

  const send = async (text: string) => {
    if (!text.trim() || busy) return
    H.tap()
    setMessages((m) => [...m, { role: 'user', text }])
    setInput('')
    setBusy(true)
    const res = await askAssistant(text, ov.customer_id, lang)
    setMessages((m) => [...m, { role: 'bot', text: res.reply }])
    setSuggestions(res.suggestions)
    setBusy(false)
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100)
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={90}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginTop: 10 }}>
        <Icon name="message-circle" size={20} color={colors.accent} />
        <Text style={[styles.cardTitle, { fontSize: 19, marginBottom: 0 }]}>{t('c_assistant')}</Text>
      </View>
      <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 16, paddingBottom: 20, gap: 10 }} showsVerticalScrollIndicator={false}>
        {messages.map((m, i) => (
          <View
            key={i}
            style={[
              styles.bubble,
              m.role === 'user'
                ? { alignSelf: 'flex-end', backgroundColor: 'rgba(11,139,130,0.12)', borderColor: colors.accent + '55' }
                : { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.75)', borderColor: colors.glassBorder },
            ]}
          >
            <Text style={{ color: colors.text, fontSize: 14, lineHeight: 20 }}>{m.text}</Text>
          </View>
        ))}
        {busy && <ActivityIndicator color={colors.cyan} style={{ alignSelf: 'flex-start', marginLeft: 8 }} />}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 8 }}>
        {suggestions.map((s, i) => (
          <TouchableOpacity key={i} onPress={() => send(s)} style={styles.suggestion}>
            <Text style={{ color: colors.cyan, fontSize: 12, fontWeight: '600' }}>{s}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.inputBar}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={t('ask_anything')}
          placeholderTextColor={colors.muted2}
          style={styles.chatInput}
          onSubmitEditing={() => send(input)}
        />
        <TouchableOpacity onPress={() => send(input)}>
          <LinearGradient colors={gradients.blue} style={styles.sendBtn}>
            <Icon name="arrow-up" size={20} color="#ffffff" />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  )
}

// ------------------------------------------------------------------- REPORT
const STATUS_COLOR: Record<string, string> = {
  new: colors.accent,
  investigating: colors.medium,
  resolved: colors.low,
}

function ReportScreen({ t, ov }: { t: (k: Key) => string; ov: CitizenOverview }) {
  const [type, setType] = useState<string | null>(null)
  const [desc, setDesc] = useState('')
  const [photos, setPhotos] = useState(0)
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
    await createReport({
      type,
      description: desc,
      customer_id: ov.customer_id,
      district: ov.district,
      media: Array.from({ length: photos }, (_, i) => `evidence_${i + 1}.jpg`),
    })
    H.success()
    setMsg(t('report_submitted'))
    setType(null)
    setDesc('')
    setPhotos(0)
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
        <Icon name="alert-triangle" size={20} color={colors.high} />
        <Text style={[styles.cardTitle, { fontSize: 19, marginBottom: 0 }]}>{t('report_theft')}</Text>
      </View>

      <FadeSlide delay={40}>
        <GlassCard glow={colors.high}>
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
          <TouchableOpacity onPress={() => { H.tap(); setPhotos((p) => p + 1) }} style={[styles.evidenceBtn, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
            <Icon name="camera" size={17} color={colors.text} />
            <Text style={{ color: colors.text }}>{t('add_evidence')}{photos > 0 ? `  ·  ${photos}` : ''}</Text>
          </TouchableOpacity>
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
function MiniKpi({
  label,
  value,
  suffix,
  grad,
  delay,
}: {
  label: string
  value: number
  suffix?: string
  grad: readonly [string, string]
  delay: number
}) {
  return (
    <FadeSlide delay={delay} style={{ flex: 1 }}>
      <GlassCard glow={grad[0]} style={{ flex: 1 }}>
        <Text style={styles.cardLabel}>{label}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <CountUp value={value} decimals={value % 1 !== 0 ? 1 : 0} style={[styles.midNum, { color: grad[0] }]} />
          {suffix ? <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>{suffix}</Text> : null}
        </View>
      </GlassCard>
    </FadeSlide>
  )
}

function CTabBar({ t, tab, setTab }: { t: (k: Key) => string; tab: CTab; setTab: (x: CTab) => void }) {
  const items: { key: CTab; icon: IconName; label: Key }[] = [
    { key: 'home', icon: 'home', label: 'c_home' },
    { key: 'usage', icon: 'bar-chart-2', label: 'c_usage' },
    { key: 'assistant', icon: 'message-circle', label: 'c_assistant' },
    { key: 'report', icon: 'alert-triangle', label: 'c_report' },
  ]
  return (
    <View style={styles.tabWrap}>
      <BlurView intensity={40} tint="light" style={styles.tabBar}>
        {items.map((it) => {
          const active = tab === it.key
          return (
            <TouchableOpacity key={it.key} style={styles.tab} onPress={() => setTab(it.key)} activeOpacity={0.8}>
              {active && <LinearGradient colors={gradients.blue} style={styles.tabGlow} />}
              <Icon name={it.icon} size={20} color={active ? colors.accent : colors.muted2} />
              <Text style={{ fontSize: 10.5, color: active ? colors.accent : colors.muted2, fontWeight: '700' }}>{t(it.label)}</Text>
            </TouchableOpacity>
          )
        })}
      </BlurView>
    </View>
  )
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
  hello: { color: colors.text, fontSize: 20, fontWeight: '700' },
  headerSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 9,
    padding: 3,
    gap: 3,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  langBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  langBtnActive: { backgroundColor: colors.cyan },
  gearBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '800', marginBottom: 12 },
  bigNum: { color: colors.accent, fontSize: 40, fontWeight: '700' },
  midNum: { fontSize: 26, fontWeight: '700', marginTop: 4 },
  liveOrb: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.low,
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  kpiRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: 12 },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(22,42,36,0.08)',
  },
  periodBtn: { paddingVertical: 11, borderRadius: 14, alignItems: 'center' },
  periodIdle: { backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.glassBorder },
  bubble: {
    maxWidth: '85%',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  suggestion: {
    backgroundColor: 'rgba(11,139,130,0.08)',
    borderWidth: 1,
    borderColor: colors.cyan + '44',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.glassBorder,
  },
  chatInput: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 11,
    color: colors.text,
  },
  sendBtn: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  typeChip: {
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  reportInput: {
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 18,
    padding: 14,
    color: colors.text,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  evidenceBtn: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 18,
    padding: 14,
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
  tabGlow: { position: 'absolute', top: -12, width: 42, height: 4, borderRadius: 4 },
})
