// Bundled seed cases — fully demoable offline. Replaced by live API when reachable.

import type { CaseStatus } from './caseStatus'

export type { CaseStatus }

export interface Factor {
  feature: string
  label: string
  contribution: number
}

export interface Case {
  id: string
  name: string
  segment: 'residential' | 'commercial' | 'industrial' | string
  district: string
  feeder_id: string
  contract_kw: number
  lat: number
  lon: number
  risk_score: number
  fraud_probability: number
  primary_factor: string
  factors: Factor[]
  /** Daily consumption readings in kWh (not kW). */
  timeseries: number[]
  status: CaseStatus
}

export interface ClusterInfo {
  cluster: number
  size: number
  avg_risk: number
  avg_mean_kwh: number
  theft_rate: number
  label: string
}

export interface RegionInfo {
  district: string
  customers: number
  avg_risk: number
  high_risk: number
}

export interface StatsInfo {
  total_customers: number
  open_alerts: number
  high_risk_count: number
  avg_risk: number
  estimated_annual_loss_all: number
  currency: string
}

/** Deterministic daily kWh series — no random values. */
export function dailyKwhSeries(baseKwh: number, dropFromDay: number, days = 60): number[] {
  return Array.from({ length: days }, (_, i) => {
    const drop = i >= dropFromDay ? 0.4 : 1
    const seasonal = 0.92 + 0.08 * Math.sin((i / days) * Math.PI * 2)
    return Math.round(baseKwh * drop * seasonal * 10) / 10
  })
}

function seedStatus(risk: number, index: number): CaseStatus {
  if (index === 0) return 'investigating'
  if (index === 2) return 'resolved'
  if (risk >= 75) return 'new'
  return 'new'
}

export const SEED_CASES: Case[] = [
  {
    id: 'ALB-100246',
    name: 'Petrit Krasniqi',
    segment: 'industrial',
    district: 'Kombinat',
    feeder_id: 'FDR-KOM-07',
    contract_kw: 210.5,
    lat: 41.305,
    lon: 19.778,
    risk_score: 98,
    fraud_probability: 0.97,
    primary_factor: 'Recent vs. historical drop',
    status: 'investigating',
    factors: [
      { feature: 'recent_drop_ratio', label: 'Recent vs. historical drop', contribution: 0.4 },
      { feature: 'cv', label: 'Relative variability', contribution: 0.31 },
      { feature: 'trend_slope', label: 'Downward trend', contribution: 0.29 },
    ],
    timeseries: dailyKwhSeries(180, 34),
  },
  {
    id: 'ALB-100512',
    name: 'Drita Hoxha',
    segment: 'commercial',
    district: 'Tiranë Qendër',
    feeder_id: 'FDR-TIR-12',
    contract_kw: 64.0,
    lat: 41.3275,
    lon: 19.8189,
    risk_score: 84,
    fraud_probability: 0.88,
    primary_factor: 'Near-zero reading days',
    status: 'new',
    factors: [
      { feature: 'zero_day_frac', label: 'Near-zero reading days', contribution: 0.46 },
      { feature: 'low_day_frac', label: 'Abnormally low days', contribution: 0.33 },
      { feature: 'cv', label: 'Relative variability', contribution: 0.21 },
    ],
    timeseries: dailyKwhSeries(50, 28),
  },
  {
    id: 'ALB-100733',
    name: 'Sokol Berisha',
    segment: 'residential',
    district: 'Kamëz',
    feeder_id: 'FDR-KAM-03',
    contract_kw: 18.5,
    lat: 41.381,
    lon: 19.76,
    risk_score: 71,
    fraud_probability: 0.74,
    primary_factor: 'Sudden drop event',
    status: 'resolved',
    factors: [
      { feature: 'max_drop_step', label: 'Sudden drop event', contribution: 0.42 },
      { feature: 'recent_drop_ratio', label: 'Recent vs. historical drop', contribution: 0.35 },
      { feature: 'autocorr_break', label: 'Lost weekly rhythm', contribution: 0.23 },
    ],
    timeseries: dailyKwhSeries(12, 40),
  },
  {
    id: 'ALB-100890',
    name: 'Vjosa Marku',
    segment: 'residential',
    district: 'Durrës Plazh',
    feeder_id: 'FDR-DUR-05',
    contract_kw: 22.0,
    lat: 41.3,
    lon: 19.455,
    risk_score: 58,
    fraud_probability: 0.61,
    primary_factor: 'Irregular spikes',
    status: 'new',
    factors: [
      { feature: 'spikiness', label: 'Irregular spikes', contribution: 0.39 },
      { feature: 'cv', label: 'Relative variability', contribution: 0.34 },
      { feature: 'low_day_frac', label: 'Abnormally low days', contribution: 0.27 },
    ],
    timeseries: dailyKwhSeries(14, 30),
  },
]

