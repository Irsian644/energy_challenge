/** Camera + GPS capture for field inspections. */
import * as ImagePicker from 'expo-image-picker'
import * as Location from 'expo-location'
import { readAsStringAsync } from 'expo-file-system/legacy'

export interface GpsStamp {
  lat: number
  lon: number
  accuracy?: number
  captured_at: string
}

export interface CapturedPhoto {
  uri: string
  width?: number
  height?: number
  captured_at: string
}

export async function requestEvidencePermissions(): Promise<boolean> {
  const cam = await ImagePicker.requestCameraPermissionsAsync()
  const lib = await ImagePicker.requestMediaLibraryPermissionsAsync()
  const loc = await Location.requestForegroundPermissionsAsync()
  return cam.status === 'granted' && lib.status === 'granted' && loc.status === 'granted'
}

export async function capturePhoto(fromCamera = true): Promise<CapturedPhoto | null> {
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 0.72,
    allowsEditing: false,
    exif: true,
  }
  const res = fromCamera
    ? await ImagePicker.launchCameraAsync(opts)
    : await ImagePicker.launchImageLibraryAsync(opts)
  if (res.canceled || !res.assets?.[0]) return null
  const a = res.assets[0]
  return {
    uri: a.uri,
    width: a.width,
    height: a.height,
    captured_at: new Date().toISOString(),
  }
}

export async function captureGps(): Promise<GpsStamp | null> {
  const { status } = await Location.requestForegroundPermissionsAsync()
  if (status !== 'granted') return null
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

/** Compact base64 refs for API sync (max 2 photos to keep payload small). */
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

export function formatGpsLine(gps: GpsStamp | null): string {
  if (!gps) return ''
  const acc = gps.accuracy != null ? ` ±${Math.round(gps.accuracy)}m` : ''
  return `GPS: ${gps.lat.toFixed(5)}, ${gps.lon.toFixed(5)}${acc}`
}
