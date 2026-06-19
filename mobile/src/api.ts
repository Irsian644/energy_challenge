import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  SEED_CASES,
  SEED_CLUSTERS,
  SEED_REGIONS,
  SEED_ROUTE,
  SEED_STATS,
  type Case,
  type ClusterInfo,
  type RegionInfo,
  type StatsInfo,
} from './data'

// Backend base URL. Configurable at runtime from the in-app Settings screen and
// persisted, so a physical device can point at your machine's LAN IP without a
// rebuild. Defaults to localhost for simulators.
const DEFAULT_BASE = 'http://localhost:8000'
let apiBase = DEFAULT_BASE

const CACHE_CASES = 'vg_cases'
const QUEUE_KEY = 'vg_sync_queue'
const LAST_SYNC = 'vg_last_sync'
const API_BASE_KEY = 'vg_api_base'

export async function initApiBase(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(API_BASE_KEY)
    if (saved) apiBase = saved
  } catch {
    /* ignore */
  }
  return apiBase
}

export function getApiBase(): string {
  return apiBase
}

export async function setApiBase(url: string): Promise<void> {
  apiBase = url.trim().replace(/\/+$/, '') || DEFAULT_BASE
  await AsyncStorage.setItem(API_BASE_KEY, apiBase)
}

export interface QueuedInspection {
  customer_id: string
  customer_name: string
  outcome: 'confirmed' | 'cleared'
  notes: string
  photos: number
  created_at: string
}

async function tryFetch<T>(path: string, ms = 2500): Promise<T | null> {
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), ms)
    const res = await fetch(`${apiBase}${path}`, { signal: ctrl.signal })
    clearTimeout(timer)
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export async function loadCases(): Promise<{ cases: Case[]; source: 'live' | 'cached' | 'seed' }> {
  const live = await tryFetch<{ items: any[] }>('/api/customers?sort=risk_desc&limit=25&min_risk=45')
  if (live?.items?.length) {
    const cases: Case[] = await Promise.all(
      live.items.slice(0, 12).map(async (row) => {
        const d = await tryFetch<any>(`/api/customers/${row.id}`)
        return {
          id: row.id,
          name: row.name,
          segment: row.segment,
          district: row.district,
          feeder_id: d?.feeder_id ?? '—',
          contract_kw: d?.contract_kw ?? 0,
          lat: row.lat ?? d?.lat ?? 41.3,
          lon: row.lon ?? d?.lon ?? 19.8,
          risk_score: row.risk_score,
          fraud_probability: row.fraud_probability,
          primary_factor: row.primary_factor ?? '',
          factors: d?.factors?.slice(0, 3) ?? [],
          timeseries: (d?.timeseries ?? []).map((t: any) => t.kwh),
        }
      }),
    )
    await AsyncStorage.setItem(CACHE_CASES, JSON.stringify(cases))
    return { cases, source: 'live' }
  }

  const cached = await AsyncStorage.getItem(CACHE_CASES)
  if (cached) return { cases: JSON.parse(cached), source: 'cached' }
  return { cases: SEED_CASES, source: 'seed' }
}

export async function loadRoute() {
  const live = await tryFetch<typeof SEED_ROUTE>('/api/route?min_risk=55&limit=8')
  return live ?? SEED_ROUTE
}

export async function loadStats(): Promise<StatsInfo> {
  const live = await tryFetch<any>('/api/stats')
  if (live) {
    return {
      total_customers: live.total_customers,
      open_alerts: live.open_alerts,
      high_risk_count: live.high_risk_count,
      avg_risk: live.avg_risk,
      estimated_annual_loss_all: live.estimated_annual_loss_all,
      currency: live.currency,
      metrics: {
        precision: live.model_metrics.precision,
        recall: live.model_metrics.recall,
        f1: live.model_metrics.f1,
        roc_auc: live.model_metrics.roc_auc,
      },
    }
  }
  return SEED_STATS
}

