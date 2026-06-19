import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from 'react-leaflet'
import { BAND_COLORS, type GeoFeature } from './api'

export interface MapPoint {
  id: string
  name: string
  lat: number
  lon: number
  risk: number
  band: keyof typeof BAND_COLORS
  district?: string
}

export function featuresToPoints(features: GeoFeature[]): MapPoint[] {
  return features.map((f) => ({
    id: f.properties.id,
    name: f.properties.name,
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
    risk: f.properties.risk_score,
    band: f.properties.risk_band,
    district: f.properties.district,
  }))
}

export default function MapView({
  points,
  center = [41.0, 19.9],
  zoom = 8,
  onSelect,
  routeLine,
}: {
  points: MapPoint[]
  center?: [number, number]
  zoom?: number
  onSelect?: (id: string) => void
  routeLine?: [number, number][]
}) {
  return (
    <MapContainer center={center} zoom={zoom} scrollWheelZoom className="map">
      <TileLayer
        attribution='&copy; OpenStreetMap contributors'
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      />
      {points.map((p) => {
        const color = BAND_COLORS[p.band]
        const radius = 5 + (p.risk / 100) * 11
        return (
          <CircleMarker
            key={p.id}
            center={[p.lat, p.lon]}
            radius={radius}
            pathOptions={{
              color,
              fillColor: color,
              fillOpacity: 0.55,
              weight: 1.5,
            }}
            eventHandlers={{ click: () => onSelect?.(p.id) }}
          >
            <Tooltip direction="top">
              {p.name} · {p.risk.toFixed(0)}
            </Tooltip>
            <Popup>
              <b>{p.name}</b>
              <br />
              {p.district}
              <br />
              Risk: {p.risk.toFixed(0)} ({p.band})
            </Popup>
          </CircleMarker>
        )
      })}
      {routeLine &&
        routeLine.map((pt, i) =>
          i < routeLine.length - 1 ? (
            <RouteSegment key={i} a={pt} b={routeLine[i + 1]} />
          ) : null,
        )}
    </MapContainer>
  )
}

import { Polyline } from 'react-leaflet'
function RouteSegment({ a, b }: { a: [number, number]; b: [number, number] }) {
  return (
    <Polyline
      positions={[a, b]}
      pathOptions={{ color: '#4f8cff', weight: 3, dashArray: '6 8', opacity: 0.8 }}
    />
  )
}
