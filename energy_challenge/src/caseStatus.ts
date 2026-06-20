/** Single source of truth for case workflow status (new → investigating → resolved). */
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Case } from './data'

export type CaseStatus = 'new' | 'investigating' | 'resolved'

const STATUS_KEY = 'vg_case_status'

export const CASE_STATUS_COLOR: Record<CaseStatus, string> = {
  new: '#3B82F6',
  investigating: '#F59E0B',
  resolved: '#22C55E',
}

export async function getCaseStatusMap(): Promise<Record<string, CaseStatus>> {
  try {
    const raw = await AsyncStorage.getItem(STATUS_KEY)
    return raw ? (JSON.parse(raw) as Record<string, CaseStatus>) : {}
  } catch {
    return {}
  }
}

async function saveCaseStatusMap(map: Record<string, CaseStatus>): Promise<void> {
  await AsyncStorage.setItem(STATUS_KEY, JSON.stringify(map))
}

export async function getCaseStatus(id: string): Promise<CaseStatus | null> {
  const map = await getCaseStatusMap()
  return map[id] ?? null
}

export async function setCaseStatus(id: string, status: CaseStatus): Promise<void> {
  const map = await getCaseStatusMap()
  map[id] = status
  await saveCaseStatusMap(map)
}

/** Merge persisted (and optional API) status onto case rows. */
export function applyCaseStatus(c: Case, statusMap: Record<string, CaseStatus>): Case {
  const status = statusMap[c.id] ?? c.status ?? 'new'
  return { ...c, status }
}

export async function mergeCasesWithStatus(cases: Case[]): Promise<Case[]> {
  const map = await getCaseStatusMap()
  return cases.map((c) => applyCaseStatus(c, map))
}

export async function markCaseInvestigating(id: string): Promise<void> {
  await setCaseStatus(id, 'investigating')
}

export async function markCaseResolved(id: string): Promise<void> {
  await setCaseStatus(id, 'resolved')
}

export async function clearCaseStatusData(): Promise<void> {
  await AsyncStorage.removeItem(STATUS_KEY)
}
