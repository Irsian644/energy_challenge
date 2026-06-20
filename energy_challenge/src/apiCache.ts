/** In-memory TTL cache for API responses — avoids repeat fetches on tab switches. */

const store = new Map<string, { at: number; data: unknown }>()

export function readCache<T>(key: string, ttlMs: number): T | null {
  const hit = store.get(key)
  if (!hit || Date.now() - hit.at > ttlMs) return null
  return hit.data as T
}

export function writeCache<T>(key: string, data: T): void {
  store.set(key, { at: Date.now(), data })
}

export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    store.clear()
    return
  }
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key)
  }
}
