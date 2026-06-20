/**
 * Runtime API URL resolution for simulator, LAN, and Expo tunnel.
 */
import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { isPhysicalDevice, isTunnelMetro } from './expoGo'

export function lanIpFromMetroHost(): string | null {
  const host =
    Constants.expoGoConfig?.debuggerHost ??
    Constants.expoConfig?.hostUri ??
    Constants.manifest2?.extra?.expoClient?.hostUri ??
    ''
  if (!host) return null
  const ip = host.split(':')[0]?.split('/').pop() ?? ''
  return /^\d+\.\d+\.\d+\.\d+$/.test(ip) ? ip : null
}

function configuredApiUrl(): string | null {
  const extra = Constants.expoConfig?.extra ?? {}
  const fromExtra = (extra.apiUrl as string | undefined)?.replace(/\/+$/, '')
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '')
  const url = fromEnv || fromExtra
  return url || null
}

/** All API bases to probe (fastest reachable wins). */
export function getApiCandidates(): string[] {
  const configured = configuredApiUrl()
  const lanIp = lanIpFromMetroHost()
  const out: string[] = []

  if (configured) out.push(configured)
  if (lanIp) out.push(`http://${lanIp}:8000`)

  // Simulator / emulator only — localhost never works on a physical phone.
  if (!isPhysicalDevice) {
    if (Platform.OS === 'ios') out.push('http://127.0.0.1:8000')
    if (Platform.OS === 'android') out.push('http://10.0.2.2:8000')
    out.push('http://localhost:8000')
  }

  if (isTunnelMetro() && !configured && !lanIp) {
    // Tunnel Metro: backend must be set via EXPO_PUBLIC_API_URL (same LAN IP as dev machine).
    console.warn(
      '[VoltGuard] Expo tunnel mode: set EXPO_PUBLIC_API_URL=http://<your-lan-ip>:8000 in .env',
    )
  }

  return [...new Set(out.filter(Boolean))]
}

export function resolveDevApiUrl(): string {
  const candidates = getApiCandidates()
  if (candidates.length) return candidates[0]
  return isPhysicalDevice ? 'http://192.168.1.1:8000' : 'http://localhost:8000'
}

export const ENV = {
  get API_URL() {
    return resolveDevApiUrl()
  },
  OPENAI_API_KEY: process.env.EXPO_PUBLIC_OPENAI_API_KEY ?? '',
}
