/** Live theft-risk map with DBSCAN zone overlays. */
import { useMemo } from 'react'
import type { Case } from './data'
import type { SpatialZone } from './api'
import { bandColor, bandFor } from './theme'
import { useThemeSafe } from './ThemeContext'
import MapWebView from './MapWebView'
import { escJs, mapHead, mapLegendHtml, mapScriptTail, mapTileUrl } from './mapHtml'

export default function LiveMap({
  cases,
  height = 380,
  onSelect,
  searchQuery = '',
  bandFilter = 'all',
  highlightId,
  viewCaseLabel = 'View case',
  spatialZones = [],
}: {
  cases: Case[]
  height?: number
  onSelect: (c: Case) => void
  searchQuery?: string
  bandFilter?: 'all' | 'critical' | 'high' | 'medium' | 'low'
  highlightId?: string | null
  viewCaseLabel?: string
  spatialZones?: SpatialZone[]
}) {
  const { theme, isDark } = useThemeSafe()
  const { colors } = theme

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return cases.filter((c) => {
      if (bandFilter !== 'all' && bandFor(c.risk_score) !== bandFilter) return false
      if (!q) return true
      return c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || c.district.toLowerCase().includes(q)
    })
  }, [cases, searchQuery, bandFilter])

  const points = useMemo(
    () =>
      filtered
        .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lon))
        .sort((a, b) => b.risk_score - a.risk_score)
        .slice(0, 100)
        .map((c) => {
          const band = bandFor(c.risk_score)
          return {
            id: c.id,
            lat: c.lat,
            lon: c.lon,
            color: bandColor[band],
            r: band === 'critical' ? 11 : band === 'high' ? 10 : band === 'medium' ? 9 : 8,
            name: c.name,
            district: c.district,
            risk: Math.round(c.risk_score),
            band,
            hi: c.id === highlightId,
          }
        }),
    [filtered, highlightId],
  )

  const zones = useMemo(
    () =>
      spatialZones.map((z) => ({
        id: z.cluster_id,
        lat: z.center_lat,
        lon: z.center_lon,
        radiusM: Math.max(z.radius_km * 1000, 400),
        color: bandColor[bandFor(z.avg_risk)],
        label: z.label,
        avg: z.avg_risk,
      })),
    [spatialZones],
  )

  const html = useMemo(() => {
    const tileUrl = mapTileUrl(isDark)
    const cta = escJs(viewCaseLabel)
    return `${mapHead({ bg: colors.bg2, text: colors.text, muted: colors.muted, accent: colors.accent, isDark })}
<div id="map"></div>
${mapLegendHtml()}
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var pts = ${JSON.stringify(points)};
  var zones = ${JSON.stringify(zones)};
  window.__vgMap = L.map('map', { zoomControl: true, attributionControl: false }).setView([41.15, 19.95], 8);
  L.tileLayer('${tileUrl}', { maxZoom: 19, subdomains: 'abcd' }).addTo(window.__vgMap);
  var markers = {};
  var group = L.layerGroup().addTo(window.__vgMap);
  var zoneLayer = L.layerGroup().addTo(window.__vgMap);

  zones.forEach(function(z) {
    L.circle([z.lat, z.lon], {
      radius: z.radiusM,
      color: z.color,
      fillColor: z.color,
      fillOpacity: 0.12,
      weight: 2,
      dashArray: '6 4',
    }).bindPopup('<b>' + z.label + '</b><div class="vg-meta">Avg risk ' + z.avg + '</div>').addTo(zoneLayer);
    L.circleMarker([z.lat, z.lon], {
      radius: 6,
      fillColor: z.color,
      fillOpacity: 0.9,
      color: '#fff',
      weight: 2,
    }).addTo(zoneLayer);
  });

  function addPin(p) {
    var latlng = [p.lat, p.lon];
    L.circleMarker(latlng, {
      radius: p.r + 8,
      fillColor: p.color,
      fillOpacity: p.hi ? 0.32 : 0.2,
      stroke: false,
      interactive: false,
    }).addTo(group);
    L.circleMarker(latlng, {
      radius: p.r + 2,
      fillColor: '#ffffff',
      fillOpacity: 0.92,
      color: '#ffffff',
      weight: 2,
      interactive: false,
    }).addTo(group);
    var m = L.circleMarker(latlng, {
      radius: p.r,
      fillColor: p.color,
      fillOpacity: 1,
      color: '#ffffff',
      weight: p.hi ? 4 : 3,
    });
    m.bindPopup(
      '<b>' + p.name + '</b>' +
      '<div class="vg-meta">' + p.district + ' · ' + p.id + '</div>' +
      '<span class="vg-risk" style="background:' + p.color + '">' + p.band.toUpperCase() + ' · ' + p.risk + '</span>' +
      '<a class="vg-cta" href="#" onclick="return __vgPick(\\'' + p.id + '\\')">' + '${cta}' + '</a>'
    );
    m.on('click', function () { __vgPick(p.id); });
    m.addTo(group);
    markers[p.id] = m;
  }

  pts.forEach(addPin);

  if (pts.length) {
    var ll = pts.map(function (p) { return [p.lat, p.lon]; });
    try { window.__vgMap.fitBounds(ll, { padding: [48, 48], maxZoom: 13 }); } catch (e) {}
  }

  window.flyTo = function (id) {
    var m = markers[id];
    if (!m) return;
    window.__vgMap.flyTo(m.getLatLng(), 14, { animate: true, duration: 0.7 });
    m.openPopup();
  };

  __vgReady();
</script>
${mapScriptTail()}`
  }, [points, zones, colors, isDark, viewCaseLabel])

  const injectScript = highlightId ? `window.flyTo && window.flyTo('${highlightId}')` : undefined

  return (
    <MapWebView
      html={html}
      height={height}
      borderRadius={22}
      injectScript={injectScript}
      onSelect={(id) => {
        const c = cases.find((x) => x.id === id)
        if (c) onSelect(c)
      }}
    />
  )
}
