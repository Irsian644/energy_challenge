// Demo data for the VoltGuard AI premium UI. Numbers mirror the product spec;
// in production these map to the FastAPI backend (/api/*).

export const hero = {
  totalCustomers: 124532,
  potentialLosses: 248000,
  activeAnomalies: 1842,
  highRiskCases: 317,
}

export type City = {
  id: string
  name: string
  // normalised 0..1 position on the stylised Albania map
  x: number
  y: number
  level: 'low' | 'medium' | 'high'
  riskScore: number
  potentialLoss: number
  suspicious: number
  priority: 'Critical' | 'High' | 'Medium' | 'Low'
}

export const cities: City[] = [
  { id: 'tirana', name: 'Tirana', x: 0.46, y: 0.42, level: 'high', riskScore: 88, potentialLoss: 96400, suspicious: 412, priority: 'Critical' },
  { id: 'durres', name: 'Durrës', x: 0.34, y: 0.46, level: 'high', riskScore: 81, potentialLoss: 71200, suspicious: 287, priority: 'High' },
  { id: 'elbasan', name: 'Elbasan', x: 0.56, y: 0.52, level: 'medium', riskScore: 58, potentialLoss: 39800, suspicious: 164, priority: 'Medium' },
  { id: 'shkoder', name: 'Shkodër', x: 0.40, y: 0.18, level: 'medium', riskScore: 52, potentialLoss: 28600, suspicious: 121, priority: 'Medium' },
  { id: 'vlore', name: 'Vlorë', x: 0.34, y: 0.74, level: 'low', riskScore: 31, potentialLoss: 12000, suspicious: 54, priority: 'Low' },
  { id: 'korce', name: 'Korçë', x: 0.74, y: 0.66, level: 'low', riskScore: 28, potentialLoss: 9800, suspicious: 41, priority: 'Low' },
]

export const topRiskAreas = cities
  .filter((c) => c.level !== 'low')
  .sort((a, b) => b.riskScore - a.riskScore)

export const customer = {
  id: '245871',
  location: 'Tirana',
  type: 'Residential',
  riskScore: 91,
  verdict: 'High probability of electricity theft',
  meter: 'ALB-MTR-77231',
  feeder: 'Feeder T-14',
  joined: 'Mar 2019',
}

// 12-month consumption (kWh) with a sharp anomalous drop near month 9.
export const consumption12m: { month: string; kwh: number; anomaly?: boolean }[] = [
  { month: 'Jul', kwh: 312 },
  { month: 'Aug', kwh: 298 },
  { month: 'Sep', kwh: 305 },
  { month: 'Oct', kwh: 289 },
  { month: 'Nov', kwh: 331 },
  { month: 'Dec', kwh: 358 },
  { month: 'Jan', kwh: 372 },
  { month: 'Feb', kwh: 349 },
  { month: 'Mar', kwh: 286 },
  { month: 'Apr', kwh: 92, anomaly: true },
  { month: 'May', kwh: 78 },
  { month: 'Jun', kwh: 84 },
]

export const aiReasons = [
  { icon: 'trending-down', tone: 'high' as const, title: 'Consumption dropped 73%', detail: 'Sudden sustained drop vs. the prior 9-month baseline.' },
  { icon: 'users', tone: 'medium' as const, title: 'Peers consume 4× more', detail: 'Similar residential households on the same feeder.' },
  { icon: 'activity', tone: 'high' as const, title: 'Multiple anomalies detected', detail: 'Night-load spikes and zero-reading days.' },
  { icon: 'map-pin', tone: 'medium' as const, title: 'High-risk neighborhood', detail: 'Cluster of confirmed cases within 400m.' },
]

export type Cluster = {
  id: string
  name: string
  level: 'low' | 'medium' | 'high'
  suspicious: number
  avgRisk: number
  annualLoss: number
  inspections: number
  x: number
  y: number
  r: number
}

export const clusters: Cluster[] = [
  { id: 'c1', name: 'Tirana · Unit 7', level: 'high', suspicious: 142, avgRisk: 86, annualLoss: 84200, inspections: 24, x: 0.46, y: 0.42, r: 46 },
  { id: 'c2', name: 'Durrës · Port', level: 'high', suspicious: 98, avgRisk: 79, annualLoss: 61500, inspections: 18, x: 0.34, y: 0.46, r: 38 },
  { id: 'c3', name: 'Elbasan · Centre', level: 'medium', suspicious: 64, avgRisk: 57, annualLoss: 32400, inspections: 11, x: 0.56, y: 0.52, r: 30 },
  { id: 'c4', name: 'Shkodër · North', level: 'medium', suspicious: 48, avgRisk: 51, annualLoss: 24100, inspections: 8, x: 0.40, y: 0.18, r: 26 },
  { id: 'c5', name: 'Vlorë · Bay', level: 'low', suspicious: 22, avgRisk: 29, annualLoss: 9200, inspections: 3, x: 0.34, y: 0.74, r: 20 },
]

export const inspectionChecklist = [
  'Verify meter seal integrity',
  'Inspect incoming supply cables',
  'Check for illegal connections',
  'Capture meter photographs',
  'Verify meter serial number',
]

export const finance = {
  estimatedAnnualLoss: 1840,
  recoveryProbability: 92,
  expectedRecovery: 1692,
}

export const recoveryProjection = [
  { month: 'M1', loss: 1840, recovered: 180 },
  { month: 'M2', loss: 1720, recovered: 410 },
  { month: 'M3', loss: 1560, recovered: 720 },
  { month: 'M4', loss: 1280, recovered: 1010 },
  { month: 'M5', loss: 980, recovered: 1320 },
  { month: 'M6', loss: 640, recovered: 1560 },
  { month: 'M7', loss: 320, recovered: 1692 },
]

export const lossBreakdown = [
  { name: 'Bypass', value: 720, color: '#0B8B82' },
  { name: 'Tampering', value: 540, color: '#4FAE7E' },
  { name: 'Night load', value: 360, color: '#9BB95F' },
  { name: 'Stuck meter', value: 220, color: '#7BC9C1' },
]

export type NetNode = {
  id: string
  label: string
  x: number
  y: number
  suspicious: boolean
  risk: number
}

export const network = {
  transformer: { id: 'T-14', label: 'Transformer T-14' },
  nodes: [
    { id: 'a', label: 'Customer A', x: 0.20, y: 0.22, suspicious: true, risk: 88 },
    { id: 'b', label: 'Customer B', x: 0.80, y: 0.22, suspicious: false, risk: 24 },
    { id: 'c', label: 'Customer C', x: 0.16, y: 0.74, suspicious: true, risk: 83 },
    { id: 'd', label: 'Customer D', x: 0.82, y: 0.74, suspicious: true, risk: 79 },
    { id: 'e', label: 'Customer E', x: 0.50, y: 0.90, suspicious: false, risk: 19 },
  ] as NetNode[],
}
