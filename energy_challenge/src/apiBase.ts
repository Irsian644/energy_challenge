/** Shared API base URL — no heavy data imports (keeps entry bundle small). */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { applyApiBaseFromBoot } from './bootstrap'
import { getApiCandidates, lanIpFromMetroHost, resolveDevApiUrl } from './env'
import { isLocalhostUrl, isPhysicalDevice, networkTimeoutMs } from './expoGo'

const API_BASE_KEY = 'vg_api_base'
let apiBase = resolveDevApiUrl()
let initPromise: Promise<string> | null = null

async function probeOne(base: string, ms: number): Promise<boolean> {
  if (isPhysicalDevice && isLocalhostUrl(base)) return false
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), ms)
    const res = await fetch(`${base}/api/health`, { signal: ctrl.signal })
    clearTimeout(timer)
    return res.ok
  } catch {
    return false
  }
}

function filterCandidates(candidates: string[]): string[] {
  const seen = new Set<string>()
  return candidates.filter((c) => {
    if (isPhysicalDevice && isLocalhostUrl(c)) return false
    if (seen.has(c)) return false
    seen.add(c)
    return true
  })
}

/** Fast parallel probe — never blocks UI longer than ~800ms. */
export async function initApiBase(): Promise<string> {
  if (initPromise) return initPromise
  initPromise = (async () => {
    const probeMs = networkTimeoutMs(500)
    const resolved = resolveDevApiUrl()
    try {
      const saved = await AsyncStorage.getItem(API_BASE_KEY)
      const preferred = applyApiBaseFromBoot(saved, resolved)
      const order = filterCandidates([preferred, ...getApiCandidates()]).slice(0, 4)

      const results = await Promise.all(order.map((base) => probeOne(base, probeMs)))
      const hit = order.find((_, i) => results[i])
      if (hit) {
        apiBase = hit
        if (saved !== hit) await AsyncStorage.setItem(API_BASE_KEY, hit)
        return apiBase
      }
      apiBase = preferred
    } catch {
      apiBase = resolved
    }
    return apiBase
  })()
  return initPromise
}

export function setApiBaseFromBoot(saved: string | null): string {
  apiBase = applyApiBaseFromBoot(saved, resolveDevApiUrl())
  return apiBase
}

export function getApiBase(): string {
  return apiBase
}

export async function setApiBase(url: string): Promise<void> {
  apiBase = url.trim().replace(/\/+$/, '') || resolveDevApiUrl()
  await AsyncStorage.setItem(API_BASE_KEY, apiBase)
  initPromise = null
}

/** Background refresh when LAN IP changes (e.g. switched Wi‑Fi). */
export function refreshApiBaseIfLanChanged(): void {
  const lan = lanIpFromMetroHost()
  if (!lan) return
  const expected = `http://${lan}:8000`
  if (apiBase.includes(lan)) return
  if (isPhysicalDevice && (isLocalhostUrl(apiBase) || !apiBase.includes('192.168.'))) {
    apiBase = expected
    void AsyncStorage.setItem(API_BASE_KEY, expected)
  }
}
