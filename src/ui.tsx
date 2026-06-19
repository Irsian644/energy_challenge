import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import { Feather } from '@expo/vector-icons'
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Stop } from 'react-native-svg'
import { bandColor, bandFor, bandGradient, colors, gradients } from './theme'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

export type IconName = keyof typeof Feather.glyphMap

/** Lightweight line icon (Feather, ~2px stroke) — matches the eco-tech reference. */
export function Icon({
  name,
  size = 20,
  color = colors.text,
  style,
}: {
  name: IconName
  size?: number
  color?: string
  style?: any
}) {
  return <Feather name={name} size={size} color={color} style={style} />
}

/** Entrance animation: fade + slide up, with optional delay. */
export function FadeSlide({
  children,
  delay = 0,
  from = 18,
  style,
}: {
  children: ReactNode
  delay?: number
  from?: number
  style?: ViewStyle
}) {
  const a = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(a, {
      toValue: 1,
      duration: 520,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start()
  }, [a, delay])
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: a,
          transform: [
            { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  )
}

/** Glassmorphic card with a soft glow border. */
export function GlassCard({
  children,
  style,
  glow = colors.accent,
  intensity = 30,
}: {
  children: ReactNode
  style?: ViewStyle
  glow?: string
  intensity?: number
}) {
  return (
    <View
      style={[
        styles.glowWrap,
        { shadowColor: glow },
        style,
      ]}
    >
      <BlurView intensity={intensity} tint="light" style={styles.glass}>
        <LinearGradient
          colors={gradients.glassTop}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={{ padding: 18 }}>{children}</View>
      </BlurView>
    </View>
  )
}

/** Gradient button with a press-scale spring. */
export function GlowButton({
  label,
  onPress,
  colorsArr = gradients.blue,
  disabled,
  style,
  icon,
}: {
  label: string
  onPress: () => void
  colorsArr?: readonly [string, string]
  disabled?: boolean
  style?: ViewStyle
  icon?: IconName
}) {
  const scale = useRef(new Animated.Value(1)).current
  const spring = (to: number) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 40, bounciness: 8 }).start()
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => spring(0.96)}
      onPressOut={() => spring(1)}
      disabled={disabled}
      style={style}
    >
      <Animated.View style={{ transform: [{ scale }], opacity: disabled ? 0.45 : 1 }}>
        <LinearGradient
          colors={colorsArr}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.btn, { shadowColor: colorsArr[0], flexDirection: 'row', gap: 8 }]}
        >
          {icon && <Feather name={icon} size={17} color="#ffffff" />}
          <Text style={styles.btnText}>{label}</Text>
        </LinearGradient>
      </Animated.View>
    </Pressable>
  )
}

/** Selectable filter chip with active gradient state. */
export function Chip({
  label,
  active,
  onPress,
  grad = gradients.blue,
  icon,
}: {
  label: string
  active: boolean
  onPress: () => void
  grad?: readonly [string, string]
  icon?: IconName
}) {
  if (active) {
    return (
      <Pressable onPress={onPress}>
        <LinearGradient
          colors={grad}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.chip, icon ? styles.chipRow : null]}
        >
          {icon && <Feather name={icon} size={13} color="#ffffff" />}
          <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>{label}</Text>
        </LinearGradient>
      </Pressable>
    )
  }
  return (
    <Pressable onPress={onPress} style={[styles.chip, styles.chipIdle, icon ? styles.chipRow : null]}>
      {icon && <Feather name={icon} size={13} color={colors.muted} />}
      <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>{label}</Text>
    </Pressable>
  )
}

/** Number that animates (counts up) to its target value. */
export function CountUp({
  value,
  style,
  decimals = 0,
  suffix = '',
}: {
  value: number
  style?: any
  decimals?: number
  suffix?: string
}) {
  const a = useRef(new Animated.Value(0)).current
  const [display, setDisplay] = useState('0')
  useEffect(() => {
    const id = a.addListener(({ value: v }) => setDisplay(v.toFixed(decimals)))
    Animated.timing(a, {
      toValue: value,
      duration: 1100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
    return () => a.removeListener(id)
  }, [value, a, decimals])
  return <Text style={style}>{display}{suffix}</Text>
}

export function Pill({
  label,
  color,
  bg,
}: {
  label: string
  color: string
  bg?: string
}) {
  return (
    <View style={[styles.pill, { backgroundColor: bg ?? color + '22', borderColor: color + '55' }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={{ color, fontWeight: '800', fontSize: 11, letterSpacing: 0.3 }}>{label}</Text>
    </View>
  )
}

/** Explainability bar that animates its width and uses a gradient fill. */
export function AnimatedBar({ value, delay = 0 }: { value: number; delay?: number }) {
  const w = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(w, {
      toValue: Math.min(100, value * 130),
      duration: 900,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
  }, [value, delay, w])
  return (
    <View style={styles.barTrack}>
      <Animated.View style={{ height: '100%', width: w.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }}>
        <LinearGradient
          colors={gradients.danger}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ flex: 1, borderRadius: 999 }}
        />
      </Animated.View>
    </View>
  )
}

/** Animated circular risk gauge with gradient stroke + glow. */
export function RiskRing({ score, size = 120 }: { score: number; size?: number }) {
  const band = bandFor(score)
  const stroke = 11
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const progress = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(progress, {
      toValue: score / 100,
      duration: 1100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
  }, [score, progress])
  const offset = progress.interpolate({ inputRange: [0, 1], outputRange: [circ, 0] })
  const [g0, g1] = bandGradient[band]
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <SvgGrad id="rg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={g0} />
            <Stop offset="1" stopColor={g1} />
          </SvgGrad>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.bg3} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#rg)"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={offset as unknown as number}
        />
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <Text style={{ color: bandColor[band], fontSize: size * 0.3, fontWeight: '700' }}>
          {Math.round(score)}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1 }}>RISK</Text>
      </View>
    </View>
  )
}

/** Glowing gradient sparkline made of vertical bars. */
export function Sparkline({ data, height = 64 }: { data: number[]; height?: number }) {
  const max = Math.max(...data, 1)
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 1.5 }}>
      {data.map((v, i) => {
        const h = Math.max(5, (v / max) * 100)
        const hot = v / max > 0.66
        return (
          <LinearGradient
            key={i}
            colors={hot ? gradients.blue : ['#CBD9E8', '#E2ECDD']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ flex: 1, height: `${h}%`, borderRadius: 2, opacity: 0.45 + (v / max) * 0.55 }}
          />
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  glowWrap: {
    borderRadius: 28,
    shadowOpacity: 0.1,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 12 },
    elevation: 5,
  },
  glass: {
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  btn: {
    paddingVertical: 15,
    borderRadius: 20,
    alignItems: 'center',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  btnText: { color: '#ffffff', fontWeight: '700', fontSize: 15, letterSpacing: 0.3 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    marginRight: 8,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipIdle: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  barTrack: {
    height: 9,
    backgroundColor: colors.bg3,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 6,
  },
})
