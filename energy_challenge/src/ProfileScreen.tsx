/**
 * Citizen profile & settings — matches home screen layout and tokens.
 */
import { type ReactNode } from 'react'
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useThemeSafe } from './ThemeContext'
import { type Lang } from './i18n'
import { type Session, type ThemeMode } from './store'
import type { CitizenOverview } from './api'
import * as H from './haptics'
import { BrandPill, FadeSlide, GlassCard, Icon, SectionHeader, SoftButton, StatStrip } from './ui'
import { radius, shadow } from './theme'

export default function ProfileScreen({
  lang,
  setLang,
  session,
  ov,
  insets,
  onClose,
  onLogout,
  onSwitchRole,
}: {
  lang: Lang
  setLang: (l: Lang) => void
  session: Session
  ov: CitizenOverview
  insets: { top: number; bottom: number }
  onClose: () => void
  onLogout: () => void
  onSwitchRole: () => void
}) {
  const { theme, mode, isDark, setMode, toggle } = useThemeSafe()
  const { colors, gradients } = theme
  const sq = lang === 'sq'

  const modes: { key: ThemeMode; label: string }[] = [
    { key: 'light', label: sq ? 'E ndritshme' : 'Light' },
    { key: 'dark', label: sq ? 'E errët' : 'Dark' },
    { key: 'system', label: sq ? 'Sistemi' : 'System' },
  ]

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 32, gap: 14 }}
      >
        <View style={styles.topRow}>
          <TouchableOpacity onPress={() => { H.tap(); onClose() }} style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Icon name="arrow-left" size={18} color={colors.text} />
          </TouchableOpacity>
          <BrandPill label="VoltGuard Citizen" icon="user" grad={gradients.success} />
          <View style={styles.iconBtnSpacer} />
        </View>

        <FadeSlide delay={20}>
          <Text style={[styles.pageTitle, { color: colors.text }]}>{sq ? 'Profili im' : 'My profile'}</Text>
          <Text style={[styles.pageSub, { color: colors.muted }]} numberOfLines={1}>
            {session.email}
          </Text>
        </FadeSlide>

        <FadeSlide delay={50}>
          <GlassCard glass glow={colors.accent}>
            <View style={styles.identityRow}>
              <LinearGradient colors={gradients.neon} style={styles.avatar}>
                <Text style={styles.avatarLetter}>{session.name.charAt(0).toUpperCase()}</Text>
              </LinearGradient>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {session.name}
                </Text>
                <View style={styles.metaRow}>
                  <Icon name="map-pin" size={12} color={colors.muted} />
                  <Text style={[styles.metaText, { color: colors.muted }]} numberOfLines={1}>
                    {ov.district} · {ov.segment}
                  </Text>
                </View>
                <Text style={[styles.customerId, { color: colors.accent }]}>{ov.customer_id}</Text>
              </View>
            </View>
          </GlassCard>
        </FadeSlide>

        <FadeSlide delay={90}>
          <SectionHeader title={sq ? 'Aktiviteti' : 'Activity'} style={{ marginBottom: -4 }} />
          <GlassCard glass glow={colors.cyan} pad={0}>
            <StatStrip
              items={[
                { label: sq ? 'Konsum (kWh)' : 'Monthly (kWh)', value: Math.round(ov.month_kwh), color: colors.accent },
                { label: sq ? `Fatura (${ov.currency})` : `Bill (${ov.currency})`, value: Math.round(ov.predicted_bill), color: colors.text },
                { label: sq ? 'Live (kW)' : 'Live (kW)', value: ov.live_kw.toFixed(1), color: colors.low },
              ]}
            />
          </GlassCard>
        </FadeSlide>

        <FadeSlide delay={130}>
          <SectionHeader title={sq ? 'Pamja' : 'Appearance'} style={{ marginBottom: -4 }} />
          <GlassCard glass glow={colors.violet}>
            <SettingRow
              icon={isDark ? 'moon' : 'sun'}
              label={sq ? 'Modaliteti i errët' : 'Dark mode'}
              colors={colors}
              right={<Switch value={isDark} onValueChange={toggle} trackColor={{ true: colors.accent, false: colors.bg3 }} thumbColor="#fff" />}
            />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>{sq ? 'Tema' : 'Theme'}</Text>
            <View style={styles.segmentRow}>
              {modes.map((m) => {
                const active = mode === m.key
                return (
                  <TouchableOpacity
                    key={m.key}
                    onPress={() => { H.tap(); setMode(m.key) }}
                    style={[
                      styles.segment,
                      {
                        borderColor: active ? colors.accent : colors.border,
                        backgroundColor: active ? colors.accentSoft : colors.surfaceSoft,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? colors.accent : colors.muted, fontWeight: '700', fontSize: 12 }}>
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>
          </GlassCard>
        </FadeSlide>

        <FadeSlide delay={170}>
          <SectionHeader title={sq ? 'Gjuha' : 'Language'} style={{ marginBottom: -4 }} />
          <GlassCard glass>
            <View style={[styles.langToggle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {(['en', 'sq'] as Lang[]).map((l) => {
                const active = lang === l
                return (
                  <TouchableOpacity
                    key={l}
                    onPress={() => { H.tap(); setLang(l) }}
                    style={[styles.langBtn, active && { backgroundColor: colors.accent }]}
                  >
                    <Text style={{ color: active ? '#fff' : colors.muted, fontWeight: '800', fontSize: 13 }}>
                      {l === 'en' ? 'English' : 'Shqip'}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>
          </GlassCard>
        </FadeSlide>

        <FadeSlide delay={210}>
          <View style={styles.actions}>
            <SoftButton
              label={sq ? 'Ndrysho rolin' : 'Switch role'}
              icon="repeat"
              onPress={onSwitchRole}
              color={colors.violet}
              style={{ flex: 1 }}
            />
            <SoftButton
              label={sq ? 'Dil' : 'Log out'}
              icon="log-out"
              onPress={onLogout}
              color={colors.critical}
              style={{ flex: 1 }}
            />
          </View>
        </FadeSlide>
      </ScrollView>
    </View>
  )
}

function SettingRow({
  icon,
  label,
  colors,
  right,
}: {
  icon: 'moon' | 'sun'
  label: string
  colors: { text: string; muted: string; accent: string }
  right: ReactNode
}) {
  return (
    <View style={styles.settingRow}>
      <View style={styles.settingLeft}>
        <Icon name={icon} size={18} color={colors.accent} />
        <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
      </View>
      {right}
    </View>
  )
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingBottom: 4,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.sm,
  },
  iconBtnSpacer: { width: 36 },
  pageTitle: { fontSize: 24, fontWeight: '800', letterSpacing: -0.3, marginTop: 4 },
  pageSub: { fontSize: 12.5, marginTop: 4, marginBottom: 2 },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { color: '#fff', fontSize: 22, fontWeight: '800' },
  name: { fontSize: 17, fontWeight: '800' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  metaText: { fontSize: 12, flex: 1 },
  customerId: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  divider: { height: 1, marginVertical: 14 },
  fieldLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 10 },
  segmentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segment: {
    flexGrow: 1,
    flexBasis: '30%',
    minWidth: 88,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  langToggle: {
    flexDirection: 'row',
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
    borderWidth: 1,
  },
  langBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
})
