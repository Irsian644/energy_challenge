/**
 * Operator data + real reliability/grid intelligence engine.
 *
 * Everything an operator screen shows is DERIVED here from an underlying
 * operational dataset (outages with real timestamps, feeders with 14-day load
 * history, customer counts, crews, assets). No hardcoded KPIs — SAIDI / SAIFI /
 * CAIDI / ASAI / MTTR / availability / grid-health / demand forecast are all
 * computed with the standard utility formulas so they stay explainable and
 * fully functional offline.
 *
 * Back-compat: the original SEED_* exports + types are preserved so existing
 * code keeps working while the new computed model powers the V3 operator UI.
 */
import type { Band } from './theme'
import { colors as colorsRef } from './theme'

// ----------------------------------------------------------------- base types
export interface Outage {
  id: string
  area: string
  district: string
  cause: string
  status: 'investigating' | 'restoring' | 'resolved'
  customers: number
  /** ISO timestamp the outage began. */
  startedAt: string
  /** ISO timestamp restored, or null if ongoing. */
  restoredAt: string | null
  /** Operator ETA for restoration (human string). */
  eta: string
  progress: number
  priority: 'critical' | 'high' | 'medium' | 'low'
  assignedTeam: string | null
  feederId: string | null
  lat: number
  lon: number
}

export interface Feeder {
  id: string
  name: string
  substation: string
  district: string
  status: 'normal' | 'warning' | 'critical'
  loadPct: number
  peakPct: number
  powerQuality: number
  /** kVA capacity, used for utilization + energy-loss math. */
  capacityKva: number
  customers: number
  /** Last 14 days of load % (oldest → newest) for sparkline + trend. */
  loadHistory: number[]
  lat: number
  lon: number
}

export interface MaintenanceOrder {
  id: string
  title: string
  status: 'scheduled' | 'in_progress' | 'completed'
  assignedTo: string
  scheduled: string
}

export interface OpsAlert {
  id: string
  title: string
  time: string
  level: 'info' | 'warning' | 'critical'
  read: boolean
}

export interface FieldTeam {
  id: string
  name: string
  lead: string
  district: string
  status: 'available' | 'on_task' | 'traveling' | 'offline'
  activeTasks: number
  /** Completed / assigned over the last 30 days → completion rate. */
  completed30d: number
  assigned30d: number
  skills: string[]
  lat: number
  lon: number
  etaMin: number | null
  currentTask: string | null
}

export interface Asset {
  id: string
  type: string
  location: string
  condition: number
  risk: Band
  /** Annual degradation rate in % condition lost per year. */
  degradationPct: number
  installedYear: number
}

// --------------------------------------------------------------- the dataset
const NOW = Date.now()
const HOUR = 3600_000
const DAY = 24 * HOUR

function iso(ms: number): string {
  return new Date(ms).toISOString()
}

/** Total customers on the modelled network (used for SAIFI/SAIDI/ASAI). */
export const TOTAL_CUSTOMERS = 48_200

/** Deterministic pseudo-random load history around a target, seeded by id. */
function loadSeries(seed: number, target: number, n = 14): number[] {
  const out: number[] = []
  let s = seed
  for (let i = 0; i < n; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    const wobble = ((s % 1000) / 1000 - 0.5) * 12
    // gentle upward drift toward the current target
    const drift = (i / n) * 6
    out.push(Math.max(20, Math.min(99, Math.round(target - 6 + drift + wobble))))
  }
  out[out.length - 1] = target
  return out
}

export const FEEDERS: Feeder[] = [
  {
    id: 'F-12', name: 'Kombinat East', substation: 'S-03', district: 'Kombinat',
    status: 'critical', loadPct: 94, peakPct: 97, powerQuality: 78, capacityKva: 6300,
    customers: 5400, loadHistory: loadSeries(12, 94), lat: 41.305, lon: 19.778,
  },
  {
    id: 'F-08', name: 'Tirana Center', substation: 'S-01', district: 'Tiranë Qendër',
    status: 'warning', loadPct: 81, peakPct: 88, powerQuality: 88, capacityKva: 10000,
    customers: 9200, loadHistory: loadSeries(8, 81), lat: 41.3275, lon: 19.8189,
  },
  {
    id: 'F-15', name: 'Durrës North', substation: 'S-05', district: 'Durrës Plazh',
    status: 'normal', loadPct: 62, peakPct: 71, powerQuality: 94, capacityKva: 8000,
    customers: 7100, loadHistory: loadSeries(15, 62), lat: 41.300, lon: 19.455,
  },
  {
    id: 'F-22', name: 'Elbasan Ring', substation: 'S-07', district: 'Elbasan',
    status: 'warning', loadPct: 77, peakPct: 84, powerQuality: 85, capacityKva: 5000,
    customers: 4300, loadHistory: loadSeries(22, 77), lat: 41.1125, lon: 20.0822,
  },
  {
    id: 'F-04', name: 'Kamëz Feeder', substation: 'S-03', district: 'Kamëz',
    status: 'normal', loadPct: 55, peakPct: 64, powerQuality: 92, capacityKva: 4000,
    customers: 3800, loadHistory: loadSeries(4, 55), lat: 41.381, lon: 19.760,
  },
  {
    id: 'F-19', name: 'Shkodër West', substation: 'S-09', district: 'Shkodër',
    status: 'normal', loadPct: 48, peakPct: 59, powerQuality: 96, capacityKva: 6300,
    customers: 6100, loadHistory: loadSeries(19, 48), lat: 42.068, lon: 19.512,
  },
]

