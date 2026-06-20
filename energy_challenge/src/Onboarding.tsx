/**
 * First-launch onboarding — premium cinematic slides.
 */
import { useRef, useState } from 'react'
import { Animated, Dimensions, Pressable, StyleSheet, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useThemeSafe } from './ThemeContext'
import { setOnboardingDone } from './store'
import * as H from './haptics'
import { type Lang } from './i18n'
import { GlowButton, Icon } from './ui'

const { width } = Dimensions.get('window')

const SLIDES: Record<Lang, { title: string; sub: string; icon: 'zap' | 'pie-chart' | 'cpu' }[]> = {
  en: [
    { title: 'Smart Energy Monitoring', sub: 'Track consumption, costs, and anomalies in real time.', icon: 'zap' },
    { title: '3D Energy Insights', sub: 'See where your electricity goes with interactive breakdowns.', icon: 'pie-chart' },
    { title: 'AI Energy Assistant', sub: 'Get personalised tips, bill forecasts, and theft reporting.', icon: 'cpu' },
  ],
  sq: [
    { title: 'Monitorim Inteligjent', sub: 'Ndiq konsumin, kostot dhe anomalitë në kohë reale.', icon: 'zap' },
    { title: 'Analiza 3D e Energjisë', sub: 'Shiko ku shkon energjia me grafikë interaktivë.', icon: 'pie-chart' },
    { title: 'Asistent AI', sub: 'Këshilla personalizuese, parashikim faturash dhe raportim.', icon: 'cpu' },
  ],
}

export default function Onboarding({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  const { theme } = useThemeSafe()
  const { colors, gradients, radius } = theme
  const slides = SLIDES[lang]
  const [idx, setIdx] = useState(0)
  const x = useRef(new Animated.Value(0)).current

  const finish = async () => {
    H.success()
    await setOnboardingDone()
    onDone()
  }

  const next = () => {
    H.tap()
    if (idx >= slides.length - 1) {
      finish()
      return
    }
    const n = idx + 1
    Animated.spring(x, { toValue: -n * width, useNativeDriver: true, speed: 14, bounciness: 4 }).start()
    setIdx(n)
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <LinearGradient colors={gradients.hero} style={StyleSheet.absoluteFill} />
      <Pressable onPress={finish} style={styles.skip}>
        <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 13 }}>{lang === 'sq' ? 'Kalo' : 'Skip'}</Text>
      </Pressable>

      <Animated.View style={{ flexDirection: 'row', width: width * slides.length, transform: [{ translateX: x }] }}>
        {slides.map((s, i) => (
          <View key={i} style={[styles.slide, { width }]}>
            <LinearGradient colors={gradients.neon} style={[styles.iconOrb, { borderRadius: radius.xxl }]}>
              <Icon name={s.icon} size={48} color="#ffffff" />
            </LinearGradient>
            <Text style={[styles.title, { color: colors.text }]}>{s.title}</Text>
            <Text style={[styles.sub, { color: colors.muted }]}>{s.sub}</Text>
          </View>
        ))}
      </Animated.View>

      <View style={styles.dots}>
        {slides.map((_, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: i === idx ? colors.accent : colors.border, width: i === idx ? 22 : 7 }]} />
        ))}
      </View>

      <View style={styles.footer}>
        <GlowButton label={idx >= slides.length - 1 ? (lang === 'sq' ? 'Fillo' : 'Get started') : lang === 'sq' ? 'Vazhdo' : 'Continue'} onPress={next} colorsArr={gradients.blue} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center' },
  skip: { position: 'absolute', top: 56, right: 20, zIndex: 10, padding: 8 },
  slide: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  iconOrb: { width: 120, height: 120, alignItems: 'center', justifyContent: 'center', marginBottom: 32 },
  title: { fontSize: 28, fontWeight: '800', textAlign: 'center', letterSpacing: -0.5 },
  sub: { fontSize: 15, textAlign: 'center', lineHeight: 22, marginTop: 12, maxWidth: 300 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 40 },
  dot: { height: 7, borderRadius: 4 },
  footer: { paddingHorizontal: 24, paddingBottom: 48, marginTop: 24 },
})
