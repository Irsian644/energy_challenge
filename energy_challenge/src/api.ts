import AsyncStorage from '@react-native-async-storage/async-storage'
import { applyApiBaseFromBoot } from './bootstrap'
import { readCache, writeCache } from './apiCache'
import { mergeCasesWithStatus } from './caseStatus'
import {
  SEED_CASES,
  SEED_CLUSTERS,
  SEED_REGIONS,
  SEED_ROUTE,
  SEED_STATS,
  fallbackTimeseries,
  type Case,
  type CaseStatus,
  type ClusterInfo,
  type RegionInfo,
  type StatsInfo,
} from './data'
import { CACHE_CASES_KEY } from './cacheKeys'

// Backend base URL. Configurable at runtime from the in-app Settings screen and
// persisted, so a physical device can point at your machine's LAN IP without a
// rebuild. Defaults to localhost for simulators.
function defaultApiBase(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('./env').ENV.API_URL as string
  } catch {
    return 'http://localhost:8000'
  }
}
const DEFAULT_BASE = defaultApiBase()
let apiBase = DEFAULT_BASE

const CACHE_CASES = CACHE_CASES_KEY
const QUEUE_KEY = 'vg_sync_queue'
const REPORT_QUEUE_KEY = 'vg_report_queue'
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

/** Apply URL from boot bundle (skips extra storage read). */
export function setApiBaseFromBoot(saved: string | null): string {
  apiBase = applyApiBaseFromBoot(saved, DEFAULT_BASE)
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
  /** @deprecated use photo_uris.length */
  photos: number
  photo_uris?: string[]
  gps_lat?: number
  gps_lon?: number
  gps_accuracy?: number
  created_at: string
  syncStatus?: 'pending' | 'syncing' | 'failed'
  attempts?: number
  last_error?: string
}

async function tryFetch<T>(path: string, ms = 1800): Promise<T | null> {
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

function rowToCase(row: {
  id: string
  name: string
  segment: string
  district: string
  lat?: number
  lon?: number
  risk_score: number
  fraud_probability: number
  primary_factor?: string | null
  status?: string
}): Case {
  const status: CaseStatus =
    row.status === 'investigating' || row.status === 'resolved' || row.status === 'new'
      ? row.status
      : 'new'
  return {
    id: row.id,
    name: row.name,
    segment: row.segment,
    district: row.district,
    feeder_id: '—',
    contract_kw: 0,
    lat: row.lat ?? 41.3,
    lon: row.lon ?? 19.8,
    risk_score: row.risk_score,
    fraud_probability: row.fraud_probability,
    primary_factor: row.primary_factor ?? '',
    factors: [],
    timeseries: [],
    status,
  }
}

/** Instant list from disk — used to paint the inspector UI before network returns. */
export async function getCachedCases(): Promise<Case[]> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_CASES)
    return raw ? (JSON.parse(raw) as Case[]) : []
  } catch {
    return []
  }
}

/** Full customer list from API — paginated for faster first paint. */
const CUSTOMERS_LIST_PATH = '/api/customers?sort=risk_desc&limit=250&min_risk=0'

type ApiCustomerRow = Parameters<typeof rowToCase>[0]

/** Single list request — detail fields load lazily via `loadCaseDetail`. */
export async function loadCases(): Promise<{ cases: Case[]; source: 'live' | 'cached' | 'seed' }> {
  const cached = await getCachedCases()
  const online = await isOnline()
  if (!online) {
    if (cached.length) return { cases: await mergeCasesWithStatus(cached), source: 'cached' }
    return { cases: await mergeCasesWithStatus(SEED_CASES), source: 'seed' }
  }

  const live = await tryFetch<{ items: ApiCustomerRow[] }>(CUSTOMERS_LIST_PATH, 4000)
  if (live?.items?.length) {
    const cases = live.items.map(rowToCase)
    void AsyncStorage.setItem(CACHE_CASES, JSON.stringify(cases))
    return { cases: await mergeCasesWithStatus(cases), source: 'live' }
  }

  if (cached.length) return { cases: await mergeCasesWithStatus(cached), source: 'cached' }
  return { cases: await mergeCasesWithStatus(SEED_CASES), source: 'seed' }
}