export async function loadClusters(): Promise<ClusterInfo[]> {
  return (await tryFetch<ClusterInfo[]>('/api/clusters')) ?? SEED_CLUSTERS
}

export async function loadRegions(): Promise<RegionInfo[]> {
  const live = await tryFetch<any[]>('/api/regions')
  if (live) return live.map((r) => ({ district: r.district, customers: r.customers, avg_risk: r.avg_risk, high_risk: r.high_risk }))
  return SEED_REGIONS
}

// ---------------------------------------------------------------- citizen ---
export interface CitizenOverview {
  customer_id: string
  name: string
  district: string
  segment: string
  live_kw: number
  today_kwh: number
  month_kwh: number
  prev_month_kwh: number
  change_pct: number
  predicted_month_kwh: number
  predicted_bill: number
  currency: string
  co2_kg: number
  risk_score: number
  anomaly: boolean
  recommendations: { icon: string; title: string; detail: string; saving_kwh: number }[]
}

export interface SeriesPoint {
  label: string
  kwh: number
}

export interface Compare {
  current_kwh: number
  previous_kwh: number
  change_pct: number
  current_bill: number
  previous_bill: number
  currency: string
}

export interface Report {
  id: string
  reporter: string
  type: string
  description: string
  district: string | null
  status: string
  assigned_to: string | null
  created_at: string
}

const SEED_OVERVIEW: CitizenOverview = {
  customer_id: 'ALB-100135',
  name: 'Rudina Krasniqi',
  district: 'Tiranë Qendër',
  segment: 'residential',
  live_kw: 0.52,
  today_kwh: 9.4,
  month_kwh: 286.0,
  prev_month_kwh: 251.0,
  change_pct: 14.0,
  predicted_month_kwh: 475.3,
  predicted_bill: 6654,
  currency: 'ALL',
  co2_kg: 199.6,
  risk_score: 12,
  anomaly: false,
  recommendations: [
    { icon: 'bulb', title: 'Switch to LED lighting', detail: 'Replacing halogen bulbs can cut lighting energy up to 80%.', saving_kwh: 11 },
    { icon: 'thermometer', title: 'Optimise heating/cooling', detail: 'Each 1°C closer to outdoor temp saves ~6% energy.', saving_kwh: 14 },
    { icon: 'leaf', title: 'Standby power audit', detail: 'Unplug idle electronics to save 5-10% of your bill.', saving_kwh: 6 },
  ],
}

const SEED_SERIES: Record<string, SeriesPoint[]> = {
  daily: Array.from({ length: 14 }, (_, i) => ({ label: `${i + 1}`, kwh: Math.round((7 + Math.random() * 6) * 10) / 10 })),
  weekly: Array.from({ length: 8 }, (_, i) => ({ label: `W${i + 1}`, kwh: Math.round((55 + Math.random() * 30) * 10) / 10 })),
  monthly: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map((m) => ({ label: m, kwh: Math.round((240 + Math.random() * 90) * 10) / 10 })),
  yearly: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m) => ({ label: m, kwh: Math.round((230 + Math.random() * 120) * 10) / 10 })),
}

export async function citizenMe(lang = 'en', customerId?: string): Promise<CitizenOverview> {
  const path = customerId
    ? `/api/citizen/${customerId}/overview?lang=${lang}`
    : `/api/citizen/me?lang=${lang}`
  return (await tryFetch<CitizenOverview>(path)) ?? SEED_OVERVIEW
}

export async function citizenSeries(id: string, period: string): Promise<SeriesPoint[]> {
  return (await tryFetch<SeriesPoint[]>(`/api/citizen/${id}/series?period=${period}`)) ?? SEED_SERIES[period] ?? []
}

export async function citizenCompare(id: string): Promise<Compare> {
  return (
    (await tryFetch<Compare>(`/api/citizen/${id}/compare`)) ?? {
      current_kwh: 286,
      previous_kwh: 251,
      change_pct: 14,
      current_bill: 4004,
      previous_bill: 3514,
      currency: 'ALL',
    }
  )
}

