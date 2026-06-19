// Typed client for the VoltGuard AI backend.

const BASE = import.meta.env.VITE_API_BASE ?? ''

export type RiskBand = 'critical' | 'high' | 'medium' | 'low'

export interface Stats {
  total_customers: number
  open_alerts: number
  risk_bands: Record<string, number>
  avg_risk: number
  high_risk_count: number
  estimated_annual_loss_all: number
  currency: string
  inspections_total: number
  inspections_confirmed: number
  model_metrics: {
    precision: number
    recall: number
    f1: number
    roc_auc: number
    n_customers: number
    n_flagged_truth: number
    model_stack: string[]
    fusion_weights: { supervised: number; anomaly: number }
  }
  data: {
    n_customers: number
    n_days: number
    theft_rate: number
    n_theft: number
    generated_for: string
  }
}

export interface CustomerRow {
  id: string
  name: string
  segment: string
  district: string
  lat: number
  lon: number
  risk_score: number
  risk_band: RiskBand
  fraud_probability: number
  anomaly_score: number
  cluster: number
  primary_factor: string | null
}

export interface Factor {
  feature: string
  label: string
  contribution: number
  deviation: number
}

export interface CustomerDetail extends CustomerRow {
  feeder_id: string
  transformer_id: string
  contract_kw: number
  meter_installed: string
  factors: Factor[]
  features: Record<string, number>
  timeseries: { date: string; kwh: number }[]
  peer_benchmark: { date: string; kwh: number }[]
  inspections: Inspection[]
}

export interface GeoFeature {
  type: 'Feature'
  geometry: { type: 'Point'; coordinates: [number, number] }
  properties: {
    id: string
    name: string
    district: string
    segment: string
    risk_score: number
    risk_band: RiskBand
  }
}

export interface Region {
  district: string
  lat: number
  lon: number
  customers: number
  avg_risk: number
  high_risk: number
}

export interface Cluster {
  cluster: number
  size: number
  avg_risk: number
  avg_mean_kwh: number
  theft_rate: number
  label: string
}

export interface Alert {
  id: string
  customer_id: string
  customer_name: string
  district: string
  segment: string
  lat: number
  lon: number
  risk_score: number
  risk_band: RiskBand
  primary_factor: string
  status: string
  created_at: string
}

export interface Inspection {
  id: string
  customer_id: string
  customer_name: string
  district: string | null
  assigned_to: string
  status: string
  scheduled_for: string | null
  notes: string
  outcome: string | null
  photos: string[]
  created_at: string
  updated_at: string
}

export interface Report {
  id: string
  reporter: string
  type: string
  description: string
  customer_id: string | null
  district: string | null
  lat: number | null
  lon: number | null
  media: string[]
  status: string
  assigned_to: string | null
  created_at: string
  updated_at: string
}

export interface Neighborhood {
  district: string
  lat: number
  lon: number
  customers: number
  score: number
  level: 'low' | 'medium' | 'high'
  factors: {
    avg_ai_risk: number
    high_risk_ratio: number
    citizen_reports: number
    confirmed_cases: number
  }
}

export interface RouteResult {
  stops: {
    id: string
    name: string
    lat: number
    lon: number
    risk_score: number
    order: number
  }[]
  total_km: number
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res.json()
}

async function send<T>(path: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res.json()
}

export const api = {
  stats: () => get<Stats>('/api/stats'),
  customers: (qs = '') =>
    get<{ total: number; items: CustomerRow[] }>(`/api/customers${qs}`),
  customer: (id: string) => get<CustomerDetail>(`/api/customers/${id}`),
  geo: (minRisk = 0) => get<{ features: GeoFeature[] }>(`/api/geo?min_risk=${minRisk}`),
  regions: () => get<Region[]>('/api/regions'),
  clusters: () => get<Cluster[]>('/api/clusters'),
  alerts: (qs = '') => get<Alert[]>(`/api/alerts${qs}`),
  inspections: (qs = '') => get<Inspection[]>(`/api/inspections${qs}`),
  createInspection: (body: unknown) =>
    send<Inspection>('/api/inspections', 'POST', body),
  updateInspection: (id: string, body: unknown) =>
    send<Inspection>(`/api/inspections/${id}`, 'PATCH', body),
  feedback: (customer_id: string, confirmed_theft: boolean) =>
    send<{ status: string; metrics: Stats['model_metrics'] }>('/api/feedback', 'POST', {
      customer_id,
      confirmed_theft,
    }),
  route: (qs = '') => get<RouteResult>(`/api/route${qs}`),
  reports: (qs = '') => get<Report[]>(`/api/reports${qs}`),
  updateReport: (id: string, body: unknown) =>
    send<Report>(`/api/reports/${id}`, 'PATCH', body),
  neighborhoods: () => get<Neighborhood[]>('/api/neighborhoods'),
}

export const LEVEL_COLORS: Record<string, string> = {
  high: '#ff3b6b',
  medium: '#ffd23d',
  low: '#39d98a',
}

export const BAND_COLORS: Record<RiskBand, string> = {
  critical: '#ff3b6b',
  high: '#ff8a3d',
  medium: '#ffd23d',
  low: '#39d98a',
}
