/** Lightweight 2D pie — used on Expo Go instead of three.js WebGL. */
import Svg, { Circle, G, Path } from 'react-native-svg'
import { View } from 'react-native'

export interface PieSlice2D {
  key: string
  color: string
  pct: number
}

function slicePath(cx: number, cy: number, r: number, start: number, end: number): string {
  if (end - start >= 359.99) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
  }
  const rad = (d: number) => (d * Math.PI) / 180
  const x1 = cx + r * Math.sin(rad(start))
  const y1 = cy - r * Math.cos(rad(start))
  const x2 = cx + r * Math.sin(rad(end))
  const y2 = cy - r * Math.cos(rad(end))
  const large = end - start > 180 ? 1 : 0
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`
}

export default function Pie2D({
  slices,
  selected,
  size = 260,
}: {
  slices: PieSlice2D[]
  selected: string | null
  size?: number
}) {
  const cx = size / 2
  const cy = size / 2
  const r = size * 0.38
  let angle = 0
  const total = slices.reduce((s, x) => s + x.pct, 0) || 1

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={cx} cy={cy} r={r + 6} fill="rgba(14,140,127,0.08)" />
        <G>
          {slices.map((sl) => {
            const sweep = (sl.pct / total) * 360
            const start = angle
            const end = angle + sweep
            angle = end
            const active = selected === sl.key
            return (
              <Path
                key={sl.key}
                d={slicePath(cx, cy, active ? r + 4 : r, start, end)}
                fill={sl.color}
                opacity={selected && !active ? 0.45 : 1}
              />
            )
          })}
        </G>
        <Circle cx={cx} cy={cy} r={r * 0.52} fill="#FFFFFF" />
      </Svg>
    </View>
  )
}
