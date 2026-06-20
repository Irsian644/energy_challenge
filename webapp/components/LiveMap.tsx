'use client'

import dynamic from 'next/dynamic'
import { useMemo } from 'react'
import { EmptyState, ErrorState, LoadingState } from '@/components/AsyncState'
import type { MapPoint } from '@/components/LiveMapInner'
import { api, geoToPoints, type GeoFeature } from '@/lib/api'
import { useAsyncData } from '@/lib/hooks'

const LiveMapInner = dynamic(() => import('@/components/LiveMapInner'), {
  ssr: false,
  loading: () => <LoadingState label="Loading map…" className="min-h-[320px]" />,
})

export function LiveMap({
  minRisk = 35,
  selectedId,
  onSelect,
  height = 420,
}: {
  minRisk?: number
  selectedId?: string | null
  onSelect?: (id: string) => void
  height?: number
}) {
  const { data, error, loading, reload } = useAsyncData(
    () => api.geo(minRisk).then((g) => g.features),
    [minRisk],
  )

  const points = useMemo(() => geoToPoints((data ?? []) as GeoFeature[]), [data])

  if (loading) return <LoadingState label="Fetching live geo data…" className="min-h-[320px]" />
  if (error) {
    return (
      <ErrorState
        message={error.message}
        onRetry={reload}
        className="min-h-[320px]"
      />
    )
  }
  if (!points.length) {
    return (
      <EmptyState
        title="No hotspots on map"
        description="Try lowering the risk threshold or check that the backend is running."
        className="min-h-[320px]"
      />
    )
  }

  return (
    <LiveMapInner
      points={points as MapPoint[]}
      selectedId={selectedId}
      onSelect={onSelect}
      height={height}
    />
  )
}
