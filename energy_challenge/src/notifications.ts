/** Global in-app + push notification store shared across all roles. */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { notifyAlert } from './notify'
import { bandFor } from './theme'
import type { Case } from './data'
import type { Lang } from './i18n'

export type NotificationPriority = 'critical' | 'high' | 'medium' | 'low'

export interface AppNotification {
  id: string
  title: string
  body: string
  caseId?: string
  taskId?: string
  priority: NotificationPriority
  location?: string
  read: boolean
  created_at: string
  audience: 'all' | 'field_team' | 'inspector'
}

const STORE_KEY = 'vg_notifications'
const SEEN_CASES_KEY = 'vg_notified_cases'

let listeners: Array<() => void> = []

export function subscribeNotifications(fn: () => void): () => void {
  listeners.push(fn)
  return () => {
    listeners = listeners.filter((l) => l !== fn)
  }
}

function emitChange(): void {
  listeners.forEach((fn) => fn())
}

export async function getNotifications(): Promise<AppNotification[]> {
  try {
    const raw = await AsyncStorage.getItem(STORE_KEY)
    const list: AppNotification[] = raw ? JSON.parse(raw) : []
    return list.sort((a, b) => b.created_at.localeCompare(a.created_at))
  } catch {
    return []
  }
}

export async function getUnreadCount(audience?: AppNotification['audience']): Promise<number> {
  const list = await getNotifications()
  return list.filter((n) => !n.read && (!audience || n.audience === audience || n.audience === 'all')).length
}

async function persist(list: AppNotification[]): Promise<void> {
  await AsyncStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, 100)))
  emitChange()
}

export async function addNotification(n: Omit<AppNotification, 'id' | 'read' | 'created_at'> & { id?: string }): Promise<AppNotification> {
  const item: AppNotification = {
    ...n,
    id: n.id ?? `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    read: false,
    created_at: new Date().toISOString(),
  }
  const list = await getNotifications()
  list.unshift(item)
  await persist(list)
  void notifyAlert(item.title, item.body)
  return item
}

export async function markNotificationRead(id: string): Promise<void> {
  const list = await getNotifications()
  await persist(list.map((n) => (n.id === id ? { ...n, read: true } : n)))
}

export async function markAllNotificationsRead(audience?: AppNotification['audience']): Promise<void> {
  const list = await getNotifications()
  await persist(
    list.map((n) =>
      !audience || n.audience === audience || n.audience === 'all' ? { ...n, read: true } : n,
    ),
  )
}

async function getSeenCaseIds(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(SEEN_CASES_KEY)
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set()
  }
}

async function markCasesSeen(ids: string[]): Promise<void> {
  const seen = await getSeenCaseIds()
  ids.forEach((id) => seen.add(id))
  await AsyncStorage.setItem(SEEN_CASES_KEY, JSON.stringify([...seen]))
}

/** Notify all field technicians when high/critical cases appear. */
export async function notifyHighRiskCases(cases: Case[], lang: Lang): Promise<number> {
  const seen = await getSeenCaseIds()
  const sq = lang === 'sq'
  const fresh = cases.filter((c) => {
    const band = bandFor(c.risk_score)
    return (band === 'critical' || band === 'high') && !seen.has(c.id) && c.status !== 'resolved'
  })
  if (!fresh.length) return 0

  for (const c of fresh) {
    const band = bandFor(c.risk_score)
    await addNotification({
      title: sq ? `⚠ Rast ${band === 'critical' ? 'kritik' : 'me rrezik të lartë'}` : `⚠ ${band === 'critical' ? 'Critical' : 'High-risk'} case`,
      body: sq
        ? `${c.id} · ${c.district} — ${Math.round(c.risk_score)}/100`
        : `${c.id} · ${c.district} — risk ${Math.round(c.risk_score)}/100`,
      caseId: c.id,
      priority: band === 'critical' ? 'critical' : 'high',
      location: `${c.district} (${c.lat.toFixed(4)}, ${c.lon.toFixed(4)})`,
      audience: 'all',
    })
  }
  await markCasesSeen(fresh.map((c) => c.id))
  return fresh.length
}

export async function notifyFieldTaskAssigned(params: {
  caseId: string
  taskId: string
  title: string
  district: string
  priority: NotificationPriority
  lang: Lang
}): Promise<void> {
  const sq = params.lang === 'sq'
  await addNotification({
    title: sq ? 'Detyrë e re në terren' : 'New field assignment',
    body: sq
      ? `${params.caseId} · ${params.district} — ${params.title}`
      : `${params.caseId} · ${params.district} — ${params.title}`,
    caseId: params.caseId,
    taskId: params.taskId,
    priority: params.priority,
    location: params.district,
    audience: 'field_team',
  })
}

export async function clearNotificationStore(): Promise<void> {
  await AsyncStorage.multiRemove([STORE_KEY, SEEN_CASES_KEY])
  emitChange()
}
