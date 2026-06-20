import { useEffect, useMemo, useRef } from 'react'
import { Animated, Pressable, View } from 'react-native'
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg'
import type { Case } from './data'
import { bandColor, bandFor, colors } from './theme'

// Albania bounding box (lon/lat) used to project geo coords into the frame.
const LAT_MIN = 39.55
const LAT_MAX = 42.7
const LON_MIN = 19.1
const LON_MAX = 21.15

// Simplified Albania border (lon, lat), clockwise from the northern cap. Enough
// detail to read unmistakably as the country, cheap enough to render as one path.
const ALBANIA: [number, number][] = [
  [19.75, 42.66],
  [20.02, 42.55],
  [20.07, 42.32],
  [20.56, 41.94],
  [20.52, 41.58],
  [20.62, 41.28],
  [20.78, 40.9],
  [21.05, 40.87],
  [20.78, 40.55],
  [20.42, 40.27],
  [20.31, 40.07],
  [20.22, 39.69],
  [20.0, 39.8],
  [19.98, 40.1],
  [19.45, 40.47],
  [19.31, 40.43],
  [19.4, 40.65],
  [19.55, 40.95],
  [19.45, 41.31],
  [19.45, 41.55],
  [19.58, 41.78],
  [19.37, 41.85],
  [19.35, 42.2],
  [19.45, 42.5],
]

const AnimatedG = Animated.createAnimatedComponent(G)

