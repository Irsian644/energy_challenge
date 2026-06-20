import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ViewStyle,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Feather from '@expo/vector-icons/Feather'
import Svg, { Circle } from 'react-native-svg'
import { bandColor, bandFor, colors, gradients, radius, shadow, space, type } from './theme'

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
 * Premium card — glass surface with optional accent glow strip.
 */
export function GlassCard({
  children,
  style,
  glow,
  intensity = 1,
  pad = space.xl,
  glass = false,
}: {
  children: ReactNode
  style?: ViewStyle
  glow?: string
  intensity?: number
  pad?: number
  glass?: boolean
}) {
  const tint = glow ?? colors.accent
  return (
    <View
      style={[
        styles.card,
        glass && styles.cardGlass,
        glow ? { borderColor: tint + '28' } : null,
        style,
      ]}
    >
      {glow ? (
        <View
          pointerEvents="none"
          style={[
            styles.cardGlowStrip,
            { backgroundColor: tint, opacity: 0.12 * intensity },
          ]}
        />
      ) : null}
      <View style={{ padding: pad }}>{children}</View>
    </View>
  )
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

/** Fast 2D horizontal bar — used in lists & operator dashboards. */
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
      duration: 700,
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

/** SVG risk ring — lightweight, no WebGL. */
export function RiskRing({ score, size = 120 }: { score: number; size?: number }) {
  const band = bandFor(score)
  const stroke = 12
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const progress = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(progress, {
      toValue: score / 100,
      duration: 900,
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
        <Text style={{ color: colors.text, fontSize: size * 0.3, fontWeight: '700' }}>{Math.round(score)}</Text>
        <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1, fontWeight: '600' }}>RISK</Text>
      </View>
    </View>
  )
}

/** Multi-segment SVG donut. */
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

/** Fast 2D sparkline bars. */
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

/** Placeholder while 3D charts load. */
export function ChartSkeleton({
  height = 120,
  radius: rad = radius.lg,
}: {
  height?: number
  radius?: number
}) {
  const a = useRef(new Animated.Value(0.45)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(a, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(a, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [a])
  return (
    <Animated.View
      style={{
        height,
        borderRadius: rad,
        backgroundColor: colors.surfaceSoft,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: a,
      }}
    />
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

/** Floating animated bubble for 3D effect */
export function FloatingBubble({
  size = 40,
  color = colors.cyan,
  delay = 0,
  duration = 4000,
  style,
}: {
  size?: number
  color?: string
  delay?: number
  duration?: number
  style?: ViewStyle
}) {
  const y = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(y, {
          toValue: -100,
          duration,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
          delay,
        }),
        Animated.timing(y, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    ).start()
  }, [y, duration, delay])

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          opacity: 0.3,
          transform: [{ translateY: y }],
        },
        style,
      ]}
    />
  )
}

/** Pulsing animated button with ring effect */
export function PulseButton({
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
  const pulseAnim = useRef(new Animated.Value(1)).current

  useEffect(() => {
    if (!disabled) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      ).start()
    }
  }, [pulseAnim, disabled])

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
      <Animated.View
        style={{
          transform: [{ scale: pulseAnim }],
          opacity: disabled ? 0.4 : 1,
        }}
      >
        <Animated.View style={{ transform: [{ scale }] }}>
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
      </Animated.View>
    </Pressable>
  )
}

/** Enhanced 3D card with rotation and depth effect */
export function DepthCard({
  children,
  style,
  onPress,
  depth = 8,
}: {
  children: ReactNode
  style?: ViewStyle
  onPress?: () => void
  depth?: number
}) {
  const translateY = useRef(new Animated.Value(0)).current

  const handlePressIn = () => {
    Animated.timing(translateY, {
      toValue: depth / 2,
      duration: 100,
      useNativeDriver: true,
    }).start()
  }

  const handlePressOut = () => {
    Animated.timing(translateY, {
      toValue: 0,
      duration: 100,
      useNativeDriver: true,
    }).start()
  }

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={style}
    >
      <Animated.View
        style={{
          transform: [{ translateY }],
          overflow: 'hidden',
        }}
      >
        <View style={[styles.card, { padding: space.xl }]}>{children}</View>
        <View
          style={{
            position: 'absolute',
            bottom: -depth,
            left: 0,
            right: 0,
            height: depth,
            backgroundColor: colors.bg3,
            borderRadius: radius.xxl,
          }}
        />
      </Animated.View>
    </Pressable>
  )
}

/** Animated glow ring effect */
export function GlowRing({
  size = 100,
  color = colors.cyan,
  delay = 0,
}: {
  size?: number
  color?: string
  delay?: number
}) {
  const scale = useRef(new Animated.Value(0.8)).current
  const opacity = useRef(new Animated.Value(1)).current

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(scale, {
            toValue: 1.2,
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
            delay,
          }),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
            delay,
          }),
        ]),
        Animated.parallel([
          Animated.timing(scale, {
            toValue: 0.8,
            duration: 0,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 1,
            duration: 0,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ).start()
  }, [scale, opacity, delay])

  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: color,
        transform: [{ scale }],
        opacity,
        position: 'absolute',
      }}
    />
  )
}

