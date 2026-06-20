/** One-shot boot read — avoids serial AsyncStorage round-trips on cold start. */
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Case } from './data'
import { CACHE_CASES_KEY } from './cacheKeys'
import { isRole, type Role, type Session, type ThemeMode } from './store'

const API_BASE_KEY = 'vg_api_base'

export interface BootState {
  apiBase: string | null
  role: Role | null
  session: Session | null
  onboardingDone: boolean
  themeMode: ThemeMode
}

export interface InspectorPrefetch {
  bookmarks: Set<string>
  inspected: Set<string>
  queueLen: number
  cachedCases: Case[]
}

function parseSet(raw: string | null): Set<string> {
  try {
    return new Set<string>(raw ? JSON.parse(raw) : [])
  } catch {
    return new Set()
  }
}

export async function loadBootState(): Promise<BootState> {
  try {
    const rows = await AsyncStorage.multiGet([
      API_BASE_KEY,
      'vg_role',
      'vg_session',
      'vg_onboarding_done',
      'vg_theme',
    ])
    const map = Object.fromEntries(rows) as Record<string, string | null>
    let session: Session | null = null
    if (map.vg_session) {
      try {
        session = JSON.parse(map.vg_session) as Session
      } catch {
        session = null
      }
    }
    const role: Role | null = isRole(map.vg_role) ? map.vg_role : null
    const themeMode =
      map.vg_theme === 'light' || map.vg_theme === 'dark' || map.vg_theme === 'system' ? map.vg_theme : 'system'
    return {
      apiBase: map[API_BASE_KEY],
      role,
      session,
      onboardingDone: map.vg_onboarding_done === '1',
      themeMode,
    }
  } catch {
    return { apiBase: null, role: null, session: null, onboardingDone: false, themeMode: 'system' }
  }
}

/** Single read for inspector local state — bookmarks, queue, cached cases. */
export async function loadInspectorPrefetch(): Promise<InspectorPrefetch> {
  try {
    const rows = await AsyncStorage.multiGet(['vg_bookmarks', 'vg_inspected', 'vg_sync_queue', CACHE_CASES_KEY])
    const map = Object.fromEntries(rows) as Record<string, string | null>
    let cachedCases: Case[] = []
    if (map[CACHE_CASES_KEY]) {
      try {
        cachedCases = JSON.parse(map[CACHE_CASES_KEY]!) as Case[]
      } catch {
        cachedCases = []
      }
    }
    let queueLen = 0
    if (map.vg_sync_queue) {
      try {
        queueLen = (JSON.parse(map.vg_sync_queue) as unknown[]).length
      } catch {
        queueLen = 0
      }
    }
    return {
      bookmarks: parseSet(map.vg_bookmarks),
      inspected: parseSet(map.vg_inspected),
      queueLen,
      cachedCases,
    }
  } catch {
    return { bookmarks: new Set(), inspected: new Set(), queueLen: 0, cachedCases: [] }
  }
}

export function applyApiBaseFromBoot(saved: string | null, defaultBase: string): string {
  const s = saved?.trim().replace(/\/+$/, '') || ''
  const d = defaultBase.trim().replace(/\/+$/, '') || 'http://localhost:8000'
  const savedIsLocal = !s || s.includes('localhost') || s.includes('127.0.0.1')
  const defaultIsLan = d && !d.includes('localhost') && !d.includes('127.0.0.1')

  if (savedIsLocal && defaultIsLan) return d

  const currentLan = d.match(/^http:\/\/(\d+\.\d+\.\d+\.\d+):/)?.[1]
  const savedLan = s.match(/^http:\/\/(\d+\.\d+\.\d+\.\d+):/)?.[1]
  if (currentLan && savedLan && currentLan !== savedLan) return d

  return s || d
}

const BOOT_FALLBACK: BootState = {
  apiBase: null,
  role: null,
  session: null,
  onboardingDone: true,
  themeMode: 'system',
}

/** Never block first paint — cap AsyncStorage read at 2s. */
export const bootPromise: Promise<BootState> = Promise.race([
  loadBootState(),
  new Promise<BootState>((resolve) => setTimeout(() => resolve(BOOT_FALLBACK), 2000)),
])
