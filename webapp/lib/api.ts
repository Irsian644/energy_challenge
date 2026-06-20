/** Typed client for the VoltGuard FastAPI backend. */

const BASE = process.env.NEXT_PUBLIC_API_BASE ?? ''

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
  }
  data: { n_customers: number; n_days: number; theft_rate: number }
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

export interface InspectionQueueItem {
  customer_id: string
  customer_name: string
  district: string
  risk_score: number
  risk_band: RiskBand
  primary_factor: string | null
  status: string
}

export interface ConsumptionAnalysis {
  customer_id: string
  explanations: string[]
  risk_score: number
  risk_band: RiskBand
}

export interface NetworkHotspot {
  transformer: { id: string; label: string; customers: number; suspicious_count: number }
  nodes: {
    id: string
    name: string
    label: string
    risk: number
    risk_score: number
    suspicious: boolean
    x: number
    y: number
  }[]
  insight: string
}

export const BAND_COLORS: Record<RiskBand, string> = {
  critical: '#E07A6B',
  high: '#E89B5B',
  medium: '#E0B057',
  low: '#4FAE7E',
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { cache: 'no-store' })
  if (!res.ok) throw new ApiError(`${res.status} ${res.statusText}`, res.status)
  return res.json()
}

export const api = {
  health: () => get<{ status: string }>('/api/health'),
  stats: () => get<Stats>('/api/stats'),
  customers: (qs = '') => get<{ total: number; items: CustomerRow[] }>(`/api/customers${qs}`),
  customer: (id: string) => get<CustomerDetail>(`/api/customers/${id}`),
  customerAnalysis: (id: string) => get<ConsumptionAnalysis>(`/api/customers/${id}/analysis`),
  inspectionQueue: (minRisk = 55) => get<InspectionQueueItem[]>(`/api/inspections/queue?min_risk=${minRisk}`),
  networkHotspot: () => get<NetworkHotspot>('/api/network/hotspot'),
  geo: (minRisk = 35) => get<{ type: string; features: GeoFeature[] }>(`/api/geo?min_risk=${minRisk}`),
  regions: () => get<Region[]>('/api/regions'),
  neighborhoods: () => get<Neighborhood[]>('/api/neighborhoods'),
}

export function geoToPoints(features: GeoFeature[]) {
  return features.map((f) => ({
    id: f.properties.id,
    name: f.properties.name,
    district: f.properties.district,
    segment: f.properties.segment,
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
    risk: f.properties.risk_score,
    band: f.properties.risk_band,
  }))
}