function parseTimeseries(raw: unknown): number[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((t) => (typeof t === 'number' ? t : Number((t as { kwh?: number }).kwh ?? 0)))
    .filter((v) => Number.isFinite(v) && v >= 0)
}

function seedDetailFor(id: string): Partial<Case> | null {
  const seed = SEED_CASES.find((c) => c.id === id)
  if (!seed) return null
  return {
    feeder_id: seed.feeder_id,
    contract_kw: seed.contract_kw,
    factors: seed.factors,
    timeseries: seed.timeseries,
  }
}

/** Fetch full case detail when the user opens a customer (factors, timeseries, feeder). */
export async function loadCaseDetail(id: string): Promise<Partial<Case>> {
  const d = await tryFetch<any>(`/api/customers/${id}`, 2500)
  if (!d) {
    return (
      seedDetailFor(id) ?? {
        timeseries: fallbackTimeseries(50, 30),
        factors: [],
      }
    )
  }
  const timeseries = parseTimeseries(d.timeseries)
  const seed = seedDetailFor(id)
  return {
    feeder_id: d.feeder_id ?? seed?.feeder_id ?? '—',
    contract_kw: d.contract_kw ?? seed?.contract_kw ?? 0,
    factors: d.factors?.slice(0, 5) ?? seed?.factors ?? [],
    timeseries: timeseries.length ? timeseries : seed?.timeseries ?? fallbackTimeseries(d.risk_score ?? 50, d.contract_kw ?? 30),
  }
}

export async function loadRoute(fallbackCases?: Case[]) {
  const cached = readCache<ReturnType<typeof normalizeRoute>>('api:route', 120_000)
  if (cached?.stops?.length) return cached
  const live = await tryFetch<typeof SEED_ROUTE>('/api/route?min_risk=55&limit=8', 2500)
  let data = normalizeRoute(live ?? SEED_ROUTE)
  if (!data.stops.length && fallbackCases?.length) {
    data = buildRouteFromCases(fallbackCases)
  }
  if (!data.stops.length) {
    data = normalizeRoute(SEED_ROUTE)
  }
  if (data.stops.length) writeCache('api:route', data)
  return data
}

export function buildRouteFromCases(cases: Case[]) {
  const stops = cases
    .filter((c) => c.risk_score >= 55)
    .sort((a, b) => b.risk_score - a.risk_score)
    .slice(0, 8)
    .map((c, i) => ({
      id: c.id,
      name: c.name,
      lat: c.lat,
      lon: c.lon,
      risk_score: c.risk_score,
      order: i + 1,
    }))
  return {
    total_km: stops.length > 1 ? Math.round(stops.length * 3.4 * 10) / 10 : 0,
    stops,
  }
}

function normalizeRoute(raw: typeof SEED_ROUTE) {
  return {
    total_km: raw.total_km ?? 0,
    stops: (raw.stops ?? []).map((s, i) => ({
      id: s.id,
      name: s.name,
      lat: 'lat' in s ? Number((s as { lat?: number }).lat ?? 41.33) : 41.33,
      lon: 'lon' in s ? Number((s as { lon?: number }).lon ?? 19.82) : 19.82,
      risk_score: Number(s.risk_score ?? 0),
      order: s.order ?? i + 1,
    })),
  }
}

export async function loadStats(): Promise<StatsInfo> {
  const cached = readCache<StatsInfo>('api:stats', 120_000)
  if (cached) return cached
  const live = await tryFetch<any>('/api/stats', 1200)
  if (live) {
    const data: StatsInfo = {
      total_customers: live.total_customers ?? SEED_STATS.total_customers,
      open_alerts: live.open_alerts ?? SEED_STATS.open_alerts,
      high_risk_count: live.high_risk_count ?? SEED_STATS.high_risk_count,
      avg_risk: live.avg_risk ?? SEED_STATS.avg_risk,
      estimated_annual_loss_all: live.estimated_annual_loss_all ?? SEED_STATS.estimated_annual_loss_all,
      currency: live.currency ?? SEED_STATS.currency,
    }
    writeCache('api:stats', data)
    return data
  }
  return statsFromCases(SEED_CASES)
}

