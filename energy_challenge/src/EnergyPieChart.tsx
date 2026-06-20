/** 3D energy breakdown pie — deferred WebGL mount. */
import { lazy, Suspense } from 'react'
import { DeferredChart } from './charts3d/DeferredChart'
import { ChartSkeleton } from './ui'

export type { PieSlice3D as PieSlice } from './charts3d/Pie3D'

const Pie3D = lazy(() => import('./charts3d/Pie3D'))

export default function EnergyPieChart(props: {
  slices: import('./charts3d/Pie3D').PieSlice3D[]
  selected: string | null
  onSelect: (k: string) => void
  size?: number
}) {
  const size = props.size ?? 260
  const skel = <ChartSkeleton height={size} radius={20} />
  return (
    <DeferredChart height={size} width={size} placeholder={skel}>
      <Suspense fallback={skel}>
        <Pie3D {...props} />
      </Suspense>
    </DeferredChart>
  )
}