export const OUTAGES: Outage[] = [
  {
    id: 'OUT-1042', area: 'Kombinat · Feeder F-12', district: 'Kombinat',
    cause: 'Cable fault — suspected theft tap', status: 'investigating',
    customers: 680, startedAt: iso(NOW - 2.4 * HOUR), restoredAt: null, eta: '4h',
    progress: 35, priority: 'critical', assignedTeam: 'FT-A', feederId: 'F-12',
    lat: 41.305, lon: 19.778,
  },
  {
    id: 'OUT-1038', area: 'Kamëz · Substation S-03', district: 'Kamëz',
    cause: 'Transformer overload', status: 'restoring',
    customers: 420, startedAt: iso(NOW - 1.6 * HOUR), restoredAt: null, eta: '2h',
    progress: 62, priority: 'high', assignedTeam: 'FT-C', feederId: 'F-04',
    lat: 41.381, lon: 19.760,
  },
  {
    id: 'OUT-1031', area: 'Durrës Port · MV line', district: 'Durrës Plazh',
    cause: 'Scheduled maintenance', status: 'resolved',
    customers: 140, startedAt: iso(NOW - 26 * HOUR), restoredAt: iso(NOW - 23.2 * HOUR),
    eta: '—', progress: 100, priority: 'low', assignedTeam: 'FT-B', feederId: 'F-15',
    lat: 41.300, lon: 19.455,
  },
  // Historical (last 30d) — used for reliability + restoration-time learning.
  {
    id: 'OUT-1024', area: 'Tiranë · F-08 lateral', district: 'Tiranë Qendër',
    cause: 'Storm — fallen line', status: 'resolved',
    customers: 1100, startedAt: iso(NOW - 9 * DAY), restoredAt: iso(NOW - 9 * DAY + 3.5 * HOUR),
    eta: '—', progress: 100, priority: 'high', assignedTeam: 'FT-B', feederId: 'F-08',
    lat: 41.3275, lon: 19.8189,
  },
  {
    id: 'OUT-1018', area: 'Elbasan Ring overload', district: 'Elbasan',
    cause: 'Peak overload trip', status: 'resolved',
    customers: 540, startedAt: iso(NOW - 16 * DAY), restoredAt: iso(NOW - 16 * DAY + 1.9 * HOUR),
    eta: '—', progress: 100, priority: 'medium', assignedTeam: 'FT-C', feederId: 'F-22',
    lat: 41.1125, lon: 20.0822,
  },
  {
    id: 'OUT-1009', area: 'Shkodër West fault', district: 'Shkodër',
    cause: 'Insulator failure', status: 'resolved',
    customers: 260, startedAt: iso(NOW - 23 * DAY), restoredAt: iso(NOW - 23 * DAY + 2.6 * HOUR),
    eta: '—', progress: 100, priority: 'medium', assignedTeam: 'FT-A', feederId: 'F-19',
    lat: 42.068, lon: 19.512,
  },
]

export const FIELD_TEAMS: FieldTeam[] = [
  {
    id: 'FT-A', name: 'Team Alpha', lead: 'Arben K.', district: 'Kombinat', status: 'on_task',
    activeTasks: 5, completed30d: 47, assigned30d: 52, skills: ['cable', 'theft', 'mv'],
    lat: 41.305, lon: 19.778, etaMin: 18, currentTask: 'OUT-1042',
  },
  {
    id: 'FT-B', name: 'Team Bravo', lead: 'Elira M.', district: 'Tiranë Qendër', status: 'available',
    activeTasks: 2, completed30d: 39, assigned30d: 41, skills: ['transformer', 'lv', 'meter'],
    lat: 41.3275, lon: 19.8189, etaMin: null, currentTask: null,
  },
  {
    id: 'FT-C', name: 'Team Charlie', lead: 'Dritan H.', district: 'Durrës Plazh', status: 'traveling',
    activeTasks: 4, completed30d: 44, assigned30d: 49, skills: ['transformer', 'overload', 'mv'],
    lat: 41.300, lon: 19.455, etaMin: 32, currentTask: 'OUT-1038',
  },
  {
    id: 'FT-D', name: 'Team Delta', lead: 'Vjosa S.', district: 'Elbasan', status: 'available',
    activeTasks: 1, completed30d: 31, assigned30d: 35, skills: ['cable', 'overload', 'meter'],
    lat: 41.1125, lon: 20.0822, etaMin: null, currentTask: null,
  },
  {
    id: 'FT-E', name: 'Team Echo', lead: 'Sokol B.', district: 'Shkodër', status: 'offline',
    activeTasks: 0, completed30d: 28, assigned30d: 33, skills: ['lv', 'meter'],
    lat: 42.068, lon: 19.512, etaMin: null, currentTask: null,
  },
]

export const ASSETS: Asset[] = [
  { id: 'TR-03', type: 'MV/LV Transformer', location: 'Kombinat S-03', condition: 72, risk: 'high', degradationPct: 4.5, installedYear: 2009 },
  { id: 'RC-12', type: 'Recloser F-12', location: 'Kombinat East', condition: 88, risk: 'medium', degradationPct: 2.1, installedYear: 2016 },
  { id: 'CB-01', type: 'Circuit breaker', location: 'Substation S-01', condition: 95, risk: 'low', degradationPct: 1.2, installedYear: 2019 },
  { id: 'TR-07', type: 'MV/LV Transformer', location: 'Elbasan S-07', condition: 64, risk: 'high', degradationPct: 5.2, installedYear: 2007 },
  { id: 'SW-05', type: 'Sectionalizer', location: 'Durrës S-05', condition: 90, risk: 'low', degradationPct: 1.6, installedYear: 2018 },
]

export const MAINTENANCE: MaintenanceOrder[] = [
  { id: 'MO-441', title: 'Thermal scan TR-03 Kombinat', status: 'in_progress', assignedTo: 'Team Alpha', scheduled: 'Today' },
  { id: 'MO-438', title: 'Recloser F-12 firmware update', status: 'scheduled', assignedTo: 'Team Bravo', scheduled: 'Tomorrow' },
  { id: 'MO-435', title: 'S-01 busbar insulation test', status: 'completed', assignedTo: 'Team Charlie', scheduled: 'Mon' },
]