/** Recompute dashboard stats from a case list (offline / seed fallback). */
export function statsFromCases(cases: Case[]): StatsInfo {
  if (!cases.length) return SEED_STATS
  const avg = cases.reduce((s, c) => s + c.risk_score, 0) / cases.length
  const high = cases.filter((c) => c.risk_score >= 55).length
  const alerts = cases.filter((c) => c.risk_score >= 35).length
  return {
    total_customers: cases.length,
    open_alerts: alerts,
    high_risk_count: high,
    avg_risk: Math.round(avg * 10) / 10,
    estimated_annual_loss_all: Math.round(high * 41200 + alerts * 8200),
    currency: 'ALL',
  }
}

export async function loadClusters(): Promise<ClusterInfo[]> {
  const cached = readCache<ClusterInfo[]>('api:clusters', 120_000)
  if (cached) return cached
  const live = await tryFetch<ClusterInfo[]>('/api/clusters', 1200)
  const data = live ?? SEED_CLUSTERS
  writeCache('api:clusters', data)
  return data
}

export async function loadRegions(): Promise<RegionInfo[]> {
  const cached = readCache<RegionInfo[]>('api:regions', 120_000)
  if (cached) return cached
  const live = await tryFetch<any[]>('/api/regions', 1200)
  const data = live ? live.map((r) => ({ district: r.district, customers: r.customers, avg_risk: r.avg_risk, high_risk: r.high_risk })) : SEED_REGIONS
  writeCache('api:regions', data)
  return data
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

const OVERVIEW_CACHE = 'vg_citizen_overview'

export async function getCachedOverview(): Promise<CitizenOverview | null> {
  try {
    const raw = await AsyncStorage.getItem(OVERVIEW_CACHE)
    return raw ? (JSON.parse(raw) as CitizenOverview) : null
  } catch {
    return null
  }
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
  daily: Array.from({ length: 14 }, (_, i) => ({ label: `${i + 1}`, kwh: Math.round((7 + (i % 5) * 1.2) * 10) / 10 })),
  weekly: Array.from({ length: 8 }, (_, i) => ({ label: `W${i + 1}`, kwh: Math.round((55 + i * 4) * 10) / 10 })),
  monthly: [
    { label: 'Jan', kwh: 248 },
    { label: 'Feb', kwh: 231 },
    { label: 'Mar', kwh: 265 },
    { label: 'Apr', kwh: 252 },
    { label: 'May', kwh: 271 },
    { label: 'Jun', kwh: 286 },
  ],
  yearly: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m, i) => ({
    label: m,
    kwh: Math.round((230 + (i % 6) * 18) * 10) / 10,
  })),
}

export async function citizenMe(lang = 'en', customerId?: string): Promise<CitizenOverview> {
  const cached = await getCachedOverview()
  const online = await isOnline()
  if (!online && cached) return { ...cached, recommendations: cached.recommendations ?? [] }

  const path = customerId
    ? `/api/citizen/${customerId}/overview?lang=${lang}`
    : `/api/citizen/me?lang=${lang}`
  const live = await tryFetch<CitizenOverview>(path, 1200)
  if (live) {
    void AsyncStorage.setItem(OVERVIEW_CACHE, JSON.stringify(live))
    return { ...live, recommendations: live.recommendations ?? [] }
  }
  if (cached) return { ...cached, recommendations: cached.recommendations ?? [] }
  return SEED_OVERVIEW
}

export { SEED_OVERVIEW }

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

export interface AssistantResponse {
  reply: string
  suggestions: string[]
  source: 'live' | 'offline'
  error?: string
}

