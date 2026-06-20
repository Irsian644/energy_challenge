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
import { LinearGradient } from 'expo-linear-gradient'
import { Feather } from '@expo/vector-icons'
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Stop } from 'react-native-svg'
import { bandColor, bandFor, bandGradient, bandSoft, colors, gradients, radius, shadow, space, type } from './theme'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

export type IconName = keyof typeof Feather.glyphMap

/** Lightweight line icon (Feather, ~2px stroke) — matches the Upstream reference. */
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
  from = 14,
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
      duration: 460,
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

/**
 * Premium solid card — soft off-white/white surface, large radius, gentle
 * neutral shadow. (Named GlassCard for back-compat; `glow`/`intensity` are
 * accepted but no longer render a colored glow — kept so callers don't break.)
 */
export function GlassCard({
  children,
  style,
  glow,
  intensity,
  pad = space.xl,
}: {
  children: ReactNode
  style?: ViewStyle
  glow?: string
  intensity?: number
  pad?: number
}) {
  void glow
  void intensity
  return <View style={[styles.card, { padding: pad }, style]}>{children}</View>
}

/** Plain alias for new code. */
export const Card = GlassCard

/** Primary gradient button with a press-scale spring. */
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
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 40, bounciness: 6 }).start()
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => spring(0.97)}
      onPressOut={() => spring(1)}
      disabled={disabled}
      style={style}
    >
      <Animated.View style={{ transform: [{ scale }], opacity: disabled ? 0.45 : 1 }}>
        <LinearGradient
          colors={colorsArr}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.btn, { shadowColor: colorsArr[0] }]}
        >
          {icon && <Feather name={icon} size={17} color="#ffffff" />}
          <Text style={styles.btnText}>{label}</Text>
        </LinearGradient>
      </Animated.View>
    </Pressable>
  )
}

/** Secondary / outline button (soft surface, ink label). */
export function SoftButton({
  label,
  onPress,
  icon,
  style,
  color = colors.accent,
}: {
  label: string
  onPress: () => void
  icon?: IconName
  style?: ViewStyle
  color?: string
}) {
  const scale = useRef(new Animated.Value(1)).current
  const spring = (to: number) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 40, bounciness: 6 }).start()
  return (
    <Pressable onPress={onPress} onPressIn={() => spring(0.97)} onPressOut={() => spring(1)} style={style}>
      <Animated.View style={[styles.softBtn, { transform: [{ scale }] }]}>
        {icon && <Feather name={icon} size={16} color={color} />}
        <Text style={[styles.softBtnText, { color }]}>{label}</Text>
      </Animated.View>
    </Pressable>
  )
}

/** Selectable filter chip — soft active state (teal tint), calm idle. */
export function Chip({
  label,
  active,
  onPress,
  grad,
  icon,
}: {
  label: string
  active: boolean
  onPress: () => void
  grad?: readonly [string, string]
  icon?: IconName
}) {
  const tint = grad?.[0] ?? colors.accent
  if (active) {
    return (
      <Pressable onPress={onPress} style={[styles.chip, styles.chipRow, { backgroundColor: tint }]}>
        {icon && <Feather name={icon} size={13} color="#ffffff" />}
        <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 12.5 }}>{label}</Text>
      </Pressable>
    )
  }
  return (
    <Pressable onPress={onPress} style={[styles.chip, styles.chipIdle, styles.chipRow]}>
      {icon && <Feather name={icon} size={13} color={colors.muted} />}
      <Text style={{ color: colors.muted, fontWeight: '600', fontSize: 12.5 }}>{label}</Text>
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
      duration: 1000,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
    return () => a.removeListener(id)
  }, [value, a, decimals])
  return <Text style={style}>{display}{suffix}</Text>
}

/** Soft status pill — tinted background, colored dot + label. */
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
    <View style={[styles.pill, { backgroundColor: bg ?? color + '1A' }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={{ color, fontWeight: '700', fontSize: 11, letterSpacing: 0.2 }}>{label}</Text>
    </View>
  )
}

/** Section header row — title + optional trailing action ("View all"). */
export function SectionHeader({
  title,
  action,
  onAction,
  style,
}: {
  title: string
  action?: string
  onAction?: () => void
  style?: ViewStyle
}) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

/** Horizontal progress/contribution bar that animates its width. */
export function AnimatedBar({
  value,
  delay = 0,
  color = colors.accent,
  scale = 130,
}: {
  value: number
  delay?: number
  color?: string
  scale?: number
}) {
  const w = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(w, {
      toValue: Math.min(100, value * scale),
      duration: 800,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
  }, [value, delay, w, scale])
  return (
    <View style={styles.barTrack}>
      <Animated.View
        style={{
          height: '100%',
          borderRadius: radius.pill,
          backgroundColor: color,
          width: w.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
        }}
      />
    </View>
  )
}