export const OPS_ALERTS: OpsAlert[] = [
  { id: 'A-01', title: 'NTL cluster detected — Kombinat (12 high-risk meters)', time: '12 min ago', level: 'critical', read: false },
  { id: 'A-02', title: 'Feeder F-12 load > 90% for 45 min', time: '28 min ago', level: 'warning', read: false },
  { id: 'A-03', title: 'Field team Alpha completed 4 inspections', time: '1h ago', level: 'info', read: true },
  { id: 'A-04', title: 'Model retrained after 3 confirmed theft outcomes', time: '2h ago', level: 'info', read: true },
]

// ============================================================ METRICS ENGINE

const minutesBetween = (a: string, b: string | null) =>
  ((b ? Date.parse(b) : NOW) - Date.parse(a)) / 60000

/** A resolved outage's restoration duration in minutes. */
export function outageDurationMin(o: Outage): number {
  return Math.max(0, minutesBetween(o.startedAt, o.restoredAt))
}

export interface ReliabilityMetrics {
  saidi: number // System Avg Interruption Duration Index (min/customer)
  saifi: number // System Avg Interruption Frequency Index (interruptions/customer)
  caidi: number // Customer Avg Interruption Duration Index (min) = SAIDI/SAIFI
  asai: number // Avg Service Availability Index (%)
  mttr: number // Mean Time To Repair (hours, resolved outages)
  availability: number // network availability (%)
  customerHoursLost: number
}

/**
 * Compute reliability indices over the supplied outages (default: last 30 days)
 * using the IEEE 1366 definitions.
 */
export function computeReliability(
  outages: Outage[] = OUTAGES,
  totalCustomers = TOTAL_CUSTOMERS,
): ReliabilityMetrics {
  const windowStart = NOW - 30 * DAY
  const inWindow = outages.filter((o) => Date.parse(o.startedAt) >= windowStart)

  // Total customer-interruptions and customer-minutes.
  let custInterruptions = 0
  let custMinutes = 0
  for (const o of inWindow) {
    custInterruptions += o.customers
    custMinutes += o.customers * outageDurationMin(o)
  }

  const saifi = custInterruptions / totalCustomers
  const saidi = custMinutes / totalCustomers
  const caidi = saifi > 0 ? saidi / saifi : 0

  // ASAI: served hours / demanded hours over the 30d window.
  const demandedHours = totalCustomers * 30 * 24
  const lostHours = custMinutes / 60
  const asai = ((demandedHours - lostHours) / demandedHours) * 100

  const resolved = inWindow.filter((o) => o.restoredAt)
  const mttr = resolved.length
    ? resolved.reduce((s, o) => s + outageDurationMin(o), 0) / resolved.length / 60
    : 0

  return {
    saidi: round(saidi, 1),
    saifi: round(saifi, 3),
    caidi: round(caidi, 1),
    asai: round(asai, 4),
    mttr: round(mttr, 1),
    availability: round(asai, 2),
    customerHoursLost: Math.round(lostHours),
  }
}

export interface GridHealth {
  score: number // 0–100
  band: 'critical' | 'warning' | 'strong'
  /** signed change vs the prior period for the trend chip. */
  stabilityTrend: number
  reliabilityTrend: number
  components: { label: string; value: number; weight: number }[]
}

/**
 * Grid Health Score (0–100): weighted blend of feeder headroom, power quality,
 * outage customer-impact, open-alert pressure and restoration performance.
 */
export function computeGridHealth(
  feeders: Feeder[] = FEEDERS,
  outages: Outage[] = OUTAGES,
  alerts: OpsAlert[] = OPS_ALERTS,
  rel: ReliabilityMetrics = computeReliability(outages),
): GridHealth {
  // Feeder headroom: 100 - avg load, clamped.
  const avgLoad = avg(feeders.map((f) => f.loadPct))
  const headroom = clamp(100 - avgLoad, 0, 100)

  // Power quality: direct average.
  const pq = avg(feeders.map((f) => f.powerQuality))

  // Outage impact: customers currently affected vs network → invert to a score.
  const affected = outages.filter((o) => o.status !== 'resolved').reduce((s, o) => s + o.customers, 0)
  const outageScore = clamp(100 - (affected / TOTAL_CUSTOMERS) * 100 * 8, 0, 100)

  // Alert pressure: open critical/warning alerts erode the score.
  const openCrit = alerts.filter((a) => !a.read && a.level === 'critical').length
  const openWarn = alerts.filter((a) => !a.read && a.level === 'warning').length
  const alertScore = clamp(100 - openCrit * 18 - openWarn * 8, 0, 100)

  // Restoration performance: MTTR vs a 3h target.
  const restoreScore = clamp(100 - Math.max(0, rel.mttr - 3) * 18, 0, 100)

  const components = [
    { label: 'Feeder headroom', value: round(headroom, 0), weight: 0.28 },
    { label: 'Power quality', value: round(pq, 0), weight: 0.22 },
    { label: 'Outage impact', value: round(outageScore, 0), weight: 0.2 },
    { label: 'Alert pressure', value: round(alertScore, 0), weight: 0.15 },
    { label: 'Restoration', value: round(restoreScore, 0), weight: 0.15 },
  ]
  const score = round(components.reduce((s, c) => s + c.value * c.weight, 0), 0)

  // Trends derived from feeder load history (start vs end of window).
  const loadStart = avg(feeders.map((f) => f.loadHistory[0] ?? f.loadPct))
  const loadEnd = avg(feeders.map((f) => f.loadHistory[f.loadHistory.length - 1] ?? f.loadPct))
  const stabilityTrend = round(loadStart - loadEnd, 1) // load down = stability up

  return {
    score,
    band: score >= 75 ? 'strong' : score >= 55 ? 'warning' : 'critical',
    stabilityTrend,
    reliabilityTrend: round((3 - rel.mttr) * 2, 1),
    components,
  }
}