export async function askAssistant(
  message: string,
  customer_id?: string,
  lang = 'en',
): Promise<AssistantResponse> {
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 8000)
    const res = await fetch(`${apiBase}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, customer_id, lang }),
      signal: ctrl.signal,
    })
    clearTimeout(timer)
    if (res.ok) {
      const data = await res.json()
      return {
        reply: data.reply ?? '',
        suggestions: data.suggestions ?? [],
        source: 'live',
      }
    }
    const errText = res.status === 503 ? 'Service unavailable' : `HTTP ${res.status}`
    throw new Error(errText)
  } catch (e) {
    const offline = {
      en: {
        reply:
          "Can't reach the server right now. Check your connection or API URL in Settings. You can still view Usage data and submit reports offline.",
        suggestions: ['What will my bill be?', 'How can I save energy?', 'Is my usage normal?'],
      },
      sq: {
        reply:
          'Nuk arrij dot serverin. Kontrollo lidhjen ose URL-në e API në Cilësime. Mund të shohësh Konsumin dhe të raportosh edhe offline.',
        suggestions: ['Sa do të jetë fatura ime?', 'Si mund të kursej energji?', 'A është konsumi im normal?'],
      },
    }
    const pack = lang === 'sq' ? offline.sq : offline.en
    return {
      ...pack,
      source: 'offline',
      error: e instanceof Error ? e.message : 'network',
    }
  }
}

// ------------------------------------------------------------------- geo ----
export interface GeoFeature {
  type: 'Feature'
  geometry: { type: 'Point'; coordinates: [number, number] }
  properties: {
    id: string
    name: string
    district: string
    segment: string
    risk_score: number
    risk_band: string
  }
}

export interface GeoCollection {
  type: 'FeatureCollection'
  features: GeoFeature[]
}

/** Live GeoJSON from `/api/geo` — used to enrich map markers. */
export async function loadGeo(minRisk = 0): Promise<GeoCollection | null> {
  return tryFetch<GeoCollection>(`/api/geo?min_risk=${minRisk}`, 4000)
}

/** Merge GeoJSON features into Case[] when coordinates exist. */
export function casesFromGeo(geo: GeoCollection): Case[] {
  return geo.features.map((f) => ({
    id: f.properties.id,
    name: f.properties.name,
    segment: f.properties.segment as Case['segment'],
    district: f.properties.district,
    feeder_id: '—',
    contract_kw: 0,
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
    risk_score: f.properties.risk_score,
    fraud_probability: f.properties.risk_score / 100,
    primary_factor: f.properties.risk_band,
    factors: [],
    timeseries: [],
    status: 'new' as CaseStatus,
  }))
}

// ------------------------------------------------------------------- auth ---
export interface AuthUser {
  name: string
  email: string
  role: 'citizen' | 'inspector' | 'operator' | 'field_team'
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
    /* fall through to offline queue */
  }
  const queue = await getReportQueue()
  const offline: Report = {
    id: `RPT-OFF-${Date.now()}`,
    reporter: payload.customer_id ?? 'anonymous',
    type: payload.type,
    description: payload.description,
    district: payload.district ?? null,
    status: 'new',
    assigned_to: null,
    created_at: new Date().toISOString(),
  }
  queue.push({ payload, offline })
  await AsyncStorage.setItem(REPORT_QUEUE_KEY, JSON.stringify(queue))
  return offline
}

interface QueuedReport {
  payload: Parameters<typeof createReport>[0]
  offline: Report
}

async function getReportQueue(): Promise<QueuedReport[]> {
  try {
    const raw = await AsyncStorage.getItem(REPORT_QUEUE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export async function flushReportQueue(): Promise<number> {
  const queue = await getReportQueue()
  if (!queue.length) return 0
  if (!(await isOnline())) return queue.length

  const failed: QueuedReport[] = []
  for (const item of queue) {
    try {
      const res = await fetch(`${apiBase}/api/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.payload),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
    } catch {
      failed.push(item)
    }
  }
  await AsyncStorage.setItem(REPORT_QUEUE_KEY, JSON.stringify(failed))
  return failed.length
}

export async function listReports(): Promise<Report[]> {
  return (await tryFetch<Report[]>('/api/reports')) ?? []
}

