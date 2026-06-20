import { colors, gradients } from './theme'
import type { Role } from './store'
import type { IconName } from './ui'

export type Permission =
  | 'dashboard.view'
  | 'grid.monitor'
  | 'outages.manage'
  | 'maintenance.coordinate'
  | 'teams.assign'
  | 'assets.view'
  | 'analytics.view'
  | 'alerts.receive'
  | 'tasks.view'
  | 'tasks.update'
  | 'inspections.submit'
  | 'evidence.capture'
  | 'issues.report'
  | 'routing.navigate'
  | 'sync.offline'
  | 'fraud.cases'

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  citizen: ['dashboard.view', 'issues.report'],
  inspector: [
    'dashboard.view',
    'fraud.cases',
    'inspections.submit',
    'evidence.capture',
    'routing.navigate',
    'sync.offline',
    'alerts.receive',
  ],
  operator: [
    'dashboard.view',
    'grid.monitor',
    'outages.manage',
    'maintenance.coordinate',
    'teams.assign',
    'assets.view',
    'analytics.view',
    'alerts.receive',
  ],
  field_team: [
    'dashboard.view',
    'tasks.view',
    'tasks.update',
    'inspections.submit',
    'evidence.capture',
    'issues.report',
    'routing.navigate',
    'sync.offline',
    'alerts.receive',
  ],
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission)
}

export const ALL_ROLES: Role[] = ['citizen', 'inspector', 'operator', 'field_team']

export interface RoleMeta {
  demoEmail: string
  authIcon: IconName
  selectIcon: IconName
  grad: readonly [string, string]
  accent: string
  glow: string
  featIcons: IconName[]
}

export const ROLE_META: Record<Role, RoleMeta> = {
  citizen: {
    demoEmail: 'citizen@voltguard.al',
    authIcon: 'home',
    selectIcon: 'home',
    grad: gradients.success,
    accent: colors.cyan,
    glow: colors.green,
    featIcons: ['activity', 'credit-card', 'message-circle', 'flag'],
  },
  inspector: {
    demoEmail: 'inspector@voltguard.al',
    authIcon: 'radio',
    selectIcon: 'radio',
    grad: gradients.pinkv,
    accent: colors.pink,
    glow: colors.pink,
    featIcons: ['map', 'alert-triangle', 'navigation', 'check-circle'],
  },
  operator: {
    demoEmail: 'operator@voltguard.al',
    authIcon: 'layers',
    selectIcon: 'layers',
    grad: gradients.blue,
    accent: colors.accent,
    glow: colors.accent,
    featIcons: ['activity', 'zap', 'users', 'bar-chart-2'],
  },
  field_team: {
    demoEmail: 'field@voltguard.al',
    authIcon: 'tool',
    selectIcon: 'tool',
    grad: gradients.violet,
    accent: colors.violet,
    glow: colors.violet,
    featIcons: ['clipboard', 'camera', 'map-pin', 'refresh-cw'],
  },
}

export function roleAppImport(role: Role) {
  switch (role) {
    case 'citizen':
      return import('./CitizenApp')
    case 'inspector':
      return import('./InspectorMain')
    case 'operator':
      return import('./OperatorMain')
    case 'field_team':
      return import('./FieldTeamMain')
  }
}