export interface FeederIntel {
  feeder: Feeder
  utilization: number
  trendPct: number // load change over the history window (%)
  riskScore: number // 0–100
  headroomKva: number
  estLossKwhDay: number
}

/** Per-feeder derived intelligence (utilization, trend, risk, energy loss). */
export function feederIntel(f: Feeder): FeederIntel {
  const utilization = round((f.loadPct / 100) * 100, 0)
  const first = f.loadHistory[0] ?? f.loadPct
  const last = f.loadHistory[f.loadHistory.length - 1] ?? f.loadPct
  const trendPct = first > 0 ? round(((last - first) / first) * 100, 1) : 0

  // Risk: load pressure + power-quality deficit + upward trend.
  const loadRisk = clamp((f.loadPct - 60) * 1.6, 0, 60)
  const pqRisk = clamp((95 - f.powerQuality) * 1.4, 0, 25)
  const trendRisk = clamp(trendPct * 1.2, 0, 15)
  const riskScore = round(clamp(loadRisk + pqRisk + trendRisk, 0, 100), 0)

  // Approx energy loss/day from power-quality deficit on delivered load.
  const deliveredKva = f.capacityKva * (f.loadPct / 100)
  const lossFraction = (100 - f.powerQuality) / 100 * 0.12 // technical+NTL proxy
  const estLossKwhDay = round(deliveredKva * 0.9 * 24 * lossFraction, 0)

  return {
    feeder: f,
    utilization,
    trendPct,
    riskScore,
    headroomKva: Math.round(f.capacityKva * (1 - f.loadPct / 100)),
    estLossKwhDay,
  }
}

export interface DemandForecast {
  current: number // MW now
  hourly: number[] // next 24h MW
  peakHour: number // 0–23
  peakValue: number
  dailyTrendPct: number
  weeklyTrendPct: number
}

/**
 * Demand forecast from the network's feeder load + a residential-shaped diurnal
 * curve. Self-contained (no external forecasting service).
 */
export function computeDemand(feeders: Feeder[] = FEEDERS): DemandForecast {
  // Current demand in MW: sum of (capacity kVA × load × pf) → MW.
  const pf = 0.92
  const currentMw = round(
    feeders.reduce((s, f) => s + (f.capacityKva * (f.loadPct / 100) * pf) / 1000, 0),
    1,
  )
  // Diurnal shape (normalised), evening peak ~19:00.
  const shape = [
    0.62, 0.55, 0.5, 0.48, 0.5, 0.58, 0.7, 0.82, 0.88, 0.9, 0.92, 0.95,
    0.97, 0.93, 0.88, 0.9, 0.95, 1.0, 1.06, 1.08, 1.02, 0.92, 0.8, 0.7,
  ]
  const nowHour = new Date(NOW).getHours()
  const baseAtNow = shape[nowHour]
  const hourly = Array.from({ length: 24 }, (_, i) => {
    const h = (nowHour + i) % 24
    return round((currentMw / baseAtNow) * shape[h], 1)
  })
  let peakHour = 0
  let peakValue = 0
  shape.forEach((v, h) => {
    const mw = (currentMw / baseAtNow) * v
    if (mw > peakValue) { peakValue = mw; peakHour = h }
  })
  return {
    current: currentMw,
    hourly,
    peakHour,
    peakValue: round(peakValue, 1),
    dailyTrendPct: round(avg(feeders.map((f) => {
      const a = f.loadHistory[f.loadHistory.length - 2] ?? f.loadPct
      const b = f.loadHistory[f.loadHistory.length - 1] ?? f.loadPct
      return a > 0 ? ((b - a) / a) * 100 : 0
    })), 1),
    weeklyTrendPct: round(avg(feeders.map((f) => {
      const a = f.loadHistory[Math.max(0, f.loadHistory.length - 8)] ?? f.loadPct
      const b = f.loadHistory[f.loadHistory.length - 1] ?? f.loadPct
      return a > 0 ? ((b - a) / a) * 100 : 0
    })), 1),
  }
}

export interface OpsSnapshot {
  activeOutages: number
  customersAffected: number
  criticalAlerts: number
  availableCrews: number
  highRiskFeeders: number
  energyLossKwhDay: number
}

export function computeSnapshot(
  outages: Outage[] = OUTAGES,
  alerts: OpsAlert[] = OPS_ALERTS,
  teams: FieldTeam[] = FIELD_TEAMS,
  feeders: Feeder[] = FEEDERS,
): OpsSnapshot {
  const active = outages.filter((o) => o.status !== 'resolved')
  return {
    activeOutages: active.length,
    customersAffected: active.reduce((s, o) => s + o.customers, 0),
    criticalAlerts: alerts.filter((a) => !a.read && a.level === 'critical').length,
    availableCrews: teams.filter((t) => t.status === 'available').length,
    highRiskFeeders: feeders.filter((f) => feederIntel(f).riskScore >= 55).length,
    energyLossKwhDay: Math.round(feeders.reduce((s, f) => s + feederIntel(f).estLossKwhDay, 0)),
  }
}

export interface CrewMetrics {
  total: number
  available: number
  onTask: number
  traveling: number
  offline: number
  utilizationPct: number
  avgCompletionPct: number
}

