/** Single-case location — lightweight SVG map (no WebView). */
import GeoMap from './GeoMap'
import type { Case } from './data'

export default function CaseLocationMap({ c, height = 180, width = 320 }: { c: Case; height?: number; width?: number }) {
  return <GeoMap cases={[c]} width={width} height={height} focusId={c.id} onSelect={() => {}} />
}
