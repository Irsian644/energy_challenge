/**
 * Operator V3 visual building blocks — premium, native, offline.
 * Built only on react-native-svg + Animated (no new chart deps).
 * Scoped to the Operator experience; nothing here is imported by other roles.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Path, Polyline, Stop } from 'react-native-svg'
import { colors, radius, shadow } from './theme'
import { Icon, type IconName } from './ui'

const AC = Animated.createAnimatedComponent(Circle)

function healthColor(score: number): string {
  if (score >= 75) return colors.low
  if (score >= 55) return colors.medium
  return colors.critical
}

/** Large animated radial gauge for the Grid Health Score. */
export function GridHealthGauge({
  score,
  size = 188,
  label,
  band,
}: {
  score: number
  size?: number
  label: string
  band: string
}) {
  const stroke = 16
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  // 270° sweep (gauge style), gap at the bottom.
  const sweep = 0.75
  const progress = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(progress, {
      toValue: score / 100,
      duration: 1100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
  }, [score, progress])
  const col = healthColor(score)
  const dash = circ * sweep
  // Animate the dashoffset from `dash` (empty arc) to 0 (full 270° sweep).
  const offset = progress.interpolate({ inputRange: [0, 1], outputRange: [dash, 0] })
  return (
    <View style={{ width: size, height: size * 0.82, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '135deg' }] }}>
        <Defs>
          <SvgGrad id="ghg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={col} />
            <Stop offset="1" stopColor={col + 'AA'} />
          </SvgGrad>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.bg3}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${dash} ${circ}`}
        />
        <AC
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ghg)"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${dash} ${circ}`}
          strokeDashoffset={offset as unknown as number}
        />
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <Text style={{ color: colors.text, fontSize: size * 0.26, fontWeight: '800', letterSpacing: -1 }}>
          {Math.round(score)}
        </Text>
        <View style={[gaugeStyles.bandPill, { backgroundColor: col + '1A' }]}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: col }} />
          <Text style={{ color: col, fontSize: 11, fontWeight: '800', letterSpacing: 0.2 }}>{band}</Text>
        </View>
        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', marginTop: 4 }}>{label}</Text>
      </View>
    </View>
  )
}

/** Small signed trend chip (▲/▼ value). */
export function TrendChip({ value, label, suffix = '%', invertGood = false }: { value: number; label?: string; suffix?: string; invertGood?: boolean }) {
  const up = value >= 0
  const good = invertGood ? !up : up
  const col = value === 0 ? colors.muted : good ? colors.low : colors.high
  return (
    <View style={[gaugeStyles.trendChip, { backgroundColor: col + '14' }]}>
      <Icon name={up ? 'trending-up' : 'trending-down'} size={11} color={col} />
      <Text style={{ color: col, fontSize: 11, fontWeight: '800' }}>
        {up ? '+' : ''}{Math.round(value)}{suffix}
      </Text>
      {label ? <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '600' }}>{label}</Text> : null}
    </View>
  )
}

/** Tappable metric tile for the operations snapshot grid. */
export function MetricTile({
  icon,
  label,
  value,
  color = colors.accent,
  onPress,
  delay = 0,
}: {
  icon: IconName
  label: string
  value: string | number
  color?: string
  onPress?: () => void
  delay?: number
}) {
  const a = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start()
  }, [a, delay])
  const scale = useRef(new Animated.Value(1)).current
  return (
    <Pressable
      style={{ flex: 1 }}
      onPress={onPress}
      onPressIn={() => Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, speed: 40 }).start()}
      onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 40 }).start()}
    >
      <Animated.View
        style={[
          gaugeStyles.tile,
          { opacity: a, transform: [{ scale }, { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] },
        ]}
      >
        <View style={[gaugeStyles.tileIcon, { backgroundColor: color + '16' }]}>
          <Icon name={icon} size={16} color={color} />
        </View>
        <Text style={gaugeStyles.tileValue}>{value}</Text>
        <Text style={gaugeStyles.tileLabel} numberOfLines={2}>{label}</Text>
      </Animated.View>
    </Pressable>
  )
}