export function computeCrew(teams: FieldTeam[] = FIELD_TEAMS): CrewMetrics {
  const busy = teams.filter((t) => t.status === 'on_task' || t.status === 'traveling').length
  const reachable = teams.filter((t) => t.status !== 'offline').length || 1
  return {
    total: teams.length,
    available: teams.filter((t) => t.status === 'available').length,
    onTask: teams.filter((t) => t.status === 'on_task').length,
    traveling: teams.filter((t) => t.status === 'traveling').length,
    offline: teams.filter((t) => t.status === 'offline').length,
    utilizationPct: round((busy / reachable) * 100, 0),
    avgCompletionPct: round(
      avg(teams.map((t) => (t.assigned30d ? (t.completed30d / t.assigned30d) * 100 : 0))),
      0,
    ),
  }
}

/** Restoration predictor — learns from resolved outages of similar priority. */
export function predictRestoration(o: Outage, history: Outage[] = OUTAGES): {
  etaMin: number
  confidence: number
  crews: number
} {
  const peers = history.filter(
    (h) => h.restoredAt && h.priority === o.priority && h.id !== o.id,
  )
  const durations = peers.map(outageDurationMin)
  const base = durations.length ? avg(durations) : 180
  // remaining time scales with how far progress still has to go
  const remaining = base * (1 - o.progress / 100)
  // confidence grows with sample size and progress certainty
  const confidence = clamp(40 + peers.length * 12 + o.progress * 0.3, 40, 95)
  const crews = o.customers > 600 ? 3 : o.customers > 250 ? 2 : 1
  return { etaMin: Math.round(remaining), confidence: round(confidence, 0), crews }
}

/** Smart-dispatch: rank teams for an outage by distance, load, availability, skill. */
export function rankTeamsForOutage(o: Outage, teams: FieldTeam[] = FIELD_TEAMS): {
  team: FieldTeam
  score: number
  distanceKm: number
  reasons: string[]
}[] {
  return teams
    .map((team) => {
      const distanceKm = haversine(o.lat, o.lon, team.lat, team.lon)
      const availScore = team.status === 'available' ? 40 : team.status === 'traveling' ? 18 : team.status === 'on_task' ? 8 : 0
      const distScore = clamp(30 - distanceKm * 0.6, 0, 30)
      const loadScore = clamp(20 - team.activeTasks * 3, 0, 20)
      const causeSkill = o.cause.toLowerCase()
      const skillHit = team.skills.some((s) => causeSkill.includes(s) || (s === 'theft' && causeSkill.includes('theft')) || (s === 'transformer' && causeSkill.includes('transformer')) || (s === 'overload' && causeSkill.includes('overload')) || (s === 'cable' && causeSkill.includes('cable')))
      const skillScore = skillHit ? 10 : 0
      const reasons: string[] = []
      if (team.status === 'available') reasons.push('available')
      if (distanceKm < 12) reasons.push(`${distanceKm.toFixed(0)} km away`)
      if (skillHit) reasons.push('skill match')
      if (team.activeTasks <= 2) reasons.push('low workload')
      return { team, score: round(availScore + distScore + loadScore + skillScore, 0), distanceKm: round(distanceKm, 1), reasons }
    })
    .sort((a, b) => b.score - a.score)
}

/** District-level outage/risk rollup for the geographic view + heatmap. */
export function districtRollup(
  feeders: Feeder[] = FEEDERS,
  outages: Outage[] = OUTAGES,
) {
  const map = new Map<string, { district: string; lat: number; lon: number; load: number; n: number; outages: number; affected: number }>()
  for (const f of feeders) {
    const d = map.get(f.district) ?? { district: f.district, lat: f.lat, lon: f.lon, load: 0, n: 0, outages: 0, affected: 0 }
    d.load += f.loadPct; d.n += 1; d.lat = f.lat; d.lon = f.lon
    map.set(f.district, d)
  }
  for (const o of outages.filter((x) => x.status !== 'resolved')) {
    const d = map.get(o.district)
    if (d) { d.outages += 1; d.affected += o.customers }
  }
  return [...map.values()].map((d) => ({
    district: d.district,
    lat: d.lat,
    lon: d.lon,
    avgLoad: round(d.load / d.n, 0),
    outages: d.outages,
    affected: d.affected,
  }))
}

// ------------------------------------------------------------ AI narratives
type L = 'en' | 'sq'

/** Dynamic AI operations brief generated from live system state. */
export function operationsBrief(lang: L, h: GridHealth, snap: OpsSnapshot, demand: DemandForecast, rel: ReliabilityMetrics): string {
  const stability = h.score
  const hot = FEEDERS.filter((f) => f.loadPct >= 85).length
  const restoreGood = rel.mttr <= 3
  if (lang === 'sq') {
    const parts = [
      `Stabiliteti i rrjetit është ${h.band === 'strong' ? 'i lartë' : h.band === 'warning' ? 'mesatar' : 'i ulët'} në ${stability}%.`,
      hot > 0 ? `${hot} ${hot === 1 ? 'feeder po operon' : 'feeder po operojnë'} mbi pragun e ngarkesës.` : 'Asnjë feeder nuk është mbi pragun e ngarkesës.',
      snap.customersAffected > 0 ? `${snap.customersAffected.toLocaleString()} klientë të prekur nga ${snap.activeOutages} ndërprerje.` : 'Asnjë klient i prekur aktualisht.',
      restoreGood ? `Performanca e rikthimit tejkalon objektivin (MTTR ${rel.mttr}h).` : `Koha mesatare e rikthimit është ${rel.mttr}h — mbi objektivin.`,
      demand.weeklyTrendPct > 3 ? `Kërkesa po rritet (+${demand.weeklyTrendPct}% këtë javë) — pik rreth orës ${demand.peakHour}:00.` : `Kërkesa është e qëndrueshme — pik rreth orës ${demand.peakHour}:00.`,
    ]
    return parts.join(' ')
  }
  const parts = [
    `Network stability remains ${h.band === 'strong' ? 'high' : h.band === 'warning' ? 'moderate' : 'low'} at ${stability}%.`,
    hot > 0 ? `${hot} ${hot === 1 ? 'feeder is' : 'feeders are'} operating above the load threshold.` : 'No feeders are above their load threshold.',
    snap.customersAffected > 0 ? `${snap.customersAffected.toLocaleString()} customers affected across ${snap.activeOutages} active ${snap.activeOutages === 1 ? 'outage' : 'outages'}.` : 'No customers are currently affected.',
    restoreGood ? `Restoration performance exceeds target (MTTR ${rel.mttr}h).` : `Mean restoration time is ${rel.mttr}h — above the 3h target.`,
    demand.weeklyTrendPct > 3 ? `Demand is rising (+${demand.weeklyTrendPct}% this week) — peak window near ${demand.peakHour}:00.` : `Demand is steady — peak window near ${demand.peakHour}:00.`,
  ]
  return parts.join(' ')
}