export async function askAssistant(
  message: string,
  customer_id?: string,
  lang = 'en',
): Promise<{ reply: string; suggestions: string[] }> {
  try {
    const res = await fetch(`${apiBase}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, customer_id, lang }),
    })
    if (res.ok) return await res.json()
  } catch {
    /* fall through to offline reply */
  }
  const offline = {
    en: {
      reply:
        "I'm offline right now, but I can still help: open the Report tab to flag suspected theft, or check the Usage tab to see your consumption trends.",
      suggestions: ['What will my bill be?', 'How can I save energy?', 'Is my usage normal?'],
    },
    sq: {
      reply:
        'Jam jashtë linje tani, por mund të ndihmoj: hap skedën Raporto për të sinjalizuar një vjedhje, ose shiko skedën Konsumi për tendencat e tua.',
      suggestions: ['Sa do të jetë fatura ime?', 'Si mund të kursej energji?', 'A është konsumi im normal?'],
    },
  }
  return lang === 'sq' ? offline.sq : offline.en
}

// ------------------------------------------------------------------- auth ---
export interface AuthUser {
  name: string
  email: string
  role: 'citizen' | 'inspector'
  customer_id: string | null
}

export interface AuthResult {
  token: string
  user: AuthUser
}

async function authPost(path: string, body: unknown): Promise<{ ok: true; data: AuthResult } | { ok: false; error: string }> {
  try {
    const res = await fetch(`${apiBase}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const json = await res.json().catch(() => ({}))
    if (res.ok) return { ok: true, data: json as AuthResult }
    return { ok: false, error: (json as { detail?: string }).detail ?? 'Request failed' }
  } catch {
    return { ok: false, error: 'offline' }
  }
}

export function signup(name: string, email: string, password: string, role: string) {
  return authPost('/api/auth/signup', { name, email, password, role })
}

export function login(email: string, password: string) {
  return authPost('/api/auth/login', { email, password })
}

export async function logout(token: string): Promise<void> {
  try {
    await fetch(`${apiBase}/api/auth/logout?token=${encodeURIComponent(token)}`, { method: 'POST' })
  } catch {
    /* ignore */
  }
}

export async function createReport(payload: {
  type: string
  description: string
  customer_id?: string
  district?: string
  media?: string[]
}): Promise<Report | null> {
  try {
    const res = await fetch(`${apiBase}/api/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (res.ok) return await res.json()
  } catch {
    /* ignore */
  }
  return null
}

export async function listReports(): Promise<Report[]> {
  return (await tryFetch<Report[]>('/api/reports')) ?? []
}

export async function isOnline(): Promise<boolean> {
  return (await tryFetch('/api/health', 1500)) !== null
}

// ---- offline sync queue -------------------------------------------------
export async function getQueue(): Promise<QueuedInspection[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY)
  return raw ? JSON.parse(raw) : []
}

export async function enqueue(item: QueuedInspection): Promise<boolean> {
  const queue = await getQueue()
  queue.push(item)
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  // Attempt an immediate flush; returns true if it synced now.
  const remaining = await flushQueue()
  return remaining === 0
}

export async function flushQueue(): Promise<number> {
  const queue = await getQueue()
  if (queue.length === 0) return 0
  const online = await isOnline()
  if (!online) return queue.length

  const failed: QueuedInspection[] = []
  for (const item of queue) {
    try {
      const res = await fetch(`${apiBase}/api/inspections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_id: item.customer_id,
          assigned_to: 'Field inspector',
          status: 'completed',
          notes: item.notes,
        }),
      })
      const insp = await res.json()
      await fetch(`${apiBase}/api/inspections/${insp.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outcome: item.outcome, notes: item.notes }),
      })
    } catch {
      failed.push(item)
    }
  }
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(failed))
  if (failed.length === 0) {
    await AsyncStorage.setItem(LAST_SYNC, new Date().toISOString())
  }
  return failed.length
}

export async function getLastSync(): Promise<string | null> {
  return AsyncStorage.getItem(LAST_SYNC)
}
