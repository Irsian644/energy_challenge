// Bundled seed cases so the app is fully demoable offline / without a backend.
// When the backend is reachable these are replaced by live data.

export interface Factor {
  feature: string
  label: string
  contribution: number
}

export interface Case {
  id: string
  name: string
  segment: string
  district: string
  feeder_id: string
  contract_kw: number
  lat: number
  lon: number
  risk_score: number
  fraud_probability: number
  primary_factor: string
  factors: Factor[]
  timeseries: number[]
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
  metrics: { precision: number; recall: number; f1: number; roc_auc: number }
}

function spark(base: number, dropFrom: number, n = 60): number[] {
  return Array.from({ length: n }, (_, i) => {
    const drop = i >= dropFrom ? 0.4 : 1
    const noise = 0.85 + Math.random() * 0.3
    return Math.round(base * drop * noise * 10) / 10
  })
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
    factors: [
      { feature: 'recent_drop_ratio', label: 'Recent vs. historical drop', contribution: 0.4 },
      { feature: 'cv', label: 'Relative variability', contribution: 0.31 },
      { feature: 'trend_slope', label: 'Downward trend', contribution: 0.29 },
    ],
    timeseries: spark(180, 34),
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
    factors: [
      { feature: 'zero_day_frac', label: 'Near-zero reading days', contribution: 0.46 },
      { feature: 'low_day_frac', label: 'Abnormally low days', contribution: 0.33 },
      { feature: 'cv', label: 'Relative variability', contribution: 0.21 },
    ],
    timeseries: spark(50, 28),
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
    factors: [
      { feature: 'max_drop_step', label: 'Sudden drop event', contribution: 0.42 },
      { feature: 'recent_drop_ratio', label: 'Recent vs. historical drop', contribution: 0.35 },
      { feature: 'autocorr_break', label: 'Lost weekly rhythm', contribution: 0.23 },
    ],
    timeseries: spark(12, 40),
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
    factors: [
      { feature: 'spikiness', label: 'Irregular spikes', contribution: 0.39 },
      { feature: 'cv', label: 'Relative variability', contribution: 0.34 },
      { feature: 'low_day_frac', label: 'Abnormally low days', contribution: 0.27 },
    ],
    timeseries: spark(14, 30),
  },
]

// Extra filler cases so the map / list look populated when offline.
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
const SEGMENTS = ['residential', 'commercial', 'industrial']
const FACTORS = [
  'Recent vs. historical drop',
  'Near-zero reading days',
  'Sudden drop event',
  'Irregular spikes',
  'Lost weekly rhythm',
]

const filler: Case[] = Array.from({ length: 18 }, (_, i) => {
  const [d, lat, lon] = DISTRICTS[i % DISTRICTS.length]
  const risk = Math.round(20 + Math.random() * 78)
  return {
    id: `ALB-20${(100 + i).toString()}`,
    name: `Customer ${i + 1}`,
    segment: SEGMENTS[i % 3],
    district: d,
    feeder_id: `FDR-${d.slice(0, 3).toUpperCase()}-${(i % 20) + 1}`,
    contract_kw: Math.round((10 + Math.random() * 200) * 10) / 10,
    lat: lat + (Math.random() - 0.5) * 0.02,
    lon: lon + (Math.random() - 0.5) * 0.02,
    risk_score: risk,
    fraud_probability: Math.min(0.99, risk / 100),
    primary_factor: FACTORS[i % FACTORS.length],
    factors: [
      { feature: 'a', label: FACTORS[i % FACTORS.length], contribution: 0.4 },
      { feature: 'b', label: FACTORS[(i + 1) % FACTORS.length], contribution: 0.33 },
      { feature: 'c', label: FACTORS[(i + 2) % FACTORS.length], contribution: 0.27 },
    ],
    timeseries: spark(20 + Math.random() * 60, 25 + (i % 20)),
  }
})

SEED_CASES.push(...filler)
SEED_CASES.sort((a, b) => b.risk_score - a.risk_score)

export const SEED_ROUTE = {
  total_km: 23.4,
  stops: SEED_CASES.slice(0, 6).map((c, i) => ({
    id: c.id,
    name: c.name,
    risk_score: c.risk_score,
    order: i + 1,
  })),
}

export const SEED_STATS: StatsInfo = {
  total_customers: 600,
  open_alerts: 85,
  high_risk_count: 84,
  avg_risk: 15.3,
  estimated_annual_loss_all: 3452839,
  currency: 'ALL',
  metrics: { precision: 0.872, recall: 0.893, f1: 0.882, roc_auc: 0.995 },
}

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
  avg_risk: Math.round(12 + ((i * 7) % 18) + Math.random() * 6),
  high_risk: 3 + ((i * 5) % 12),
})).sort((a, b) => b.avg_risk - a.avg_risk)
