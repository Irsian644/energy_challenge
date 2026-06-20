/** Energy pie — 2D on Expo Go (fast), 3D deferred on simulator/dev build. */
import { lazy, Suspense } from 'react'
import { ChartSkeleton } from './ui'
import { preferLiteCharts } from './expoGo'
import Pie2D, { type PieSlice2D } from './Pie2D'

export type PieSlice = PieSlice2D

const Pie3D = lazy(() => import('./charts3d/Pie3D'))
const DeferredChart = lazy(() =>
  import('./charts3d/DeferredChart').then((m) => ({ default: m.DeferredChart })),
)

export default function EnergyPieChart(props: {
  slices: PieSlice2D[]
  selected: string | null
  onSelect: (k: string) => void
  size?: number
}) {
  const size = props.size ?? 260
  const skel = <ChartSkeleton height={size} radius={20} />

  if (preferLiteCharts) {
    return <Pie2D slices={props.slices} selected={props.selected} size={size} />
  }

  return (
    <Suspense fallback={skel}>
      <DeferredChart height={size} width={size} placeholder={skel}>
        <Suspense fallback={skel}>
          <Pie3D {...props} />
        </Suspense>
      </DeferredChart>
    </Suspense>
  )
}