/** Shared floating tab bar — glass pill with active gradient highlight. */
export function FloatingTabBar<T extends string>({
  items,
  active,
  onSelect,
  badge,
  accent = colors.accent,
}: {
  items: { key: T; icon: IconName; label: string }[]
  active: T
  onSelect: (k: T) => void
  badge?: Partial<Record<T, number>>
  accent?: string
}) {
  return (
    <View style={tabStyles.wrap}>
      <View style={tabStyles.bar}>
        {items.map((it) => {
          const isActive = active === it.key
          const count = badge?.[it.key]
          return (
            <TouchableOpacity
              key={it.key}
              style={tabStyles.item}
              onPress={() => onSelect(it.key)}
              activeOpacity={0.85}
            >
              {isActive ? (
                <LinearGradient
                  colors={[accent, accent + 'CC']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[tabStyles.activeBg, tabStyles.activeBgSolid]}
                />
              ) : null}
              <Icon name={it.icon} size={20} color={isActive ? '#ffffff' : colors.muted2} />
              <Text
                style={[
                  tabStyles.label,
                  { color: isActive ? '#ffffff' : colors.muted2, fontWeight: isActive ? '800' : '600' },
                ]}
                numberOfLines={1}
              >
                {it.label}
              </Text>
              {count != null && count > 0 ? (
                <View style={[tabStyles.badge, { backgroundColor: colors.high }]}>
                  <Text style={tabStyles.badgeText}>{count > 9 ? '9+' : count}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
}

/** Compact screen title row with optional subtitle. */
export function ScreenHeader({
  title,
  subtitle,
  right,
  style,
}: {
  title: string
  subtitle?: string
  right?: ReactNode
  style?: ViewStyle
}) {
  return (
    <View style={[tabStyles.screenHeader, style]}>
      <View style={{ flex: 1 }}>
        <Text style={tabStyles.screenTitle}>{title}</Text>
        {subtitle ? <Text style={tabStyles.screenSub}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  )
}

/** Brand pill for role screens. */
export function BrandPill({ label, icon, grad = gradients.blue }: { label: string; icon: IconName; grad?: readonly [string, string] }) {
  return (
    <View style={tabStyles.brandPill}>
      <LinearGradient colors={grad} style={tabStyles.brandIcon}>
        <Icon name={icon} size={14} color="#ffffff" />
      </LinearGradient>
      <Text style={tabStyles.brandText}>{label}</Text>
    </View>
  )
}

/** Inline stat strip — cleaner than multiple KPI cards. */
export function StatStrip({
  items,
}: {
  items: { label: string; value: string | number; color?: string }[]
}) {
  return (
    <View style={tabStyles.statStrip}>
      {items.map((item, i) => (
        <View key={i} style={[tabStyles.statCell, i > 0 && tabStyles.statCellBorder]}>
          <Text style={[tabStyles.statValue, item.color ? { color: item.color } : null]}>{item.value}</Text>
          <Text style={tabStyles.statLabel}>{item.label}</Text>
        </View>
      ))}
    </View>
  )
}

const tabStyles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    bottom: 22,
    left: 14,
    right: 14,
    ...shadow.lg,
  },
  bar: {
    flexDirection: 'row',
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.surface,
    paddingVertical: 8,
    paddingHorizontal: 6,
    overflow: 'hidden',
    ...shadow.lg,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    position: 'relative',
    minHeight: 52,
  },
  activeBg: {
    position: 'absolute',
    top: 4,
    left: 3,
    right: 3,
    bottom: 4,
    borderRadius: radius.lg,
    marginHorizontal: 0,
  },
  activeBgSolid: {
    shadowColor: '#1C2A24',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  label: { fontSize: 9.5, letterSpacing: 0.15 },
  badge: {
    position: 'absolute',
    top: 0,
    right: '18%',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: '#ffffff', fontSize: 9, fontWeight: '800' },
  screenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  screenTitle: { ...type.title, color: colors.text },
  screenSub: { color: colors.muted, fontSize: 12.5, marginTop: 3 },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: 10,
    ...shadow.sm,
  },
  brandIcon: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: { color: colors.text, fontSize: 12, fontWeight: '800', letterSpacing: 0.3 },
  statStrip: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadow.sm,
  },
  statCell: { flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 8 },
  statCellBorder: { borderLeftWidth: 1, borderLeftColor: colors.border },
  statValue: { color: colors.text, fontSize: 22, fontWeight: '800' },
  statLabel: { color: colors.muted, fontSize: 10.5, fontWeight: '600', marginTop: 4, textAlign: 'center' },
})

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadow.md,
  },
  cardGlass: {
    backgroundColor: colors.glass,
    borderColor: colors.glassBorder,
  },
  cardGlowStrip: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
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
