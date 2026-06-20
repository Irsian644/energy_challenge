import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import { login, logout, signup } from './apiAuth'
import { initApiBase, refreshApiBaseIfLanChanged, setApiBaseFromBoot } from './apiBase'
import type { BootState } from './bootstrap'
import { clearSession, getLocationConsent, setLocationConsent, setRole, setSession, type Role, type Session } from './store'
import * as H from './haptics'
import { ThemeProvider, useThemeSafe } from './ThemeContext'
import { ToastProvider } from './Toast'
import { makeT, type Key, type Lang } from './i18n'
import { roleAppImport, ROLE_META } from './roles'
import { isExpoGo, isPhysicalDevice } from './expoGo'
import { colors, gradients, radius, shadow } from './theme'
import BootSplash from './BootSplash'
import ImpactPitchPanel from './ImpactPitchPanel'
import { FadeSlide, FloatingBubble, GlassCard, GlowButton, GlowRing, Icon } from './ui'

const CitizenApp = lazy(() => import('./CitizenApp'))
const InspectorMain = lazy(() => import('./InspectorMain'))
const OperatorMain = lazy(() => import('./OperatorMain'))
const FieldTeamMain = lazy(() => import('./FieldTeamMain'))
const Onboarding = lazy(() => import('./Onboarding'))

export default function AppRoot({ boot }: { boot: BootState }) {
  useEffect(() => {
    void import('./notificationSetup').then((m) => m.setupNotifications())
    refreshApiBaseIfLanChanged()
    setApiBaseFromBoot(boot.apiBase)
    void initApiBase()
    if (boot.session && boot.role) {
      const delay = isExpoGo && isPhysicalDevice ? 2500 : 400
      const id = setTimeout(() => void roleAppImport(boot.role!), delay)
      return () => clearTimeout(id)
    }
  }, [boot])

  return (
    <ThemeProvider initialMode={boot.themeMode}>
      <ToastProvider>
        <Root boot={boot} />
      </ToastProvider>
    </ThemeProvider>
  )
}

