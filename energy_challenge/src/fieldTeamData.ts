/** Seed data + offline queue for Field Inspection Teams role. */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { isOnline } from './api'
import { getApiBase } from './api'
import { setSyncMeta, type SyncItemStatus } from './offlineSync'

export type TaskStatus = 'pending' | 'accepted' | 'in_progress' | 'completed' | 'rejected'

export interface FieldTask {
  id: string
  caseId?: string
  title: string
  type: 'inspection' | 'maintenance_verify' | 'fault_report' | 'emergency'
  location: string
  district: string
  lat: number
  lon: number
  status: TaskStatus
  priority: 'critical' | 'high' | 'medium' | 'low'
  due: string
  assignedBy: string
  notes: string
  photos: number
}

export interface FieldMessage {
  id: string
  from: string
  text: string
  time: string
  urgent: boolean
}

export interface PendingUpload {
  id: string
  taskId: string
  kind: 'photo' | 'document' | 'report'
  label: string
  uri?: string
  created_at: string
  syncStatus: SyncItemStatus
  attempts: number
  last_error?: string
}

const QUEUE_KEY = 'vg_field_queue'
const TASKS_KEY = 'vg_field_tasks'
const FIELD_LAST_SYNC = 'vg_field_last_sync'

export const SEED_TASKS: FieldTask[] = [
  {
    id: 'TSK-301',
    caseId: 'ALB-100246',
    title: 'Substation visual inspection — SS-KOM-02',
    type: 'inspection',
    location: 'Kombinat industrial zone',
    district: 'Kombinat',
    lat: 41.305,
    lon: 19.778,
    status: 'accepted',
    priority: 'high',
    due: '2026-06-20',
    assignedBy: 'Distribution Control',
    notes: 'Check transformer oil level and switchgear temperature.',
    photos: 0,
  },
  {
    id: 'TSK-302',
    title: 'Verify pole replacement — Kamëz L3',
    type: 'maintenance_verify',
    location: 'Rruga e Kamzës',
    district: 'Kamëz',
    lat: 41.381,
    lon: 19.76,
    status: 'pending',
    priority: 'medium',
    due: '2026-06-21',
    assignedBy: 'Maintenance Desk',
    notes: 'Confirm grounding and conductor tension after repair.',
    photos: 0,
  },
  {
    id: 'TSK-303',
    title: 'Emergency fault — partial outage Durrës Plazh',
    type: 'emergency',
    location: 'Plazh coastal feeder',
    district: 'Durrës Plazh',
    lat: 41.3,
    lon: 19.455,
    status: 'in_progress',
    priority: 'critical',
    due: '2026-06-20',
    assignedBy: 'Outage Control',
    notes: 'Document damage, safety hazards, estimated repair scope.',
    photos: 2,
  },
  {
    id: 'TSK-304',
    caseId: 'ALB-100512',
    title: 'Meter bypass investigation — ALB-100512',
    type: 'fault_report',
    location: 'Tiranë Qendër sector 4',
    district: 'Tiranë Qendër',
    lat: 41.3275,
    lon: 19.8189,
    status: 'pending',
    priority: 'high',
    due: '2026-06-22',
    assignedBy: 'Fraud Operations',
    notes: 'Citizen report follow-up. Capture evidence if confirmed.',
    photos: 0,
  },
]

export const SEED_MESSAGES: FieldMessage[] = [
  { id: 'M1', from: 'Distribution Control', text: 'Priority update: TSK-303 is now critical — proceed immediately.', time: '09:15', urgent: true },
  { id: 'M2', from: 'Maintenance Desk', text: 'MO-881 completion photos received. Awaiting your verification on TSK-302.', time: '08:40', urgent: false },
  { id: 'M3', from: 'Outage Control', text: 'Estimated restoration for Durrës sector moved to 16:45.', time: 'Yesterday', urgent: false },
]

export async function getFieldTasks(): Promise<FieldTask[]> {
  try {
    const raw = await AsyncStorage.getItem(TASKS_KEY)
    if (raw) return JSON.parse(raw) as FieldTask[]
  } catch {
    /* ignore */
  }
  return SEED_TASKS
}

export async function saveFieldTasks(tasks: FieldTask[]): Promise<void> {
  await AsyncStorage.setItem(TASKS_KEY, JSON.stringify(tasks))
}

export async function getFieldQueue(): Promise<PendingUpload[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY)
    const list: PendingUpload[] = raw ? JSON.parse(raw) : []
    return list.map((item) => ({
      ...item,
      syncStatus: item.syncStatus ?? 'pending',
      attempts: item.attempts ?? 0,
    }))
  } catch {
    return []
  }
}

async function saveFieldQueue(queue: PendingUpload[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
}

export async function enqueueFieldUpload(item: Omit<PendingUpload, 'id' | 'created_at' | 'syncStatus' | 'attempts'>): Promise<void> {
  const queue = await getFieldQueue()
  queue.push({
    ...item,
    id: `UPL-${Date.now()}`,
    created_at: new Date().toISOString(),
    syncStatus: 'pending',
    attempts: 0,
  })
  await saveFieldQueue(queue)
}

export async function getFieldLastSync(): Promise<string | null> {
  return AsyncStorage.getItem(FIELD_LAST_SYNC)
}

export interface FieldFlushResult {
  remaining: number
  failed: number
  synced: number
}

/** Upload queue with retry — keeps failed items for retry. */
export async function flushFieldQueue(): Promise<FieldFlushResult> {
  const queue = await getFieldQueue()
  if (!queue.length) return { remaining: 0, failed: 0, synced: 0 }

  const online = await isOnline()
  if (!online) return { remaining: queue.length, failed: queue.filter((q) => q.syncStatus === 'failed').length, synced: 0 }

  const remaining: PendingUpload[] = []
  let synced = 0
  let failed = 0

  for (const item of queue) {
    const uploading: PendingUpload = { ...item, syncStatus: 'syncing' }
    try {
      const res = await fetch(`${getApiBase()}/api/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: item.kind,
          description: `[Field upload] ${item.label} for task ${item.taskId}`,
          media: [item.label],
        }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      synced++
      await setSyncMeta(item.id, { status: 'pending', attempts: 0, updated_at: new Date().toISOString() })
    } catch (e) {
      const attempts = item.attempts + 1
      failed++
      remaining.push({
        ...uploading,
        syncStatus: 'failed',
        attempts,
        last_error: e instanceof Error ? e.message : 'sync failed',
      })
    }
  }

  await saveFieldQueue(remaining)
  if (synced > 0 && remaining.length === 0) {
    await AsyncStorage.setItem(FIELD_LAST_SYNC, new Date().toISOString())
  }
  return { remaining: remaining.length, failed, synced }
}

export function tasksToRouteStops(tasks: FieldTask[]) {
  return tasks
    .filter((t) => t.status === 'accepted' || t.status === 'in_progress')
    .slice(0, 6)
    .map((t, i) => ({
      id: t.id,
      name: t.title.split('—')[0].trim(),
      order: i + 1,
      lat: t.lat,
      lon: t.lon,
      risk_score: t.priority === 'critical' ? 90 : t.priority === 'high' ? 75 : t.priority === 'medium' ? 55 : 35,
    }))
}

export function countQueueByStatus(queue: PendingUpload[]) {
  return {
    pending: queue.filter((q) => q.syncStatus === 'pending').length,
    failed: queue.filter((q) => q.syncStatus === 'failed').length,
    syncing: queue.filter((q) => q.syncStatus === 'syncing').length,
  }
}
