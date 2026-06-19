import { useMemo } from 'react'
import { View } from 'react-native'
import Svg, {
  Circle,
  Defs,
  Line,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg'
import type { Case } from './data'
import { bandColor, bandFor, colors } from './theme'

// Albania bounding box.
const LAT_MIN = 39.6
const LAT_MAX = 42.7
const LON_MIN = 19.2
const LON_MAX = 21.1

export default function GeoMap({
  cases,
  width,
  height = 360,
  onSelect,
}: {
  cases: Case[]
  width: number
  height?: number
  onSelect: (c: Case) => void
}) {
  const pad = 18
  const pts = useMemo(
    () =>
      cases.map((c) => {
        const x = pad + ((c.lon - LON_MIN) / (LON_MAX - LON_MIN)) * (width - pad * 2)
        const y =
          pad + ((LAT_MAX - c.lat) / (LAT_MAX - LAT_MIN)) * (height - pad * 2)
        return { c, x, y }
      }),
    [cases, width, height],
  )

  const grid = [0.25, 0.5, 0.75]

  return (
    <View style={{ borderRadius: 22, overflow: 'hidden' }}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="bg" cx="50%" cy="40%" r="75%">
            <Stop offset="0" stopColor="#E4EEF6" />
            <Stop offset="1" stopColor="#E6EECB" />
          </RadialGradient>
          {(['critical', 'high', 'medium', 'low'] as const).map((b) => (
            <RadialGradient key={b} id={`g-${b}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={bandColor[b]} stopOpacity="0.9" />
              <Stop offset="1" stopColor={bandColor[b]} stopOpacity="0" />
            </RadialGradient>
          ))}
        </Defs>

        <Rect x={0} y={0} width={width} height={height} fill="url(#bg)" rx={22} />

        {/* faint coordinate grid */}
        {grid.map((g) => (
          <Line
            key={`v${g}`}
            x1={width * g}
            y1={0}
            x2={width * g}
            y2={height}
            stroke={colors.glassBorder}
            strokeWidth={1}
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
            strokeWidth={1}
          />
        ))}

        {/* glow halos for high-risk */}
        {pts.map(({ c, x, y }) => {
          const band = bandFor(c.risk_score)
          if (c.risk_score < 55) return null
          const r = 14 + (c.risk_score / 100) * 22
          return <Circle key={`halo-${c.id}`} cx={x} cy={y} r={r} fill={`url(#g-${band})`} />
        })}

        {/* nodes */}
        {pts.map(({ c, x, y }) => {
          const band = bandFor(c.risk_score)
          const r = 4 + (c.risk_score / 100) * 6
          return (
            <Circle
              key={c.id}
              cx={x}
              cy={y}
              r={r}
              fill={bandColor[band]}
              stroke="#ffffff"
              strokeWidth={c.risk_score >= 75 ? 1.5 : 0.5}
              opacity={0.95}
              onPress={() => onSelect(c)}
            />
          )
        })}
      </Svg>
    </View>
  )
}
