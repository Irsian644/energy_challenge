/** Runtime detection — Expo Go vs simulator vs dev build. */
import Constants from 'expo-constants'
import { Platform } from 'react-native'

export const isExpoGo = Constants.appOwnership === 'expo'

export const isPhysicalDevice = Constants.isDevice === true

/** Prefer lightweight 2D UI in Expo Go (smaller bundles, fewer GL crashes). */
export const preferLiteCharts = isExpoGo

/** True when Metro is reached via tunnel (*.exp.direct). */
export function isTunnelMetro(): boolean {
  const host =
    Constants.expoGoConfig?.debuggerHost ??
    Constants.expoConfig?.hostUri ??
    ''
  return host.includes('exp.direct') || host.includes('.exp.')
}

/** Shorter network timeouts on Expo Go + physical device (avoid blocking UI). */
export function networkTimeoutMs(defaultMs: number): number {
  if (isExpoGo && isPhysicalDevice) return Math.min(defaultMs, 1500)
  return defaultMs
}

/** Skip localhost API probes on physical hardware. */
export function isLocalhostUrl(url: string): boolean {
  return /localhost|127\.0\.0\.1|10\.0\.2\.2/.test(url)
}
