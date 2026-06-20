/** Inspector route map — bold navigation-style path + numbered stops. */
import { useMemo } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { bandColor, bandFor, colors } from './theme'
import { useThemeSafe } from './ThemeContext'
import MapWebView from './MapWebView'
import { mapHead, mapScriptTail, mapTileUrl } from './mapHtml'

export interface RouteMapStop {
  id: string
  name: string
  lat?: number
  lon?: number
  order: number
  risk_score: number
}

export default function RouteMap({
  stops,
  height = 340,
  onSelectStop,
}: {
  stops: RouteMapStop[]
  height?: number
  onSelectStop?: (id: string) => void
}) {
  const { theme, isDark } = useThemeSafe()
  const { colors: themeColors } = theme

  const ordered = useMemo(
    () =>
      [...stops]
        .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon))
        .sort((a, b) => a.order - b.order),
    [stops],
  )

  const html = useMemo(() => {
    const pts = ordered.map((s) => {
      const band = bandFor(s.risk_score)
      return {
        id: s.id,
        name: s.name,
        lat: s.lat,
        lon: s.lon,
        order: s.order,
        risk: Math.round(s.risk_score),
        color: bandColor[band],
        band,
      }
    })
    const tileUrl = mapTileUrl(isDark)
    const accent = colors.accent
    const accentDark = '#0a6b62'

    return `${mapHead({ bg: colors.bg2, text: themeColors.text, muted: themeColors.muted, accent, isDark })}
<div id="map"></div>
<div class="vg-badge">▶ Rruga e inspektimit</div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var stops = ${JSON.stringify(pts)};
  var accent = '${accent}';
  var accentDark = '${accentDark}';
  window.__vgMap = L.map('map', { zoomControl: true, attributionControl: false }).setView([41.33, 19.82], 11);
  L.tileLayer('${tileUrl}', { maxZoom: 19, subdomains: 'abcd' }).addTo(window.__vgMap);

  if (stops.length >= 2) {
    var latlngs = stops.map(function (s) { return [s.lat, s.lon]; });
    L.polyline(latlngs, { color: '#ffffff', weight: 16, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }).addTo(window.__vgMap);
    L.polyline(latlngs, { color: accentDark, weight: 11, opacity: 0.55, lineCap: 'round', lineJoin: 'round' }).addTo(window.__vgMap);
    L.polyline(latlngs, { color: accent, weight: 7, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(window.__vgMap);
    for (var i = 0; i < latlngs.length - 1; i++) {
      var mid = [(latlngs[i][0] + latlngs[i + 1][0]) / 2, (latlngs[i][1] + latlngs[i + 1][1]) / 2];
      L.circleMarker(mid, { radius: 4, color: '#fff', fillColor: accent, fillOpacity: 1, weight: 2 }).addTo(window.__vgMap);
    }
  }

  stops.forEach(function (s, i) {
    var isStart = i === 0;
    var isEnd = i === stops.length - 1;
    var fill = isStart ? '#3FB37E' : (isEnd ? '#E07A6B' : s.color);
    var latlng = [s.lat, s.lon];
    L.circleMarker(latlng, {
      radius: 18,
      fillColor: fill,
      fillOpacity: 0.18,
      stroke: false,
      interactive: false,
    }).addTo(window.__vgMap);
    var m = L.circleMarker(latlng, {
      radius: 14,
      fillColor: fill,
      fillOpacity: 1,
      color: '#ffffff',
      weight: 3,
    });
    m.bindTooltip(String(s.order), {
      permanent: true,
      direction: 'center',
      className: 'vg-stop-label',
      offset: [0, 0],
    });
    m.bindPopup('<b>Stop ' + s.order + ' · ' + s.name + '</b><br/>' + s.band.toUpperCase() + ' · ' + s.risk);
    m.on('click', function () { __vgPick(s.id); });
    m.addTo(window.__vgMap);
  });

  if (stops.length) {
    var ll = stops.map(function (s) { return [s.lat, s.lon]; });
    try { window.__vgMap.fitBounds(ll, { padding: [52, 52], maxZoom: 14 }); } catch (e) {}
  }

  __vgReady();
</script>
${mapScriptTail()}`
  }, [ordered, isDark, themeColors])

  if (ordered.length === 0) {
    return (
      <View style={{ height, borderRadius: 20, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    )
  }

  return <MapWebView html={html} height={height} borderRadius={20} onSelect={onSelectStop} />
}