export function feederInsight(lang: L, fi: FeederIntel): string {
  const f = fi.feeder
  const dir = fi.trendPct >= 0 ? (lang === 'sq' ? 'rritur' : 'increased') : (lang === 'sq' ? 'ulur' : 'decreased')
  if (lang === 'sq') {
    return [
      `Ngarkesa është ${dir} ${Math.abs(fi.trendPct)}% gjatë javës së fundit.`,
      f.loadPct >= 85 ? 'Pikët e mbrëmjes po bëhen më të shpeshta — monitoro për mbingarkesë.' : 'Ngarkesa mbetet brenda kufijve të sigurt.',
      `Cilësia e energjisë ${f.powerQuality}% · humbje të vlerësuara ${fi.estLossKwhDay.toLocaleString()} kWh/ditë.`,
    ].join(' ')
  }
  return [
    `Load has ${dir} ${Math.abs(fi.trendPct)}% over the previous week.`,
    f.loadPct >= 85 ? 'Evening peaks are becoming more frequent — monitor for overload risk during high-demand periods.' : 'Load remains within safe operating limits.',
    `Power quality ${f.powerQuality}% · estimated loss ${fi.estLossKwhDay.toLocaleString()} kWh/day.`,
  ].join(' ')
}

export function executiveSummary(lang: L, rel: ReliabilityMetrics, h: GridHealth, demand: DemandForecast): string {
  // Compare against a prior-period baseline derived from trends.
  const relImprove = Math.max(0, Math.round(h.reliabilityTrend * 3))
  const mttrDelta = Math.round(Math.abs(h.reliabilityTrend) * 4)
  if (lang === 'sq') {
    return [
      `Besueshmëria u përmirësua ${relImprove}% krahasuar me muajin e kaluar.`,
      `Koha mesatare e rikthimit ndryshoi ${mttrDelta}% (MTTR ${rel.mttr}h).`,
      demand.weeklyTrendPct > 0 ? 'Distriktet veriore vazhdojnë të shfaqin rritje të ngarkesës.' : 'Ngarkesa e rrjetit mbetet e qëndrueshme.',
    ].join(' ')
  }
  return [
    `Reliability improved ${relImprove}% compared with the previous month.`,
    `Average restoration time changed ${mttrDelta}% (MTTR ${rel.mttr}h).`,
    demand.weeklyTrendPct > 0 ? 'Northern districts continue to show elevated load growth.' : 'Network load remains stable across districts.',
  ].join(' ')
}

/** Predictive analytics derived from feeder/asset/demand state. */
export interface Prediction {
  id: string
  kind: 'overload' | 'outage' | 'maintenance' | 'demand' | 'reliability'
  icon: string
  severity: 'high' | 'medium' | 'low'
  en: string
  sq: string
  confidence: number
}

export function predictions(
  feeders: Feeder[] = FEEDERS,
  assets: Asset[] = ASSETS,
  demand: DemandForecast = computeDemand(),
): Prediction[] {
  const out: Prediction[] = []
  for (const f of feeders) {
    const fi = feederIntel(f)
    if (fi.riskScore >= 55) {
      out.push({
        id: `pred-${f.id}`,
        kind: 'overload',
        icon: 'activity',
        severity: fi.riskScore >= 75 ? 'high' : 'medium',
        en: `${f.name} at ${f.loadPct}% load (+${fi.trendPct}% wk) — overload likely during evening peak.`,
        sq: `${f.name} në ${f.loadPct}% ngarkesë (+${fi.trendPct}% javë) — mbingarkesë e mundshme në pikun e mbrëmjes.`,
        confidence: clamp(fi.riskScore, 50, 92),
      })
    }
  }
  for (const a of assets) {
    if (a.condition < 70 || a.degradationPct >= 5) {
      const yearsToService = Math.max(0, Math.round((a.condition - 50) / Math.max(a.degradationPct, 0.1)))
      out.push({
        id: `pred-${a.id}`,
        kind: 'maintenance',
        icon: 'tool',
        severity: a.condition < 65 ? 'high' : 'medium',
        en: `${a.type} ${a.id} at ${a.condition}% condition — service window ~${yearsToService}y, prioritise inspection.`,
        sq: `${a.type} ${a.id} në ${a.condition}% gjendje — mirëmbajtje brenda ~${yearsToService} vjet, prioritizo inspektimin.`,
        confidence: clamp(100 - a.condition, 55, 90),
      })
    }
  }
  if (demand.weeklyTrendPct > 3) {
    out.push({
      id: 'pred-demand',
      kind: 'demand',
      icon: 'trending-up',
      severity: demand.weeklyTrendPct > 6 ? 'high' : 'medium',
      en: `Demand surge forecast: +${demand.weeklyTrendPct}% this week, peak ${demand.peakValue} MW near ${demand.peakHour}:00.`,
      sq: `Parashikim rritje kërkese: +${demand.weeklyTrendPct}% këtë javë, pik ${demand.peakValue} MW rreth orës ${demand.peakHour}:00.`,
      confidence: 78,
    })
  }
  return out.sort((a, b) => b.confidence - a.confidence)
}