let lastOnline: boolean | null = null
let lastOnlineAt = 0

export async function isOnline(): Promise<boolean> {
  const now = Date.now()
  if (lastOnline !== null && now - lastOnlineAt < 8000) return lastOnline
  lastOnline = (await tryFetch('/api/health', 350)) !== null
  lastOnlineAt = now
  return lastOnline
}

// ---- offline sync queue -------------------------------------------------
export async function getQueue(): Promise<QueuedInspection[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY)
  return raw ? JSON.parse(raw) : []
}

export async function enqueue(item: QueuedInspection): Promise<boolean> {
  const queue = await getQueue()
  queue.push({ ...item, syncStatus: 'pending', attempts: 0 })
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  const remaining = await flushQueue()
  return remaining === 0
}

export interface FlushQueueResult {
  remaining: number
  failed: number
  synced: number
}

export async function flushQueue(): Promise<number> {
  const result = await flushQueueDetailed()
  return result.remaining
}

export async function flushQueueDetailed(): Promise<FlushQueueResult> {
  const queue = await getQueue()
  if (queue.length === 0) return { remaining: 0, failed: 0, synced: 0 }
  const online = await isOnline()
  if (!online) return { remaining: queue.length, failed: queue.filter((i) => i.syncStatus === 'failed').length, synced: 0 }

  const failed: QueuedInspection[] = []
  let synced = 0

  for (const item of queue) {
    try {
      let photoPayload: string[] | undefined
      if (item.photo_uris?.length) {
        const { photosForSync } = await import('./inspectionEvidence')
        photoPayload = await photosForSync(item.photo_uris, 2)
      }
      const res = await fetch(`${apiBase}/api/inspections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_id: item.customer_id,
          assigned_to: 'Field inspector',
          status: 'completed',
          notes: item.notes,
          gps_lat: item.gps_lat,
          gps_lon: item.gps_lon,
          photos: photoPayload,
        }),
      })
      if (!res.ok) throw new Error(`POST HTTP ${res.status}`)
      const insp = await res.json()
      const patch = await fetch(`${apiBase}/api/inspections/${insp.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outcome: item.outcome,
          notes: item.notes,
          photos: photoPayload,
        }),
      })
      if (!patch.ok) throw new Error(`PATCH HTTP ${patch.status}`)
      synced++
    } catch (e) {
      failed.push({
        ...item,
        syncStatus: 'failed',
        attempts: (item.attempts ?? 0) + 1,
        last_error: e instanceof Error ? e.message : 'sync failed',
      })
    }
  }
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(failed))
  if (failed.length === 0) {
    await AsyncStorage.setItem(LAST_SYNC, new Date().toISOString())
  }
  return { remaining: failed.length, failed: failed.length, synced }
}

export async function getQueueStats(): Promise<{ pending: number; failed: number }> {
  const queue = await getQueue()
  return {
    pending: queue.filter((q) => q.syncStatus !== 'failed').length,
    failed: queue.filter((q) => q.syncStatus === 'failed').length,
  }
}

export async function getLastSync(): Promise<string | null> {
  return AsyncStorage.getItem(LAST_SYNC)
}

// ---- analysis & field ops -------------------------------------------------

export interface CaseAnalysis {
  customer_id: string
  risk_score: number
  risk_band: string
  explanations: string[]
  peer_comparison: { message: string; deviation_pct?: number }
  peer_percentile?: {
    percentile: number
    message: string
    peer_median_kwh?: number
    peer_count?: number
    match_type?: string
    exemplars?: { id: string; name: string; recent_kwh: number }[]
  }
  district_context: { message: string }
  analysis: {
    events: { type: string; message: string; severity?: string }[]
    summary: { change_pct: number; baseline_avg_kwh: number; recent_avg_kwh: number }
  }
}

export interface SpatialZone {
  cluster_id: number
  center_lat: number
  center_lon: number
  radius_km: number
  customer_count: number
  avg_risk: number
  max_risk: number
  high_risk_count: number
  critical_count: number
  districts: string[]
  label: string
  customer_ids: string[]
}

