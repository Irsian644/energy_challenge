/** Shared offline sync status types and helpers. */
import AsyncStorage from '@react-native-async-storage/async-storage'

export type SyncItemStatus = 'pending' | 'syncing' | 'failed'

export interface SyncMeta {
  status: SyncItemStatus
  attempts: number
  last_error?: string
  updated_at: string
}

const META_PREFIX = 'vg_sync_meta:'

export async function getSyncMeta(key: string): Promise<SyncMeta | null> {
  try {
    const raw = await AsyncStorage.getItem(META_PREFIX + key)
    return raw ? (JSON.parse(raw) as SyncMeta) : null
  } catch {
    return null
  }
}

export async function setSyncMeta(key: string, meta: SyncMeta): Promise<void> {
  await AsyncStorage.setItem(META_PREFIX + key, JSON.stringify(meta))
}

export async function clearSyncMeta(key: string): Promise<void> {
  await AsyncStorage.removeItem(META_PREFIX + key)
}

export function formatLastSync(iso: string | null, neverLabel: string): string {
  if (!iso) return neverLabel
  try {
    return new Date(iso).toLocaleString()
  } catch {
    return neverLabel
  }
}

export interface SyncSummary {
  pending: number
  failed: number
  syncing: number
}

export function summarizeQueue(lengths: { pending: number; failed: number; syncing?: number }): SyncSummary {
  return {
    pending: lengths.pending,
    failed: lengths.failed,
    syncing: lengths.syncing ?? 0,
  }
}