const DISTRICTS: [string, number, number][] = [
  ['Tiranë Qendër', 41.3275, 19.8189],
  ['Kombinat', 41.305, 19.778],
  ['Kamëz', 41.381, 19.76],
  ['Vorë', 41.392, 19.655],
  ['Durrës Plazh', 41.3, 19.455],
  ['Shkodër', 42.068, 19.5126],
  ['Elbasan', 41.1125, 20.0822],
  ['Vlorë', 40.466, 19.491],
  ['Fier', 40.7239, 19.5567],
  ['Korçë', 40.6186, 20.7808],
]
const SEGMENTS: Case['segment'][] = ['residential', 'commercial', 'industrial']
const FACTORS = [
  'Recent vs. historical drop',
  'Near-zero reading days',
  'Sudden drop event',
  'Irregular spikes',
  'Lost weekly rhythm',
]

const FILLER_NAMES = [
  'Arben Hoxha', 'Mirela Dervishi', 'Gentian Leka', 'Saranda Bregu',
  'Endrit Kola', 'Albana Shehu', 'Florian Mema', 'Teuta Gjoka',
  'Ilir Prifti', 'Blerina Cami', 'Klodian Rama', 'Aurora Beqiri',
  'Dritan Hysa', 'Edona Lleshi', 'Bujar Toska', 'Majlinda Doci',
  'Erion Bardhi', 'Vesa Kelmendi',
]

const FILLER_RISKS = [
  12, 16, 21, 26, 31, 34,
  37, 41, 45, 49, 53,
  57, 61, 65, 69, 74,
  77, 81,
]

const filler: Case[] = Array.from({ length: 18 }, (_, i) => {
  const [d, lat, lon] = DISTRICTS[i % DISTRICTS.length]
  const risk = FILLER_RISKS[i] ?? 25 + (i % 40)
  const offset = ((i % 5) - 2) * 0.004
  return {
    id: `ALB-20${(100 + i).toString()}`,
    name: FILLER_NAMES[i],
    segment: SEGMENTS[i % 3],
    district: d,
    feeder_id: `FDR-${d.slice(0, 3).toUpperCase().replace('Ë', 'E')}-${(i % 20) + 1}`,
    contract_kw: Math.round((10 + (i * 11) % 200) * 10) / 10,
    lat: lat + offset,
    lon: lon + offset * 0.8,
    risk_score: risk,
    fraud_probability: Math.min(0.99, risk / 100),
    primary_factor: FACTORS[i % FACTORS.length],
    status: seedStatus(risk, i + 4),
    factors: [],
    timeseries: dailyKwhSeries(8 + (i % 40), 25 + (i % 20)),
  }
})

SEED_CASES.push(...filler)
SEED_CASES.sort((a, b) => b.risk_score - a.risk_score)

function computeSeedStats(cases: Case[]): StatsInfo {
  const avg = cases.reduce((s, c) => s + c.risk_score, 0) / Math.max(cases.length, 1)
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

export const SEED_ROUTE = {
  total_km: 23.4,
  stops: SEED_CASES.slice(0, 6).map((c, i) => ({
    id: c.id,
    name: c.name,
    lat: c.lat,
    lon: c.lon,
    risk_score: c.risk_score,
    order: i + 1,
  })),
}

export const SEED_STATS: StatsInfo = computeSeedStats(SEED_CASES)

export const SEED_CLUSTERS: ClusterInfo[] = [
  { cluster: 3, size: 88, avg_risk: 64, avg_mean_kwh: 142, theft_rate: 0.46, label: 'High-risk loss cluster' },
  { cluster: 1, size: 41, avg_risk: 38, avg_mean_kwh: 180, theft_rate: 0.12, label: 'Industrial / heavy users' },
  { cluster: 0, size: 152, avg_risk: 22, avg_mean_kwh: 44, theft_rate: 0.05, label: 'Commercial users' },
  { cluster: 4, size: 121, avg_risk: 18, avg_mean_kwh: 12, theft_rate: 0.03, label: 'Irregular residential' },
  { cluster: 2, size: 198, avg_risk: 9, avg_mean_kwh: 8, theft_rate: 0.01, label: 'Stable residential' },
]

export const SEED_REGIONS: RegionInfo[] = DISTRICTS.map(([d], i) => ({
  district: d,
  customers: 40 + ((i * 13) % 60),
  avg_risk: Math.round(12 + ((i * 7) % 18) + (i % 5)),
  high_risk: 3 + ((i * 5) % 12),
})).sort((a, b) => b.avg_risk - a.avg_risk)

/** Fallback consumption curve when API detail is unavailable. */
export function fallbackTimeseries(riskScore: number, contractKw = 30): number[] {
  const base = Math.max(10, contractKw * 0.35 + (100 - riskScore) * 0.15)
  const dropDay = riskScore >= 70 ? 22 + (riskScore % 12) : 40 + (riskScore % 15)
  return dailyKwhSeries(base, dropDay, 60)
}

/** Contract power in kW from daily kWh peak (approximate). */
export function estimateLiveKw(timeseries: number[], contractKw: number): number {
  if (!timeseries.length) return Math.min(contractKw, contractKw * 0.05)
  const peakDaily = Math.max(...timeseries)
  const estimated = peakDaily / 24
  return Math.round(Math.min(contractKw, Math.max(0.1, estimated)) * 100) / 100
}