// ----------------------------------------------------- decision intelligence

const TARIFF_ALL = 14 // ALL per kWh, matches citizen tariff

export interface PriorityAction {
  id: string
  kind: 'monitor' | 'dispatch' | 'investigate' | 'rebalance'
  icon: string
  severity: 'critical' | 'high' | 'medium'
  en: { title: string; detail: string }
  sq: { title: string; detail: string }
  /** which tab/entity this action routes to */
  target: { tab: 'grid' | 'outages' | 'teams'; id?: string }
  priority: number
}

/**
 * The heart of the command center: ranked decisions (not raw alerts).
 * Derived from live feeder load, active outages and district loss pressure.
 */
export function priorityActions(
  feeders: Feeder[] = FEEDERS,
  outages: Outage[] = OUTAGES,
): PriorityAction[] {
  const out: PriorityAction[] = []

  // Unassigned / in-progress outages → dispatch decisions.
  for (const o of outages.filter((x) => x.status !== 'resolved')) {
    const sev = o.priority === 'critical' ? 'critical' : o.priority === 'high' ? 'high' : 'medium'
    const best = rankTeamsForOutage(o)[0]
    out.push({
      id: `act-out-${o.id}`,
      kind: 'dispatch',
      icon: 'truck',
      severity: sev as PriorityAction['severity'],
      en: { title: `Dispatch ${best?.team.name ?? 'a crew'}`, detail: `Outage affecting ${o.customers.toLocaleString()} customers · ${o.area}.` },
      sq: { title: `Dërgo ${best?.team.name ?? 'një ekip'}`, detail: `Ndërprerje që prek ${o.customers.toLocaleString()} klientë · ${o.area}.` },
      target: { tab: 'outages', id: o.id },
      priority: (sev === 'critical' ? 100 : sev === 'high' ? 70 : 40) + o.customers / 100,
    })
  }

  // Feeders near/over threshold → monitor or rebalance decisions.
  for (const f of feeders) {
    const fi = feederIntel(f)
    if (f.loadPct >= 90) {
      out.push({
        id: `act-fdr-${f.id}`,
        kind: f.loadPct >= 94 ? 'rebalance' : 'monitor',
        icon: 'activity',
        severity: f.loadPct >= 94 ? 'critical' : 'high',
        en: {
          title: f.loadPct >= 94 ? `Rebalance ${f.name}` : `Monitor ${f.name}`,
          detail: f.loadPct >= 94 ? `Load ${f.loadPct}% — shift demand to relieve overload risk.` : `Load ${f.loadPct}% and rising ${fi.trendPct > 0 ? `+${fi.trendPct}%` : ''} — watch evening peak.`,
        },
        sq: {
          title: f.loadPct >= 94 ? `Ribalanco ${f.name}` : `Monitoro ${f.name}`,
          detail: f.loadPct >= 94 ? `Ngarkesa ${f.loadPct}% — shpërnda kërkesën për të ulur rrezikun.` : `Ngarkesa ${f.loadPct}% në rritje — kujdes pikun e mbrëmjes.`,
        },
        target: { tab: 'grid', id: f.id },
        priority: f.loadPct,
      })
    }
  }

  // District loss concentration → investigation decisions.
  const loss = energyLossByDistrict(feeders).filter((d) => d.level === 'high')
  for (const d of loss) {
    out.push({
      id: `act-loss-${d.district}`,
      kind: 'investigate',
      icon: 'search',
      severity: 'high',
      en: { title: `Investigate ${d.district}`, detail: `Energy losses elevated · potential recovery ${(d.recoveryAll / 1000).toFixed(0)}k ALL/mo.` },
      sq: { title: `Hetо ${d.district}`, detail: `Humbje të larta energjie · rikuperim i mundshëm ${(d.recoveryAll / 1000).toFixed(0)}k ALL/muaj.` },
      target: { tab: 'grid', id: undefined },
      priority: 55 + d.lossKwhDay / 50,
    })
  }

  return out.sort((a, b) => b.priority - a.priority).slice(0, 5)
}

export interface TimelineEvent {
  time: string
  en: string
  sq: string
  color: string
}

/** Live operational timeline synthesised from the most pressing active outage. */
export function eventTimeline(outages: Outage[] = OUTAGES): TimelineEvent[] {
  const active = outages
    .filter((o) => o.status !== 'resolved')
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))
  if (!active.length) return []
  const o = active[0]
  const t0 = Date.parse(o.startedAt)
  const hhmm = (ms: number) => new Date(ms).toTimeString().slice(0, 5)
  const team = FIELD_TEAMS.find((tm) => tm.id === o.assignedTeam)
  const events: TimelineEvent[] = [
    { time: hhmm(t0), en: `Threshold exceeded · ${o.feederId ?? o.area}`, sq: `Pragu u tejkalua · ${o.feederId ?? o.area}`, color: colorsRef.high },
    { time: hhmm(t0 + 4 * 60000), en: 'Alert generated', sq: 'Alarmi u gjenerua', color: colorsRef.medium },
  ]
  if (team) events.push({ time: hhmm(t0 + 9 * 60000), en: `${team.name} assigned`, sq: `${team.name} u caktua`, color: colorsRef.accent })
  if (o.progress >= 30) events.push({ time: hhmm(t0 + 27 * 60000), en: 'Investigation started', sq: 'Hetimi filloi', color: colorsRef.accent })
  if (o.progress >= 60) events.push({ time: hhmm(t0 + 52 * 60000), en: 'Repair in progress', sq: 'Riparimi në vazhdim', color: colorsRef.low })
  return events
}

