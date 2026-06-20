/** Camera, gallery, video + GPS capture for field inspections. */
import * as ImageManipulator from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import * as Location from 'expo-location'
import { copyAsync, documentDirectory, makeDirectoryAsync, readAsStringAsync } from 'expo-file-system/legacy'

const REPORT_EVIDENCE_DIR = `${documentDirectory}report-evidence/`

export interface GpsStamp {
  lat: number
  lon: number
  accuracy?: number
  captured_at: string
}

export type MediaKind = 'image' | 'video'

export interface CapturedMedia {
  uri: string
  kind: MediaKind
  width?: number
  height?: number
  duration?: number
  captured_at: string
}

/** @deprecated use CapturedMedia */
export type CapturedPhoto = CapturedMedia

export async function requestMediaPermissions(): Promise<boolean> {
  const cam = await ImagePicker.requestCameraPermissionsAsync()
  const lib = await ImagePicker.requestMediaLibraryPermissionsAsync()
  return cam.status === 'granted' || lib.status === 'granted'
}

export async function requestGpsPermission(): Promise<boolean> {
  const { status } = await Location.requestForegroundPermissionsAsync()
  return status === 'granted'
}

export async function requestEvidencePermissions(): Promise<boolean> {
  const media = await requestMediaPermissions()
  const loc = await requestGpsPermission()
  return media && loc
}

function assetKind(a: ImagePicker.ImagePickerAsset): MediaKind {
  if (a.type === 'video' || a.mimeType?.startsWith('video/')) return 'video'
  return 'image'
}

export async function captureMedia(
  fromCamera = true,
  kind: MediaKind | 'any' = 'any',
): Promise<CapturedMedia | null> {
  const mediaTypes: ImagePicker.MediaType[] =
    kind === 'image' ? ['images'] : kind === 'video' ? ['videos'] : ['images', 'videos']

  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes,
    quality: 0.72,
    allowsEditing: false,
    exif: true,
    videoMaxDuration: 60,
  }
  const res = fromCamera
    ? await ImagePicker.launchCameraAsync(opts)
    : await ImagePicker.launchImageLibraryAsync(opts)
  if (res.canceled || !res.assets?.[0]) return null
  const a = res.assets[0]
  return {
    uri: a.uri,
    kind: assetKind(a),
    width: a.width,
    height: a.height,
    duration: a.duration ?? undefined,
    captured_at: new Date().toISOString(),
  }
}

/** @deprecated use captureMedia */
export async function capturePhoto(fromCamera = true): Promise<CapturedMedia | null> {
  return captureMedia(fromCamera, 'image')
}

export async function captureGps(): Promise<GpsStamp | null> {
  if (!(await requestGpsPermission())) return null
  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  })
  return {
    lat: pos.coords.latitude,
    lon: pos.coords.longitude,
    accuracy: pos.coords.accuracy ?? undefined,
    captured_at: new Date().toISOString(),
  }
}

/** Compact base64 refs for API sync (images only, max 2 to keep payload small). */
export async function photosForSync(uris: string[], max = 2): Promise<string[]> {
  const out: string[] = []
  for (const uri of uris.slice(0, max)) {
    try {
      const b64 = await readAsStringAsync(uri, { encoding: 'base64' })
      out.push(`data:image/jpeg;base64,${b64.slice(0, 120_000)}`)
    } catch {
      out.push(uri.split('/').pop() ?? 'photo.jpg')
    }
  }
  return out
}

/** Save a captured image as PNG on device (documentDirectory/report-evidence/). */
export async function saveEvidenceAsPng(uri: string, key: string): Promise<string> {
  await makeDirectoryAsync(REPORT_EVIDENCE_DIR, { intermediates: true })
  const manipulated = await ImageManipulator.manipulateAsync(uri, [], {
    compress: 0.88,
    format: ImageManipulator.SaveFormat.PNG,
  })
  const dest = `${REPORT_EVIDENCE_DIR}${key}.png`
  await copyAsync({ from: manipulated.uri, to: dest })
  return dest
}

/** Encode captured evidence for report API — images converted to PNG data-URIs. */
export async function mediaForReportSubmit(items: CapturedMedia[], max = 3): Promise<string[]> {
  const out: string[] = []
  for (let i = 0; i < Math.min(items.length, max); i++) {
    const m = items[i]
    if (m.kind === 'video') {
      out.push(m.uri)
      continue
    }
    try {
      const pngPath = await saveEvidenceAsPng(m.uri, `rpt_${Date.now()}_${i}`)
      const b64 = await readAsStringAsync(pngPath, { encoding: 'base64' })
      out.push(`data:image/png;base64,${b64.slice(0, 150_000)}`)
    } catch {
      if (isDisplayableMedia(m.uri)) out.push(m.uri)
    }
  }
  return out
}

export function isDisplayableMedia(src: string): boolean {
  return (
    src.startsWith('data:image') ||
    src.startsWith('file://') ||
    src.startsWith('content://') ||
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('ph://') ||
    src.startsWith('assets-library://')
  )
}

export function isVideoMedia(src: string): boolean {
  return src.startsWith('video:') || /\.(mp4|mov|m4v|webm|quicktime)(\?|$)/i.test(src)
}

export function mediaRefsForReport(items: CapturedMedia[]): string[] {
  return items.map((m, i) => {
    const ext = m.kind === 'video' ? 'mp4' : 'jpg'
    return m.uri.split('/').pop() ?? `evidence_${i + 1}.${ext}`
  })
}

export function formatGpsLine(gps: GpsStamp | null): string {
  if (!gps) return ''
  const acc = gps.accuracy != null ? ` ±${Math.round(gps.accuracy)}m` : ''
  return `GPS: ${gps.lat.toFixed(5)}, ${gps.lon.toFixed(5)}${acc}`
}

export function formatMediaDuration(ms?: number): string {
  if (ms == null || ms <= 0) return ''
  const sec = Math.round(ms / 1000)
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `0:${String(s).padStart(2, '0')}`
}