function Root({ boot }: { boot: BootState }) {
  const insets = useSafeAreaInsets()
  const { theme } = useThemeSafe()
  const [lang, setLang] = useState<Lang>('en')
  const [role, setRoleState] = useState<Role | null>(null)
  const [session, setSessionState] = useState<Session | null>(null)
  const [onboardingDone, setOnboardingDone] = useState(true)

  useEffect(() => {
    if (!boot) return
    if (boot.role) setRoleState(boot.role)
    setSessionState(boot.session)
    if (!boot.onboardingDone) setOnboardingDone(false)
  }, [boot])

  const pickRole = async (r: Role) => {
    H.success()
    setTimeout(() => void roleAppImport(r), 0)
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
    setTimeout(() => void roleAppImport(s.role), 0)
    await setSession(s)
    setSessionState(s)
  }
  const onLogout = async () => {
    if (session) await logout(session.token)
    await clearSession()
    setSessionState(null)
  }

  if (!onboardingDone) {
    return (
      <View style={{ flex: 1 }}>
        <StatusBar style={theme.isDark ? 'light' : 'dark'} />
        <Suspense fallback={<ActivityIndicator color={theme.colors.cyan} style={{ flex: 1 }} />}>
          <Onboarding lang={lang} onDone={() => setOnboardingDone(true)} />
        </Suspense>
      </View>
    )
  }
  if (role === null) {
    return <RoleSelect lang={lang} setLang={setLang} insets={insets} onPick={pickRole} />
  }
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
  const appFallback = <BootSplash label="Loading…" />
  const shared = { lang, setLang, session, onSwitchRole: switchRole, onLogout }

  if (role === 'citizen') {
    return (
      <Suspense fallback={appFallback}>
        <CitizenApp {...shared} insets={insets} />
      </Suspense>
    )
  }
  if (role === 'operator') {
    return (
      <Suspense fallback={appFallback}>
        <OperatorMain {...shared} />
      </Suspense>
    )
  }
  if (role === 'field_team') {
    return (
      <Suspense fallback={appFallback}>
        <FieldTeamMain {...shared} />
      </Suspense>
    )
  }
  return (
    <Suspense fallback={appFallback}>
      <InspectorMain {...shared} />
    </Suspense>
  )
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
  const t = useMemo(() => makeT(lang), [lang])
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [locationConsent, setLocationConsentState] = useState(false)
  const [showPrivacy, setShowPrivacy] = useState(false)

  const meta = ROLE_META[role]
  const grad = meta.grad
  const accent = meta.accent
  const isCitizen = role === 'citizen'
  const roleTitleKey: Record<Role, Key> = {
    citizen: 'role_citizen',
    inspector: 'role_inspector',
    operator: 'role_operator',
    field_team: 'role_field',
  }

  useEffect(() => {
    if (!isCitizen) return
    getLocationConsent().then((ok) => {
      if (ok) setLocationConsentState(true)
    })
  }, [isCitizen])

  const submit = async () => {
    setErr('')
    if (isCitizen && !locationConsent) {
      H.warn()
      setErr(t('privacy_location_required'))
      return
    }
    setBusy(true)
    const res =
      mode === 'login'
        ? await login(email, password)
        : await signup(name, email, password, role)
    setBusy(false)
    if (res.ok) {
      const u = res.data.user
      if (u.role !== role) {
        setErr(t('wrong_role_account'))
        return
      }
      if (isCitizen && locationConsent) {
        await setLocationConsent(true)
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
    setEmail(ROLE_META[role].demoEmail)
    setPassword('demo1234')
    if (isCitizen) setLocationConsentState(true)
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
              <Icon name={meta.authIcon} size={32} color="#ffffff" />
            </LinearGradient>
            <Text style={{ color: colors.text, fontSize: 26, fontWeight: '700' }}>
              {mode === 'login' ? t('welcome_back') : t('create_account')}
            </Text>
            <Text style={{ color: colors.muted, marginTop: 6, fontSize: 13 }}>
              {mode === 'login' ? t('login_sub') : t('signup_sub')} · {t(roleTitleKey[role])}
            </Text>
          </View>

          <GlassCard glow={accent} glass>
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

            {isCitizen && (
              <View style={{ marginBottom: 14, gap: 10 }}>
                <View style={styles.privacyBox}>
                  <Icon name="map-pin" size={16} color={accent} style={{ marginTop: 2 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{t('privacy_location_title')}</Text>
                    <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 6 }}>{t('privacy_location_summary')}</Text>
                    <TouchableOpacity onPress={() => { H.tap(); setShowPrivacy(true) }} style={{ marginTop: 8 }}>
                      <Text style={{ color: accent, fontWeight: '700', fontSize: 12 }}>{t('privacy_location_read')}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => { H.tap(); setLocationConsentState((v) => !v) }}
                  style={styles.consentRow}
                  activeOpacity={0.85}
                >
                  <View style={[styles.consentCheck, locationConsent && { backgroundColor: accent, borderColor: accent }]}>
                    {locationConsent ? <Icon name="check" size={12} color="#ffffff" /> : null}
                  </View>
                  <Text style={{ flex: 1, color: colors.text, fontSize: 12.5, lineHeight: 18 }}>{t('privacy_location_accept')}</Text>
                </TouchableOpacity>
              </View>
            )}

            <GlowButton
              label={busy ? '…' : mode === 'login' ? t('log_in') : t('sign_up')}
              onPress={submit}
              disabled={busy || (isCitizen && !locationConsent)}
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

      {isCitizen && (
        <Modal visible={showPrivacy} animationType="slide" transparent onRequestClose={() => setShowPrivacy(false)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>{t('privacy_location_title')}</Text>
                <TouchableOpacity onPress={() => setShowPrivacy(false)} hitSlop={12}>
                  <Icon name="x" size={20} color={colors.muted} />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
                <Text style={{ color: colors.text, fontSize: 13, lineHeight: 21 }}>{t('privacy_location_policy')}</Text>
              </ScrollView>
              <GlowButton
                label={t('close')}
                onPress={() => setShowPrivacy(false)}
                colorsArr={gradients.success}
                style={{ marginTop: 16 }}
              />
            </View>
          </View>
        </Modal>
      )}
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
  const t = useMemo(() => makeT(lang), [lang])
  const cards: { role: Role; num: string; titleKey: Key; descKey: Key }[] = [
    { role: 'citizen', num: '01', titleKey: 'role_citizen', descKey: 'role_citizen_desc' },
    { role: 'inspector', num: '02', titleKey: 'role_inspector', descKey: 'role_inspector_desc' },
    { role: 'operator', num: '03', titleKey: 'role_operator', descKey: 'role_operator_desc' },
    { role: 'field_team', num: '04', titleKey: 'role_field', descKey: 'role_field_desc' },
  ]
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LinearGradient colors={gradients.hero} style={StyleSheet.absoluteFill} />
      <StatusBar style="dark" />

      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <FloatingBubble size={120} color={colors.accentSoft} duration={6000} style={{ position: 'absolute', top: 120, left: -30 }} />
        <FloatingBubble size={80} color={colors.greenSoft} duration={5000} delay={800} style={{ position: 'absolute', top: 320, right: -10 }} />
        <FloatingBubble size={50} color={colors.accentSoft} duration={4500} delay={1500} style={{ position: 'absolute', bottom: 160, left: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: 20, paddingBottom: insets.bottom + 32 }}
      >
        <View style={{ alignItems: 'center', marginBottom: 28, marginTop: 12 }}>
          <View style={{ width: 120, height: 120, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
            <GlowRing size={120} color={colors.accent} />
            <GlowRing size={120} color={colors.cyan} delay={650} />
            <LinearGradient colors={gradients.blue} style={{ width: 80, height: 80, borderRadius: 26, alignItems: 'center', justifyContent: 'center', ...shadow.lg, shadowColor: colors.accent }}>
              <Icon name="zap" size={40} color="#ffffff" />
            </LinearGradient>
          </View>
          <Text style={{ color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: 0.5 }}>VoltGuard</Text>
          <Text style={{ color: colors.muted, marginTop: 4, fontSize: 13, fontWeight: '600' }}>{t('pitch_tagline')}</Text>
          <Text style={{ color: colors.muted2, marginTop: 6, fontSize: 14 }}>{t('choose_role')}</Text>
        </View>

        <FadeSlide delay={40} style={{ marginBottom: 18 }}>
          <ImpactPitchPanel lang={lang} compact accent={colors.accent} />
        </FadeSlide>

        {cards.map((card, idx) => {
          const meta = ROLE_META[card.role]
          return (
            <View key={card.role}>
              {idx > 0 ? <View style={{ height: 14 }} /> : null}
              <FadeSlide delay={80 + idx * 70}>
                <TouchableOpacity activeOpacity={0.9} onPress={() => onPick(card.role)}>
                  <GlassCard glass glow={meta.glow} style={{ overflow: 'hidden' }}>
                    <View pointerEvents="none" style={{ position: 'absolute', top: -44, right: -34, width: 130, height: 130, borderRadius: 70, backgroundColor: meta.glow + '22' }} />
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                        <View style={{ position: 'absolute', width: 66, height: 66, borderRadius: 22, borderWidth: 1.5, borderColor: meta.accent + '44' }} />
                        <LinearGradient colors={meta.grad} style={styles.roleIcon}><Icon name={meta.selectIcon} size={26} color="#ffffff" /></LinearGradient>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.muted2, fontSize: 11, fontWeight: '800', letterSpacing: 2 }}>{card.num}</Text>
                        <Text style={{ color: colors.text, fontSize: 19, fontWeight: '800', marginTop: 1 }}>{t(card.titleKey)}</Text>
                        <Text style={{ color: colors.muted, fontSize: 12.5, marginTop: 3, lineHeight: 17 }}>{t(card.descKey)}</Text>
                      </View>
                      <LinearGradient colors={meta.grad} style={styles.roleArrow}><Icon name="arrow-right" size={18} color="#ffffff" /></LinearGradient>
                    </View>
                    <View style={styles.featRow}>
                      {meta.featIcons.map((ic) => (
                        <View key={ic} style={[styles.featDot, { backgroundColor: meta.glow + '22' }]}><Icon name={ic} size={14} color={meta.accent} /></View>
                      ))}
                    </View>
                  </GlassCard>
                </TouchableOpacity>
              </FadeSlide>
            </View>
          )
        })}

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 28 }}>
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
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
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
  privacyBox: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  consentCheck: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: 20,
    paddingBottom: 32,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
})
