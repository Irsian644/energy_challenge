/**
 * Citizen profile & settings — theme, language, account, activity.
 */
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useThemeSafe } from './ThemeContext'
import { type Lang } from './i18n'
import { type Session, type ThemeMode } from './store'
import type { CitizenOverview } from './api'
import * as H from './haptics'
import { FadeSlide, GlassCard, GlowButton, Icon, ScreenHeader } from './ui'

export default function ProfileScreen({
  lang,
  setLang,
  session,
  ov,
  onClose,
  onLogout,
  onSwitchRole,
}: {
  lang: Lang
  setLang: (l: Lang) => void
  session: Session
  ov: CitizenOverview
  onClose: () => void
  onLogout: () => void
  onSwitchRole: () => void
}) {
  const { theme, mode, isDark, setMode, toggle } = useThemeSafe()
  const { colors, gradients, radius } = theme
  const sq = lang === 'sq'

  const modes: { key: ThemeMode; label: string }[] = [
    { key: 'light', label: sq ? 'E ndritshme' : 'Light' },
    { key: 'dark', label: sq ? 'E errët' : 'Dark' },
    { key: 'system', label: sq ? 'Sistemi' : 'System' },
  ]

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
      <ScreenHeader
        title={sq ? 'Profili im' : 'My profile'}
        subtitle={session.email}
        right={
          <TouchableOpacity onPress={onClose} hitSlop={12}>
            <Icon name="x" size={22} color={colors.muted} />
          </TouchableOpacity>
        }
      />

      <FadeSlide delay={40}>
        <GlassCard glass glow={colors.accent}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <LinearGradient colors={gradients.neon} style={{ width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>{session.name.charAt(0)}</Text>
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>{session.name}</Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{ov.district} · {ov.segment}</Text>
              <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '700', marginTop: 4 }}>{ov.customer_id}</Text>
            </View>
          </View>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={80}>
        <GlassCard glass>
          <Text style={styles.section}>{sq ? 'Aktiviteti' : 'Activity'}</Text>
          <ActivityRow icon="zap" label={sq ? 'Konsum mujor' : 'Monthly use'} value={`${Math.round(ov.month_kwh)} kWh`} colors={colors} />
          <ActivityRow icon="credit-card" label={sq ? 'Fatura e parashikuar' : 'Predicted bill'} value={`${Math.round(ov.predicted_bill)} ${ov.currency}`} colors={colors} />
          <ActivityRow icon="activity" label={sq ? 'Live tani' : 'Live now'} value={`${ov.live_kw.toFixed(2)} kW`} colors={colors} last />
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={120}>
        <GlassCard glass glow={colors.violet}>
          <Text style={styles.section}>{sq ? 'Pamja' : 'Appearance'}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name={isDark ? 'moon' : 'sun'} size={18} color={colors.accent} />
              <Text style={{ color: colors.text, fontWeight: '600' }}>{sq ? 'Modaliteti i errët' : 'Dark mode'}</Text>
            </View>
            <Switch value={isDark} onValueChange={toggle} trackColor={{ true: colors.accent, false: colors.bg3 }} thumbColor="#fff" />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {modes.map((m) => (
              <TouchableOpacity
                key={m.key}
                onPress={() => { H.tap(); setMode(m.key) }}
                style={[styles.modeChip, { borderColor: mode === m.key ? colors.accent : colors.border, backgroundColor: mode === m.key ? colors.accentSoft : colors.surfaceSoft, borderRadius: radius.md }]}
              >
                <Text style={{ color: mode === m.key ? colors.accent : colors.muted, fontWeight: '700', fontSize: 12 }}>{m.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={160}>
        <GlassCard glass>
          <Text style={styles.section}>{sq ? 'Gjuha' : 'Language'}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(['en', 'sq'] as Lang[]).map((l) => (
              <TouchableOpacity key={l} onPress={() => setLang(l)} style={[styles.modeChip, { flex: 1, borderColor: lang === l ? colors.accent : colors.border, backgroundColor: lang === l ? colors.accentSoft : colors.surfaceSoft, borderRadius: radius.md }]}>
                <Text style={{ color: lang === l ? colors.accent : colors.muted, fontWeight: '700', textAlign: 'center' }}>{l === 'en' ? 'English' : 'Shqip'}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </GlassCard>
      </FadeSlide>

      <FadeSlide delay={200}>
        <View style={{ gap: 10, marginTop: 8 }}>
          <GlowButton icon="repeat" label={sq ? 'Ndrysho rolin' : 'Switch role'} onPress={onSwitchRole} colorsArr={gradients.violet} />
          <GlowButton icon="log-out" label={sq ? 'Dil' : 'Log out'} onPress={onLogout} colorsArr={gradients.danger} />
        </View>
      </FadeSlide>
    </ScrollView>
  )
}

function ActivityRow({ icon, label, value, colors, last }: { icon: 'zap' | 'credit-card' | 'activity'; label: string; value: string; colors: { text: string; muted: string; border: string }; last?: boolean }) {
  return (
    <View style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
      <Icon name={icon} size={16} color={colors.muted} />
      <Text style={{ flex: 1, color: colors.muted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { fontSize: 12, fontWeight: '700', color: '#6B776F', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11 },
  modeChip: { paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1 },
})
