'use client'

import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { useEffect } from 'react'
import { BAND_COLORS, type RiskBand } from '@/lib/api'

export interface MapPoint {
  id: string
  name: string
  lat: number
  lon: number
  risk: number
  band: RiskBand
  district?: string
}

function FitBounds({ points }: { points: MapPoint[] }) {
  const map = useMap()
  useEffect(() => {
    if (!points.length) return
    const bounds = points.map((p) => [p.lat, p.lon] as [number, number])
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 11 })
  }, [map, points])
  return null
}

export default function LiveMapInner({
  points,
  selectedId,
  onSelect,
  height = 420,
  minZoom = 7,
}: {
  points: MapPoint[]
  selectedId?: string | null
  onSelect?: (id: string) => void
  height?: number
  minZoom?: number
}) {
  return (
    <div className="map-shell overflow-hidden rounded-4xl shadow-card" style={{ height }}>
      <MapContainer
        center={[41.15, 19.82]}
        zoom={8}
        minZoom={minZoom}
        scrollWheelZoom
        className="h-full w-full"
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        />
        {points.length > 0 && <FitBounds points={points} />}
        {points.map((p) => {
          const color = BAND_COLORS[p.band]
          const selected = p.id === selectedId
          const radius = 6 + (p.risk / 100) * 10
          return (
            <CircleMarker
              key={p.id}
              center={[p.lat, p.lon]}
              radius={selected ? radius + 3 : radius}
              pathOptions={{
                color: selected ? '#0B8B82' : color,
                fillColor: color,
                fillOpacity: selected ? 0.85 : 0.62,
                weight: selected ? 3 : 1.5,
              }}
              eventHandlers={{ click: () => onSelect?.(p.id) }}
            >
              <Tooltip direction="top" offset={[0, -4]}>
                <span className="text-[12px] font-600">{p.name}</span>
                <span className="text-[11px] opacity-80"> · {p.risk.toFixed(0)}</span>
              </Tooltip>
              <Popup>
                <div className="min-w-[140px] text-[13px] leading-snug">
                  <p className="font-700 text-ink">{p.name}</p>
                  <p className="text-ink-soft">{p.district}</p>
                  <p className="mt-1 font-600" style={{ color }}>
                    Risk {p.risk.toFixed(0)} · {p.band}
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          )
        })}
      </MapContainer>
    </div>
  )
}
