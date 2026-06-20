/** Operator grid / outage seed data — local fallback when API offline. */
import type { Band } from './theme'

export interface Outage {
  id: string
  area: string
  cause: string
  status: 'investigating' | 'restoring' | 'resolved'
  customers: number
  eta: string
  progress: number
}

export interface Feeder {
  id: string
  name: string
  substation: string
  status: 'normal' | 'warning' | 'critical'
  loadPct: number
  powerQuality: number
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
  status: 'available' | 'on_task' | 'offline'
  activeTasks: number
}

export interface Asset {
  id: string
  type: string
  location: string
  condition: number
  risk: Band
}

export const SEED_NETWORK = {
  availability: 99.2,
  activeOutages: 3,
  customersAffected: 1240,
  maintenanceToday: 7,
}

export const SEED_RELIABILITY = {
  saifi: 1.8,
  saidi: 42,
  momentary: 0.6,
  uptime: 99.1,
  mttr: 3.2,
}

export const SEED_OUTAGES: Outage[] = [
  {
    id: 'OUT-1042',
    area: 'Kombinat · Feeder F-12',
    cause: 'Cable fault — suspected theft tap',
    status: 'investigating',
    customers: 680,
    eta: '4h',
    progress: 35,
  },
  {
    id: 'OUT-1038',
    area: 'Kamëz · Substation S-03',
    cause: 'Transformer overload',
    status: 'restoring',
    customers: 420,
    eta: '2h',
    progress: 62,
  },
  {
    id: 'OUT-1031',
    area: 'Durrës Port · MV line',
    cause: 'Scheduled maintenance',
    status: 'resolved',
    customers: 140,
    eta: '—',
    progress: 100,
  },
]

export const SEED_FEEDERS: Feeder[] = [
  { id: 'F-12', name: 'Kombinat East', substation: 'S-03', status: 'critical', loadPct: 94, powerQuality: 78 },
  { id: 'F-08', name: 'Tirana Center', substation: 'S-01', status: 'warning', loadPct: 81, powerQuality: 88 },
  { id: 'F-15', name: 'Durrës North', substation: 'S-05', status: 'normal', loadPct: 62, powerQuality: 94 },
  { id: 'F-22', name: 'Elbasan Ring', substation: 'S-07', status: 'warning', loadPct: 77, powerQuality: 85 },
]

export const SEED_MAINTENANCE: MaintenanceOrder[] = [
  { id: 'MO-441', title: 'Thermal scan TR-03 Kombinat', status: 'in_progress', assignedTo: 'Team Alpha', scheduled: 'Today' },
  { id: 'MO-438', title: 'Recloser F-12 firmware update', status: 'scheduled', assignedTo: 'Team Bravo', scheduled: 'Tomorrow' },
  { id: 'MO-435', title: 'S-01 busbar insulation test', status: 'completed', assignedTo: 'Team Charlie', scheduled: 'Mon' },
]

export const SEED_OPS_ALERTS: OpsAlert[] = [
  { id: 'A-01', title: 'NTL cluster detected — Kombinat (12 high-risk meters)', time: '12 min ago', level: 'critical', read: false },
  { id: 'A-02', title: 'Feeder F-12 load > 90% for 45 min', time: '28 min ago', level: 'warning', read: false },
  { id: 'A-03', title: 'Field team Alpha completed 4 inspections', time: '1h ago', level: 'info', read: true },
  { id: 'A-04', title: 'Model retrained after 3 confirmed theft outcomes', time: '2h ago', level: 'info', read: true },
]

export const SEED_FIELD_TEAMS: FieldTeam[] = [
  { id: 'FT-A', name: 'Team Alpha', lead: 'Arben K.', district: 'Kombinat', status: 'on_task', activeTasks: 5 },
  { id: 'FT-B', name: 'Team Bravo', lead: 'Elira M.', district: 'Tirana', status: 'available', activeTasks: 2 },
  { id: 'FT-C', name: 'Team Charlie', lead: 'Dritan H.', district: 'Durrës', status: 'on_task', activeTasks: 4 },
]

export const SEED_ASSETS: Asset[] = [
  { id: 'TR-03', type: 'MV/LV Transformer', location: 'Kombinat S-03', condition: 72, risk: 'high' },
  { id: 'RC-12', type: 'Recloser F-12', location: 'Kombinat East', condition: 88, risk: 'medium' },
  { id: 'CB-01', type: 'Circuit breaker', location: 'Substation S-01', condition: 95, risk: 'low' },
]