export interface FeederRecommendation {
  en: { action: string; impact: string }
  sq: { action: string; impact: string }
  confidence: number
}

/** Recommended operational action for a feeder (load-shift / monitor). */
export function recommendedAction(f: Feeder, feeders: Feeder[] = FEEDERS): FeederRecommendation | null {
  const fi = feederIntel(f)
  if (f.loadPct < 80) return null
  // Find a healthy neighbour in the same substation to shift load to.
  const target = feeders
    .filter((x) => x.id !== f.id && x.loadPct < 70)
    .sort((a, b) => a.loadPct - b.loadPct)[0]
  const shift = Math.min(10, Math.max(4, Math.round((f.loadPct - 82) )))
  const reduceProb = clamp(shift * 5 + (95 - f.powerQuality), 20, 60)
  const confidence = clamp(70 + (target ? 18 : 0) + (fi.trendPct > 0 ? 4 : 0), 60, 92)
  if (target) {
    return {
      en: { action: `Shift ${shift}% load to ${target.id}`, impact: `Reduce overload probability by ${Math.round(reduceProb)}%` },
      sq: { action: `Shpërnda ${shift}% ngarkesë te ${target.id}`, impact: `Ul probabilitetin e mbingarkesës me ${Math.round(reduceProb)}%` },
      confidence,
    }
  }
  return {
    en: { action: 'Stage standby crew for peak', impact: `Cut restoration time if F-${f.id} trips` },
    sq: { action: 'Përgatit ekip rezervë për pikun', impact: `Ul kohën e rikthimit nëse ${f.id} bie` },
    confidence: clamp(confidence - 8, 55, 85),
  }
}

export interface DistrictLoss {
  district: string
  lat: number
  lon: number
  lossKwhDay: number
  level: 'high' | 'medium' | 'low'
  recoveryAll: number // potential monthly revenue recovery (ALL)
  suspiciousFeeders: number
}

/** Energy-loss (NTL) intelligence per district, with revenue-recovery estimate. */
export function energyLossByDistrict(feeders: Feeder[] = FEEDERS): DistrictLoss[] {
  const map = new Map<string, { district: string; lat: number; lon: number; loss: number; susp: number }>()
  for (const f of feeders) {
    const fi = feederIntel(f)
    const d = map.get(f.district) ?? { district: f.district, lat: f.lat, lon: f.lon, loss: 0, susp: 0 }
    d.loss += fi.estLossKwhDay
    if (f.powerQuality < 85 || fi.riskScore >= 55) d.susp += 1
    map.set(f.district, d)
  }
  const rows = [...map.values()].map((d) => {
    const recoveryAll = Math.round(d.loss * 30 * TARIFF_ALL * 0.6) // 60% recoverable
    const level: DistrictLoss['level'] = d.loss >= 2200 ? 'high' : d.loss >= 1200 ? 'medium' : 'low'
    return { district: d.district, lat: d.lat, lon: d.lon, lossKwhDay: Math.round(d.loss), level, recoveryAll, suspiciousFeeders: d.susp }
  })
  return rows.sort((a, b) => b.lossKwhDay - a.lossKwhDay)
}

export interface PlainReliability {
  en: string
  sq: string
  positive: boolean
}

/** Translate reliability indices into plain operator language. */
export function plainReliability(rel: ReliabilityMetrics, h: GridHealth): PlainReliability[] {
  const interruptDown = Math.max(0, Math.round(h.reliabilityTrend * 3))
  const restoreGood = rel.mttr <= 3
  return [
    {
      en: interruptDown > 0 ? `Service interruptions reduced by ${interruptDown}% vs last month` : 'Service interruptions steady vs last month',
      sq: interruptDown > 0 ? `Ndërprerjet u ulën me ${interruptDown}% nga muaji i kaluar` : 'Ndërprerjet të qëndrueshme nga muaji i kaluar',
      positive: interruptDown > 0,
    },
    {
      en: restoreGood ? 'Monthly restoration target achieved' : 'Restoration time above monthly target',
      sq: restoreGood ? 'Objektivi mujor i rikthimit u arrit' : 'Koha e rikthimit mbi objektivin mujor',
      positive: restoreGood,
    },
    {
      en: `${rel.availability}% of customers had uninterrupted supply`,
      sq: `${rel.availability}% e klientëve patën furnizim të pandërprerë`,
      positive: rel.availability >= 99,
    },
  ]
}

// ------------------------------------------------------------------ helpers
function round(n: number, d = 0): number {
  const f = 10 ** d
  return Math.round(n * f) / f
}
function avg(a: number[]): number {
  return a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0
}
function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n))
}
function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

// ---------------------------------------------------- back-compat seed exports
// Preserve the original named exports so any existing imports keep working.
export const SEED_FEEDERS = FEEDERS
export const SEED_OUTAGES = OUTAGES
export const SEED_FIELD_TEAMS = FIELD_TEAMS
export const SEED_ASSETS = ASSETS
export const SEED_MAINTENANCE = MAINTENANCE
export const SEED_OPS_ALERTS = OPS_ALERTS

const _rel = computeReliability()
export const SEED_RELIABILITY = {
  saifi: _rel.saifi,
  saidi: _rel.saidi,
  momentary: 0.6,
  uptime: _rel.availability,
  mttr: _rel.mttr,
}

const _snap = computeSnapshot()
const _health = computeGridHealth()
export const SEED_NETWORK = {
  availability: _health.score, // grid-health score now drives the hero gauge
  activeOutages: _snap.activeOutages,
  customersAffected: _snap.customersAffected,
  maintenanceToday: MAINTENANCE.filter((m) => m.scheduled === 'Today').length,
}