export default function GeoMap({
  cases,
  width,
  height = 360,
  onSelect,
  focusId,
}: {
  cases: Case[]
  width: number
  height?: number
  onSelect: (c: Case) => void
  /** When set, emphasize this case (e.g. case detail location card). */
  focusId?: string
}) {
  const pad = 18

  const project = useMemo(() => {
    const w = width - pad * 2
    const h = height - pad * 2
    return (lon: number, lat: number) => ({
      x: pad + ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * w,
      y: pad + ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * h,
    })
  }, [width, height])

  const landPath = useMemo(() => {
    const d = ALBANIA.map(([lon, lat], i) => {
      const { x, y } = project(lon, lat)
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
    }).join(' ')
    return `${d} Z`
  }, [project])

  const pts = useMemo(
    () =>
      cases.map((c) => {
        const { x, y } = project(c.lon, c.lat)
        return { c, x, y, band: bandFor(c.risk_score), focus: focusId ? c.id === focusId : cases.length === 1 }
      }),
    [cases, project, focusId],
  )

  // Top hotspot districts by mean risk — labelled on the map so the operator can
  // read where anomalies concentrate, not just see scattered dots.
  const hotspots = useMemo(() => {
    const groups = new Map<string, { x: number; y: number; n: number; risk: number }>()
    for (const p of pts) {
      const g = groups.get(p.c.district) ?? { x: 0, y: 0, n: 0, risk: 0 }
      g.x += p.x
      g.y += p.y
      g.n += 1
      g.risk += p.c.risk_score
      groups.set(p.c.district, g)
    }
    return [...groups.entries()]
      .map(([district, g]) => ({
        district,
        x: g.x / g.n,
        y: g.y / g.n,
        count: g.n,
        avgRisk: g.risk / g.n,
      }))
      .filter((h) => h.avgRisk >= 55)
      .sort((a, b) => b.avgRisk - a.avgRisk)
      .slice(0, 3)
  }, [pts])

  // Smooth, native-driven pulse for the risk halos — no per-frame React renders.
  const pulse = useRef(new Animated.Value(0)).current
  useEffect(() => {
    // JS driver: react-native-svg props aren't supported by the native animated
    // module, so the group opacity must animate on the JS thread.
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0, duration: 1400, useNativeDriver: false }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [pulse])
  const haloOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.32, 0.7] })

  const grid = [0.25, 0.5, 0.75]

  return (
    <View style={{ borderRadius: 24, overflow: 'hidden' }}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="sea" cx="50%" cy="38%" r="80%">
            <Stop offset="0" stopColor="#E8F1F0" />
            <Stop offset="1" stopColor="#E0EAE6" />
          </RadialGradient>
          <RadialGradient id="g-critical" cx="50%" cy="50%" r="60%">
            <Stop offset="0" stopColor={bandColor.critical} stopOpacity="0.9" />
            <Stop offset="0.6" stopColor={bandColor.critical} stopOpacity="0.32" />
            <Stop offset="1" stopColor={bandColor.critical} stopOpacity="0.04" />
          </RadialGradient>
          <RadialGradient id="g-high" cx="50%" cy="50%" r="60%">
            <Stop offset="0" stopColor={bandColor.high} stopOpacity="0.85" />
            <Stop offset="0.6" stopColor={bandColor.high} stopOpacity="0.28" />
            <Stop offset="1" stopColor={bandColor.high} stopOpacity="0.04" />
          </RadialGradient>
          <RadialGradient id="g-medium" cx="50%" cy="50%" r="60%">
            <Stop offset="0" stopColor={bandColor.medium} stopOpacity="0.8" />
            <Stop offset="0.6" stopColor={bandColor.medium} stopOpacity="0.24" />
            <Stop offset="1" stopColor={bandColor.medium} stopOpacity="0.04" />
          </RadialGradient>
          <RadialGradient id="g-low" cx="50%" cy="50%" r="60%">
            <Stop offset="0" stopColor={bandColor.low} stopOpacity="0.7" />
            <Stop offset="0.6" stopColor={bandColor.low} stopOpacity="0.2" />
            <Stop offset="1" stopColor={bandColor.low} stopOpacity="0.04" />
          </RadialGradient>
        </Defs>

        {/* Sea / frame */}
        <Rect x={0} y={0} width={width} height={height} fill="url(#sea)" rx={22} />

        {/* Albania landmass */}
        <Path
          d={landPath}
          fill={colors.surface}
          stroke={colors.accent}
          strokeOpacity={0.45}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />

        {/* Coordinate grid (clipped to land by the path drawn above visually) */}
        {grid.map((g) => (
          <Line
            key={`v${g}`}
            x1={width * g}
            y1={0}
            x2={width * g}
            y2={height}
            stroke={colors.glassBorder}
            strokeWidth={0.8}
            opacity={0.25}
            strokeDasharray="4,5"
          />
        ))}
        {grid.map((g) => (
          <Line
            key={`h${g}`}
            x1={0}
            y1={height * g}
            x2={width}
            y2={height * g}
            stroke={colors.glassBorder}
            strokeWidth={0.8}
            opacity={0.25}
            strokeDasharray="4,5"
          />
        ))}

        {/* Pulsing risk halos (anomaly heat) — animated as one group, no re-render */}
        <AnimatedG opacity={haloOpacity}>
          {pts.map(({ c, x, y, band }) => {
            if (c.risk_score < 50) return null
            const r = 16 + (c.risk_score / 100) * 26
            return <Circle key={`halo-${c.id}`} cx={x} cy={y} r={r} fill={`url(#g-${band})`} />
          })}
        </AnimatedG>

        {/* Static outer rings on the most severe cases */}
        {pts.map(({ c, x, y, band }) => {
          if (c.risk_score < 75) return null
          const r = 16 + (c.risk_score / 100) * 26
          return (
            <Circle
              key={`ring-${c.id}`}
              cx={x}
              cy={y}
              r={r + 8}
              fill="none"
              stroke={bandColor[band]}
              strokeWidth={1}
              opacity={0.35}
            />
          )
        })}

        {/* Customer nodes */}
        {pts.map(({ c, x, y, band, focus }) => {
          const r = focus ? 10 + (c.risk_score / 100) * 8 : 5 + (c.risk_score / 100) * 7
          const isHigh = c.risk_score >= 75 || focus
          return (
            <G key={c.id}>
              {isHigh && <Circle cx={x} cy={y} r={r + (focus ? 10 : 3)} fill={bandColor[band]} opacity={focus ? 0.22 : 0.15} />}
              {focus && (
                <Circle cx={x} cy={y} r={r + 14} fill="none" stroke={bandColor[band]} strokeWidth={1.5} opacity={0.45} strokeDasharray="4,4" />
              )}
              <Circle
                cx={x}
                cy={y}
                r={r}
                fill={bandColor[band]}
                stroke="#ffffff"
                strokeWidth={focus ? 3 : isHigh ? 2 : 1}
                opacity={0.98}
              />
              <Circle cx={x - r / 3} cy={y - r / 3} r={r * 0.38} fill="#ffffff" opacity={0.45} />
            </G>
          )
        })}

        {/* Hotspot district labels */}
        {hotspots.map((h) => (
          <G key={`label-${h.district}`}>
            <SvgText
              x={h.x}
              y={h.y - 16}
              fontSize={11}
              fontWeight="700"
              textAnchor="middle"
              fill="none"
              stroke="#ffffff"
              strokeWidth={3}
              strokeOpacity={0.85}
            >
              {h.district}
            </SvgText>
            <SvgText
              x={h.x}
              y={h.y - 16}
              fill={colors.text}
              fontSize={11}
              fontWeight="700"
              textAnchor="middle"
            >
              {h.district}
            </SvgText>
          </G>
        ))}
      </Svg>

      {/* Touch overlay: select the nearest case to the tap */}
      <Pressable
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        onPress={(e) => {
          const { locationX, locationY } = e.nativeEvent
          let nearest: Case | null = null
          let minDist = 30
          pts.forEach(({ c, x, y }) => {
            const dist = Math.sqrt((locationX - x) ** 2 + (locationY - y) ** 2)
            if (dist < minDist) {
              nearest = c
              minDist = dist
            }
          })
          if (nearest) onSelect(nearest)
        }}
      />
    </View>
  )
}
