/** Auth-only API — imported by App.tsx (avoids pulling seed data into entry bundle). */
import { getApiBase, initApiBase } from './apiBase'

export interface AuthUser {
  name: string
  email: string
  role: 'citizen' | 'inspector' | 'operator' | 'field_team'
  customer_id: string | null
}

export interface AuthResult {
  token: string
  user: AuthUser
}

const DEMO_USERS: Record<string, AuthUser & { password: string }> = {
  'citizen@voltguard.al': {
    password: 'demo1234',
    name: 'Citizen Demo',
    email: 'citizen@voltguard.al',
    role: 'citizen',
    customer_id: 'ALB-100001',
  },
  'inspector@voltguard.al': {
    password: 'demo1234',
    name: 'Inspector Demo',
    email: 'inspector@voltguard.al',
    role: 'inspector',
    customer_id: null,
  },
  'operator@voltguard.al': {
    password: 'demo1234',
    name: 'Distribution Operator',
    email: 'operator@voltguard.al',
    role: 'operator',
    customer_id: null,
  },
  'field@voltguard.al': {
    password: 'demo1234',
    name: 'Field Team Lead',
    email: 'field@voltguard.al',
    role: 'field_team',
    customer_id: null,
  },
}

function offlineDemoLogin(email: string, password: string): { ok: true; data: AuthResult } | null {
  const key = email.trim().toLowerCase()
  const demo = DEMO_USERS[key]
  if (!demo || demo.password !== password) return null
  const { password: _p, ...user } = demo
  return { ok: true, data: { token: `demo-${key}`, user } }
}

async function authPost(
  path: string,
  body: unknown,
  ms = 3000,
): Promise<{ ok: true; data: AuthResult } | { ok: false; error: string }> {
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), ms)
    const res = await fetch(`${getApiBase()}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    })
    clearTimeout(timer)
    const json = await res.json().catch(() => ({}))
    if (res.ok) return { ok: true, data: json as AuthResult }
    return { ok: false, error: (json as { detail?: string }).detail ?? 'Request failed' }
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') return { ok: false, error: 'timeout' }
    return { ok: false, error: 'offline' }
  }
}

export async function login(email: string, password: string) {
  const offline = offlineDemoLogin(email, password)
  if (offline) return offline
  void initApiBase()
  const res = await authPost('/api/auth/login', { email, password }, 3000)
  if (res.ok) return res
  return res
}

export async function signup(name: string, email: string, password: string, role: string) {
  void initApiBase()
  const res = await authPost('/api/auth/signup', { name, email, password, role }, 3000)
  if (res.ok) return res
  const offline = offlineDemoLogin(email, password)
  if (offline && offline.data.user.role === role && (res.error === 'offline' || res.error === 'timeout')) {
    return offline
  }
  return res
}

export async function logout(token: string): Promise<void> {
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 2000)
    await fetch(`${getApiBase()}/api/auth/logout?token=${encodeURIComponent(token)}`, {
      method: 'POST',
      signal: ctrl.signal,
    })
    clearTimeout(timer)
  } catch {
    /* ignore */
  }
}

export { initApiBase } from './apiBase'
