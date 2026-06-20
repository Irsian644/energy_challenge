/** Inspector → Field Team bridge: task assignment & agenda generation. */
import type { Case } from './data'
import { bandFor } from './theme'
import type { Lang } from './i18n'
import {
  type FieldTask,
  getFieldTasks,
  saveFieldTasks,
} from './fieldTeamData'
import { notifyFieldTaskAssigned } from './notifications'

function riskToPriority(score: number): FieldTask['priority'] {
  const band = bandFor(score)
  if (band === 'critical') return 'critical'
  if (band === 'high') return 'high'
  if (band === 'medium') return 'medium'
  return 'low'
}

const PRIORITY_ORDER: Record<FieldTask['priority'], number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
}

/** Create or refresh a field task when an inspector starts an inspection. */
export async function assignFieldTaskFromCase(c: Case, lang: Lang): Promise<FieldTask> {
  const tasks = await getFieldTasks()
  const existing = tasks.find((t) => t.caseId === c.id && t.status !== 'completed' && t.status !== 'rejected')

  const priority = riskToPriority(c.risk_score)
  const due = new Date()
  due.setDate(due.getDate() + (priority === 'critical' ? 0 : priority === 'high' ? 1 : 2))
  const dueStr = due.toISOString().slice(0, 10)

  if (existing) {
    const updated: FieldTask = {
      ...existing,
      status: 'pending',
      priority,
      due: dueStr,
      notes: c.primary_factor || existing.notes,
      title: lang === 'sq' ? `Inspektim fraud — ${c.name}` : `Fraud inspection — ${c.name}`,
    }
    const next = tasks.map((t) => (t.id === existing.id ? updated : t))
    await saveFieldTasks(next)
    await notifyFieldTaskAssigned({
      caseId: c.id,
      taskId: updated.id,
      title: updated.title,
      district: c.district,
      priority,
      lang,
    })
    return updated
  }

  const task: FieldTask = {
    id: `TSK-${c.id.replace('ALB-', '')}`,
    caseId: c.id,
    title: lang === 'sq' ? `Inspektim fraud — ${c.name}` : `Fraud inspection — ${c.name}`,
    type: 'inspection',
    location: `${c.district} · ${c.id}`,
    district: c.district,
    lat: c.lat,
    lon: c.lon,
    status: 'pending',
    priority,
    due: dueStr,
    assignedBy: lang === 'sq' ? 'Inspektori i Fraud-it' : 'Fraud Inspector',
    notes: c.primary_factor || (lang === 'sq' ? 'Caktuar automatikisht nga inspektori.' : 'Auto-assigned from inspector workflow.'),
    photos: 0,
  }

  await saveFieldTasks([task, ...tasks])
  await notifyFieldTaskAssigned({
    caseId: c.id,
    taskId: task.id,
    title: task.title,
    district: c.district,
    priority,
    lang,
  })
  return task
}

export interface AgendaItem {
  task: FieldTask
  order: number
  eta: string
}

/** Daily agenda: priority sort + simple geographic ordering. */
export function buildDailyAgenda(tasks: FieldTask[]): AgendaItem[] {
  const active = tasks.filter(
    (t) => t.status === 'pending' || t.status === 'accepted' || t.status === 'in_progress',
  )
  const sorted = [...active].sort((a, b) => {
    const pd = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
    if (pd !== 0) return pd
    return a.due.localeCompare(b.due)
  })

  return sorted.map((task, i) => ({
    task,
    order: i + 1,
    eta: `${8 + i}:00`,
  }))
}

export function agendaToRouteStops(agenda: AgendaItem[]) {
  return agenda.map((a) => ({
    id: a.task.id,
    name: a.task.title.split('—')[0].trim(),
    order: a.order,
    risk_score:
      a.task.priority === 'critical' ? 90 : a.task.priority === 'high' ? 75 : a.task.priority === 'medium' ? 55 : 35,
    lat: a.task.lat,
    lon: a.task.lon,
  }))
}