export interface ModelIntelligence {
  platform: string
  methods: { name: string; role: string; weight: string }[]
  signals: string[]
  metrics: Record<string, number>
  customers_scored: number
  challenge_coverage: Record<string, boolean>
}

export interface FeederNtlRisk {
  feeder_id: string
  customers: number
  avg_risk: number
  suspicious_count: number
  ntl_risk_score: number
  capacity_gap_pct: number
}

export interface InspectionQueueItem {
  customer_id: string
  customer_name: string
  district: string
  risk_score: number
  risk_band: string
  primary_factor: string | null
  status: string
}

export interface DataSourceInfo {
  mode: string
  label: string
  description: string
  production_ready: boolean
}

export interface NetworkHotspot {
  transformer_id: string
  district: string
  avg_risk: number
  suspicious_count: number
  insight: string
  nodes: { id: string; name: string; label: string; risk: number; risk_band: string }[]
}

export async function loadNetworkHotspot(limit = 6): Promise<NetworkHotspot | null> {
  const raw = await tryFetch<{
    transformer: { id: string; label: string; customers: number; suspicious_count: number }
    nodes: { id: string; name: string; label?: string; risk: number; risk_band: string; segment?: string }[]
    insight: string
  }>(`/api/network/hotspot?limit=${limit}`, 1500)
  if (!raw?.transformer) return null
  const avg = raw.nodes.length ? raw.nodes.reduce((s, n) => s + n.risk, 0) / raw.nodes.length : 0
  return {
    transformer_id: raw.transformer.id,
    district: raw.nodes[0]?.segment ?? raw.transformer.label,
    avg_risk: avg,
    suspicious_count: raw.transformer.suspicious_count,
    insight: raw.insight,
    nodes: raw.nodes.map((n) => ({
      id: n.id,
      name: n.name,
      label: n.label ?? n.name.split(' ')[0] ?? n.id,
      risk: n.risk,
      risk_band: n.risk_band,
    })),
  }
}

export async function loadCaseAnalysis(id: string): Promise<CaseAnalysis | null> {
  const raw = await tryFetch<any>(`/api/customers/${id}/analysis`, 2500)
  if (!raw) return null
  const nested = raw.analysis ?? {}
  const events = nested.events ?? []
  return {
    customer_id: raw.customer_id ?? id,
    risk_score: raw.risk_score ?? 0,
    risk_band: raw.risk_band ?? 'low',
    explanations: raw.explanations ?? [],
    peer_comparison: raw.peer_comparison ?? { message: '' },
    peer_percentile: raw.peer_percentile ?? undefined,
    district_context: raw.district_context ?? { message: '' },
    analysis: {
      events,
      summary: nested.summary ?? { change_pct: 0, baseline_avg_kwh: 0, recent_avg_kwh: 0 },
    },
  }
}

export async function loadInspectionQueue(minRisk = 55, limit = 12): Promise<InspectionQueueItem[]> {
  return (await tryFetch<InspectionQueueItem[]>(`/api/inspections/queue?min_risk=${minRisk}&limit=${limit}`, 1500)) ?? []
}

export async function loadDataSource(): Promise<DataSourceInfo | null> {
  return tryFetch<DataSourceInfo>('/api/data/source', 1200)
}

export async function loadSpatialHotspots(minRisk = 35): Promise<{ zones: SpatialZone[]; summary: string } | null> {
  const raw = await tryFetch<{ zones: SpatialZone[]; summary: string }>(`/api/hotspots/spatial?min_risk=${minRisk}&limit=8`, 2000)
  return raw ?? null
}

export async function loadModelIntelligence(): Promise<ModelIntelligence | null> {
  return tryFetch<ModelIntelligence>('/api/model/intelligence', 1500)
}

export async function loadFeederNtlRisk(limit = 6): Promise<FeederNtlRisk[]> {
  return (await tryFetch<FeederNtlRisk[]>(`/api/feeders/ntl-risk?limit=${limit}`, 1500)) ?? []
}