/** Demand forecast line chart with a draggable/tappable readout. */
export function DemandChart({
  data,
  height = 130,
  peakHour,
  startHour,
}: {
  data: number[]
  height?: number
  peakHour: number
  startHour: number
}) {
  const [w, setW] = useState(0)
  const [sel, setSel] = useState<number | null>(null)
  const max = Math.max(...data, 1)
  const min = Math.min(...data, 0)
  const pad = 8
  const innerH = height - pad * 2

  const points = useMemo(() => {
    if (w === 0) return ''
    return data
      .map((v, i) => {
        const x = (i / (data.length - 1)) * w
        const y = pad + innerH - ((v - min) / (max - min || 1)) * innerH
        return `${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ')
  }, [data, w, innerH, max, min])

  const areaPath = useMemo(() => {
    if (w === 0) return ''
    const pts = data.map((v, i) => {
      const x = (i / (data.length - 1)) * w
      const y = pad + innerH - ((v - min) / (max - min || 1)) * innerH
      return [x, y]
    })
    const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
    return `${line} L${w} ${height} L0 ${height} Z`
  }, [data, w, innerH, max, min, height])

  const selX = sel != null && w ? (sel / (data.length - 1)) * w : 0
  const selY = sel != null ? pad + innerH - ((data[sel] - min) / (max - min || 1)) * innerH : 0

  return (
    <View>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        style={{ height, width: '100%' }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => {
          const x = e.nativeEvent.locationX
          setSel(Math.max(0, Math.min(data.length - 1, Math.round((x / (w || 1)) * (data.length - 1)))))
        }}
        onResponderMove={(e) => {
          const x = e.nativeEvent.locationX
          setSel(Math.max(0, Math.min(data.length - 1, Math.round((x / (w || 1)) * (data.length - 1)))))
        }}
        onResponderRelease={() => setSel(null)}
      >
        {w > 0 && (
          <Svg width={w} height={height}>
            <Defs>
              <SvgGrad id="dmd" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.accent} stopOpacity="0.28" />
                <Stop offset="1" stopColor={colors.accent} stopOpacity="0" />
              </SvgGrad>
            </Defs>
            <Path d={areaPath} fill="url(#dmd)" />
            <Polyline points={points} fill="none" stroke={colors.accent} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            {sel != null && (
              <>
                <Path d={`M${selX} ${pad} L${selX} ${height - pad}`} stroke={colors.muted2} strokeWidth={1} strokeDasharray="3 3" />
                <Circle cx={selX} cy={selY} r={5} fill={colors.accent} stroke="#fff" strokeWidth={2} />
              </>
            )}
          </Svg>
        )}
        {sel != null && (
          <View style={[gaugeStyles.tooltip, { left: Math.max(0, Math.min((w || 0) - 90, selX - 45)) }]}>
            <Text style={gaugeStyles.tooltipVal}>{data[sel]} MW</Text>
            <Text style={gaugeStyles.tooltipLbl}>{String((startHour + sel) % 24).padStart(2, '0')}:00</Text>
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        <Text style={gaugeStyles.axis}>{String(startHour % 24).padStart(2, '0')}:00</Text>
        <Text style={[gaugeStyles.axis, { color: colors.accent, fontWeight: '800' }]}>peak {String(peakHour).padStart(2, '0')}:00</Text>
        <Text style={gaugeStyles.axis}>+24h</Text>
      </View>
    </View>
  )
}

/** Animated load sparkline with a baseline + last-point dot. */
export function LoadSparkline({ data, color = colors.accent, height = 40, width = 96 }: { data: number[]; color?: string; height?: number; width?: number }) {
  const max = Math.max(...data, 100)
  const min = Math.min(...data, 0)
  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width
      const y = height - ((v - min) / (max - min || 1)) * height
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const lastX = width
  const lastY = height - ((data[data.length - 1] - min) / (max - min || 1)) * height
  return (
    <Svg width={width} height={height}>
      <Polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={lastX - 1.5} cy={lastY} r={3} fill={color} />
    </Svg>
  )
}

/** Vertical restoration timeline for outage detail. */
export function OutageTimeline({ stages }: { stages: { label: string; done: boolean; active: boolean }[] }) {
  return (
    <View>
      {stages.map((s, i) => {
        const col = s.done ? colors.low : s.active ? colors.accent : colors.muted2
        const last = i === stages.length - 1
        return (
          <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center' }}>
              <View style={[gaugeStyles.tlDot, { backgroundColor: s.done || s.active ? col : colors.surface, borderColor: col }]}>
                {s.done ? <Icon name="check" size={11} color="#fff" /> : s.active ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' }} /> : null}
              </View>
              {!last && <View style={[gaugeStyles.tlLine, { backgroundColor: s.done ? colors.low : colors.border }]} />}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 16 }}>
              <Text style={{ color: s.active ? colors.text : s.done ? colors.text : colors.muted, fontWeight: s.active ? '800' : '600', fontSize: 13.5 }}>{s.label}</Text>
              {s.active && <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '600', marginTop: 2 }}>in progress</Text>}
            </View>
          </View>
        )
      })}
    </View>
  )
}

/** Horizontal progress bar with label, animated. */
export function MeterBar({ value, color = colors.accent, height = 8 }: { value: number; color?: string; height?: number }) {
  const w = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(w, { toValue: Math.max(0, Math.min(100, value)), duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start()
  }, [value, w])
  return (
    <View style={{ height, backgroundColor: colors.bg3, borderRadius: 999, overflow: 'hidden' }}>
      <Animated.View style={{ height: '100%', borderRadius: 999, backgroundColor: color, width: w.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }} />
    </View>
  )
}

/** Status dot — optionally with a soft breathing pulse to feel "live". */
export function StatusDot({ color, size = 8, live = false }: { color: string; size?: number; live?: boolean }) {
  const pulse = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!live) return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [live, pulse])
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {live && (
        <Animated.View
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }],
          }}
        />
      )}
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </View>
  )
}

/**
 * Premium pressable card wrapper — spring scale + shadow lift on press.
 * Tactile, not playful. Wrap any operator card to make it feel "alive".
 */
export function PressableCard({
  children,
  onPress,
  style,
  haptic,
}: {
  children: React.ReactNode
  onPress?: () => void
  style?: ViewStyle
  haptic?: () => void
}) {
  const scale = useRef(new Animated.Value(1)).current
  // Native-driven scale only. (Shadow is kept static — animating shadow* needs
  // the JS driver, and mixing it with a native transform on the same node
  // throws "is not supported by native animated module".)
  const animate = (pressed: boolean) => {
    Animated.spring(scale, { toValue: pressed ? 0.975 : 1, useNativeDriver: true, speed: 50, bounciness: 0 }).start()
  }
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => { animate(true); haptic?.() }}
      onPressOut={() => animate(false)}
    >
      <Animated.View
        style={[
          {
            transform: [{ scale }],
            shadowOpacity: 0.07,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 4 },
            shadowColor: '#1F2D26',
            elevation: 3,
          },
          style,
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  )
}

/** Number that animates (count-up) into place on mount. */
export function AnimatedNumber({
  value,
  decimals = 0,
  suffix = '',
  style,
  duration = 900,
}: {
  value: number
  decimals?: number
  suffix?: string
  style?: any
  duration?: number
}) {
  const a = useRef(new Animated.Value(0)).current
  const [display, setDisplay] = useState('0')
  useEffect(() => {
    const id = a.addListener(({ value: v }) => setDisplay(v.toFixed(decimals)))
    Animated.timing(a, { toValue: value, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start()
    return () => a.removeListener(id)
  }, [value, a, decimals, duration])
  return <Text style={style}>{display}{suffix}</Text>
}

/** Shimmer skeleton block for premium loading states. */
export function Shimmer({ width = '100%', height = 16, radius: rad = 12, style }: { width?: number | `${number}%`; height?: number; radius?: number; style?: ViewStyle }) {
  const x = useRef(new Animated.Value(-1)).current
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(x, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }))
    loop.start()
    return () => loop.stop()
  }, [x])
  return (
    <View style={[{ width, height, borderRadius: rad, backgroundColor: colors.bg3, overflow: 'hidden' }, style]}>
      <Animated.View
        style={{
          ...StyleSheet.absoluteFillObject,
          opacity: 0.5,
          backgroundColor: colors.surface,
          transform: [{ translateX: x.interpolate({ inputRange: [-1, 1], outputRange: [-220, 220] }) }, { rotate: '12deg' }],
        }}
      />
    </View>
  )
}

/** Premium empty state — soft medallion, calm operational message. */
export function PremiumEmpty({ icon = 'check-circle', title, hint, tint = colors.low }: { icon?: IconName; title: string; hint?: string; tint?: string }) {
  const a = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.spring(a, { toValue: 1, useNativeDriver: true, speed: 12, bounciness: 6 }).start()
  }, [a])
  return (
    <Animated.View style={{ alignItems: 'center', paddingVertical: 30, opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }}>
      <View style={[gaugeStyles.emptyMedallion, { backgroundColor: tint + '14' }]}>
        <View style={[gaugeStyles.emptyMedallionInner, { backgroundColor: tint + '1F' }]}>
          <Icon name={icon} size={26} color={tint} />
        </View>
      </View>
      <Text style={gaugeStyles.emptyTitle}>{title}</Text>
      {hint ? <Text style={gaugeStyles.emptyHint}>{hint}</Text> : null}
    </Animated.View>
  )
}

const gaugeStyles = StyleSheet.create({
  bandPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, marginTop: 8 },
  trendChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  tile: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    minHeight: 92,
    ...shadow.sm,
  },
  tileIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  tileValue: { color: colors.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  tileLabel: { color: colors.muted, fontSize: 11, fontWeight: '600', marginTop: 2, lineHeight: 14 },
  tooltip: {
    position: 'absolute',
    top: 0,
    backgroundColor: colors.text,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    alignItems: 'center',
    minWidth: 80,
  },
  tooltipVal: { color: '#fff', fontWeight: '800', fontSize: 13 },
  tooltipLbl: { color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '600' },
  axis: { color: colors.muted2, fontSize: 10, fontWeight: '600' },
  tlDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tlLine: { width: 2, flex: 1, minHeight: 20, marginVertical: 2 },
  emptyMedallion: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyMedallionInner: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  emptyHint: { color: colors.muted, fontSize: 12.5, marginTop: 6, textAlign: 'center', lineHeight: 18, maxWidth: 240 },
})

export { healthColor }