/** Clean donut/ring gauge — solid teal track, calm center label. */
export function RiskRing({ score, size = 120 }: { score: number; size?: number }) {
  const band = bandFor(score)
  const stroke = 12
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const progress = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(progress, {
      toValue: score / 100,
      duration: 1000,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
  }, [score, progress])
  const offset = progress.interpolate({ inputRange: [0, 1], outputRange: [circ, 0] })
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.bg3} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={bandColor[band]}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={offset as unknown as number}
        />
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <Text style={{ color: colors.text, fontSize: size * 0.3, fontWeight: '700' }}>
          {Math.round(score)}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1, fontWeight: '600' }}>RISK</Text>
      </View>
    </View>
  )
}

/**
 * Multi-segment donut (like the reference "Projects Summary" ring).
 * `segments` is a list of { value, color }. Renders a center label.
 */
export function Donut({
  segments,
  size = 120,
  stroke = 16,
  centerTop,
  centerBottom,
}: {
  segments: { value: number; color: string }[]
  size?: number
  stroke?: number
  centerTop?: string
  centerBottom?: string
}) {
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const total = segments.reduce((s, x) => s + x.value, 0) || 1
  let acc = 0
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.bg3} strokeWidth={stroke} fill="none" />
        {segments.map((seg, i) => {
          const frac = seg.value / total
          const dash = frac * circ
          const el = (
            <Circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={seg.color}
              strokeWidth={stroke}
              strokeLinecap="butt"
              fill="none"
              strokeDasharray={`${dash} ${circ - dash}`}
              strokeDashoffset={-acc}
            />
          )
          acc += dash
          return el
        })}
      </Svg>
      {(centerTop || centerBottom) && (
        <View style={{ position: 'absolute', alignItems: 'center' }}>
          {centerTop ? <Text style={{ color: colors.text, fontSize: size * 0.26, fontWeight: '700' }}>{centerTop}</Text> : null}
          {centerBottom ? <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '600' }}>{centerBottom}</Text> : null}
        </View>
      )}
    </View>
  )
}

/** Soft sparkline — calm teal bars over a neutral baseline. */
export function Sparkline({ data, height = 64 }: { data: number[]; height?: number }) {
  const max = Math.max(...data, 1)
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 3 }}>
      {data.map((v, i) => {
        const h = Math.max(6, (v / max) * 100)
        const hot = v / max > 0.66
        return (
          <View
            key={i}
            style={{
              flex: 1,
              height: `${h}%`,
              borderRadius: 4,
              backgroundColor: hot ? colors.accent : colors.accentSoft,
            }}
          />
        )
      })}
    </View>
  )
}

/** Empty state — soft icon medallion, title + hint. */
export function EmptyState({
  icon = 'inbox',
  title,
  hint,
  style,
}: {
  icon?: IconName
  title: string
  hint?: string
  style?: ViewStyle
}) {
  return (
    <View style={[styles.empty, style]}>
      <View style={styles.emptyIcon}>
        <Feather name={icon} size={26} color={colors.accent} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {hint ? <Text style={styles.emptyHint}>{hint}</Text> : null}
    </View>
  )
}

/** Shimmering skeleton block for loading states. */
export function Skeleton({
  width = '100%',
  height = 16,
  radius: rad = radius.sm,
  style,
}: {
  width?: number | `${number}%`
  height?: number
  radius?: number
  style?: ViewStyle
}) {
  const a = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(a, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(a, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [a])
  return (
    <Animated.View
      style={[
        { width, height, borderRadius: rad, backgroundColor: colors.bg3, opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) },
        style,
      ]}
    />
  )
}

/** Card-shaped skeleton placeholder used in lists. */
export function SkeletonCard() {
  return (
    <View style={[styles.card, { padding: space.xl, marginHorizontal: space.lg, marginTop: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md }]}>
      <Skeleton width={52} height={52} radius={radius.md} />
      <View style={{ flex: 1, gap: 8 }}>
        <Skeleton width={'70%'} height={14} />
        <Skeleton width={'45%'} height={11} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.md,
  },
  btn: {
    flexDirection: 'row',
    gap: space.sm,
    paddingVertical: 15,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.sm,
    shadowOpacity: 0.18,
  },
  btnText: { color: '#ffffff', fontWeight: '700', fontSize: 15, letterSpacing: 0.2 },
  softBtn: {
    flexDirection: 'row',
    gap: space.sm,
    paddingVertical: 14,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.sm,
  },
  softBtnText: { fontWeight: '700', fontSize: 14.5, letterSpacing: 0.2 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    marginRight: space.sm,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipIdle: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { ...type.h2, color: colors.text },
  sectionAction: { color: colors.accent, fontWeight: '700', fontSize: 13 },
  barTrack: {
    height: 8,
    backgroundColor: colors.bg3,
    borderRadius: radius.pill,
    overflow: 'hidden',
    marginTop: 6,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: space.xxxl,
    paddingHorizontal: space.xl,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.xl,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.lg,
  },
  emptyTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  emptyHint: { color: colors.muted, fontSize: 13, marginTop: 6, textAlign: 'center', lineHeight: 18 },
})
