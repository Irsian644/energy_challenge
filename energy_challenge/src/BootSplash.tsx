import { useEffect, useRef } from 'react'
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { LinearGradient } from 'expo-linear-gradient'
import { colors, gradients, radius } from './theme'

export default function BootSplash({ label = 'VoltGuard AI' }: { label?: string }) {
  const pulse = useRef(new Animated.Value(0)).current
  const fade = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]),
      ),
    ]).start()
  }, [fade, pulse])

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] })
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.08] })

  return (
    <View style={styles.root}>
      <LinearGradient colors={gradients.inspector} style={StyleSheet.absoluteFill} />
      <View style={styles.glowTop} />
      <Animated.View style={[styles.card, { opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>
        <View style={styles.logoWrap}>
          <Animated.View style={[styles.ring, { opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
          <LinearGradient colors={gradients.neon} style={styles.logo}>
            <Feather name="zap" size={30} color="#fff" />
          </LinearGradient>
        </View>
        <Text style={styles.title}>{label}</Text>
        <Text style={styles.sub}>Energy intelligence platform</Text>
        <ActivityIndicator color={colors.accent} style={{ marginTop: 22 }} size="small" />
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  glowTop: {
    position: 'absolute',
    top: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: colors.accent + '18',
  },
  card: { alignItems: 'center', paddingHorizontal: 32 },
  logoWrap: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  ring: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  logo: {
    width: 68,
    height: 68,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  sub: { color: colors.muted, fontSize: 13, marginTop: 6, fontWeight: '600' },
})
