// Lightweight persisted sets for bookmarks and locally-inspected cases.
import AsyncStorage from '@react-native-async-storage/async-storage'

const BOOKMARKS = 'vg_bookmarks'
const INSPECTED = 'vg_inspected'

async function getSet(key: string): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(key)
    return new Set<string>(raw ? JSON.parse(raw) : [])
  } catch {
    return new Set()
  }
}

async function saveSet(key: string, set: Set<string>): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify([...set]))
}

export const getBookmarks = () => getSet(BOOKMARKS)
export const getInspected = () => getSet(INSPECTED)

export async function toggleBookmark(id: string): Promise<boolean> {
  const set = await getSet(BOOKMARKS)
  const has = set.has(id)
  if (has) set.delete(id)
  else set.add(id)
  await saveSet(BOOKMARKS, set)
  return !has
}

export async function markInspected(id: string): Promise<void> {
  const set = await getSet(INSPECTED)
  set.add(id)
  await saveSet(INSPECTED, set)
}

const ROLE = 'vg_role'
export type Role = 'citizen' | 'inspector' | 'operator' | 'field_team'

const VALID_ROLES: Role[] = ['citizen', 'inspector', 'operator', 'field_team']

export function isRole(v: string | null | undefined): v is Role {
  return !!v && VALID_ROLES.includes(v as Role)
}

export async function getRole(): Promise<Role | null> {
  try {
    return (await AsyncStorage.getItem(ROLE)) as Role | null
  } catch {
    return null
  }
}

export async function setRole(role: Role): Promise<void> {
  await AsyncStorage.setItem(ROLE, role)
}

const SESSION = 'vg_session'
export interface Session {
  token: string
  name: string
  email: string
  role: Role
  customer_id: string | null
}

export async function getSession(): Promise<Session | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export async function setSession(s: Session): Promise<void> {
  await AsyncStorage.setItem(SESSION, JSON.stringify(s))
}

export async function clearSession(): Promise<void> {
  await AsyncStorage.removeItem(SESSION)
}

// ---- Preferences -----------------------------------------------------------

const THEME_KEY = 'vg_theme'
export type ThemeMode = 'light' | 'dark' | 'system'

export async function getThemeMode(): Promise<ThemeMode> {
  try {
    const v = await AsyncStorage.getItem(THEME_KEY)
    if (v === 'light' || v === 'dark' || v === 'system') return v
  } catch {
    /* ignore */
  }
  return 'system'
}

export async function setThemeMode(mode: ThemeMode): Promise<void> {
  await AsyncStorage.setItem(THEME_KEY, mode)
}

const ONBOARDING_KEY = 'vg_onboarding_done'

export async function getOnboardingDone(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ONBOARDING_KEY)) === '1'
  } catch {
    return false
  }
}

export async function setOnboardingDone(): Promise<void> {
  await AsyncStorage.setItem(ONBOARDING_KEY, '1')
}

const LOCATION_CONSENT = 'vg_location_consent'

export async function getLocationConsent(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(LOCATION_CONSENT)) === '1'
  } catch {
    return false
  }
}

export async function setLocationConsent(accepted: boolean): Promise<void> {
  await AsyncStorage.setItem(LOCATION_CONSENT, accepted ? '1' : '0')
}
