'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell,
  LayoutGrid,
  LogOut,
  Map,
  Network,
  Settings,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { LoginScreen } from '@/components/LoginScreen'

const AUTH_KEY = 'vg_authed'

const NAV = [
  { href: '/', label: 'Home', icon: LayoutGrid },
  { href: '/map', label: 'Heatmap', icon: Map },
  { href: '/network', label: 'Network', icon: Network },
  { href: '/finance', label: 'Finance', icon: Wallet },
  { href: '/inspector', label: 'Inspect', icon: Wrench },
]

export function MobileShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [user, setUser] = useState<string | null | undefined>(undefined)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    setUser(typeof window !== 'undefined' ? localStorage.getItem(AUTH_KEY) : null)
  }, [])

  const login = (name: string) => {
    localStorage.setItem(AUTH_KEY, name)
    setUser(name)
  }
  const logout = () => {
    localStorage.removeItem(AUTH_KEY)
    setUser(null)
    setMenuOpen(false)
  }

  // Avoid hydration flash while reading localStorage.
  if (user === undefined) {
    return <div className="env-bg min-h-screen w-full" />
  }
  if (user === null) {
    return <LoginScreen onLogin={login} />
  }

  const initials = user
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="env-bg min-h-screen w-full md:py-6 lg:px-8">
      <div className="env-bg-soft relative mx-auto flex min-h-screen w-full max-w-[468px] flex-col overflow-hidden md:min-h-[900px] md:rounded-[44px] md:shadow-float md:ring-1 md:ring-black/5 lg:max-w-6xl lg:flex-row lg:rounded-[40px]">
        {/* Desktop sidebar */}
        <aside className="hidden w-[240px] shrink-0 flex-col border-r border-white/50 p-6 lg:flex">
          <Link href="/" className="mb-8 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-brand-400 text-white shadow-glow">
              <Zap className="h-5 w-5" fill="currentColor" />
            </span>
            <div>
              <p className="text-[16px] font-800 text-ink">VoltGuard</p>
              <p className="text-[11px] font-600 text-ink-soft">Energy Intelligence</p>
            </div>
          </Link>
          <nav className="flex flex-1 flex-col gap-1.5">
            {NAV.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[14px] font-700 transition',
                    active ? 'bg-brand/10 text-brand shadow-soft' : 'text-ink-soft hover:bg-white/60 hover:text-ink',
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                  {item.label}
                </Link>
              )
            })}
          </nav>
          <button
            type="button"
            onClick={logout}
            className="mt-4 flex items-center gap-2 rounded-2xl px-3.5 py-3 text-[13px] font-700 text-danger transition hover:bg-danger/5"
          >
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </aside>

        <div className="flex min-h-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex items-center justify-between px-6 pb-2 pt-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-brand-400 text-white shadow-glow">
              <Zap className="h-5 w-5" fill="currentColor" />
            </span>
            <div className="leading-none">
              <p className="text-[15px] font-800 tracking-tight text-ink">VoltGuard</p>
              <p className="text-[10px] font-600 text-ink-soft">AI Energy Intelligence</p>
            </div>
          </Link>
          <div className="flex items-center gap-2.5">
            <button className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-white shadow-soft">
              <Bell className="h-[18px] w-[18px] text-ink" />
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-danger ring-2 ring-white" />
            </button>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-brand-400 text-[13px] font-800 text-white shadow-glow"
            >
              {initials}
            </button>
          </div>
        </header>

        {/* Profile menu */}
        <AnimatePresence>
          {menuOpen && (
            <>
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMenuOpen(false)}
                className="absolute inset-0 z-30 cursor-default bg-ink/10 backdrop-blur-[2px]"
                aria-label="Close menu"
              />
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                className="absolute right-5 top-[68px] z-40 w-60 overflow-hidden rounded-3xl border border-black/5 bg-white shadow-card"
              >
                <div className="flex items-center gap-3 bg-gradient-to-br from-slate-50 to-white p-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-brand-400 text-[14px] font-800 text-white">
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-700 text-ink">{user}</p>
                    <p className="truncate text-[11.5px] font-500 text-ink-soft">Distribution operator</p>
                  </div>
                </div>
                <div className="p-2">
                  <button className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[13.5px] font-600 text-ink transition-colors hover:bg-slate-50">
                    <Settings className="h-[18px] w-[18px] text-ink-soft" /> Settings
                  </button>
                  <button
                    onClick={logout}
                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[13.5px] font-700 text-danger transition-colors hover:bg-danger/5"
                  >
                    <LogOut className="h-[18px] w-[18px]" /> Log out
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Scrollable page area */}
        <main className="no-scrollbar flex-1 overflow-y-auto px-5 pb-32 pt-2">
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Bottom navigation — mobile/tablet only */}
        <nav className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-5 pb-5 lg:hidden">
          <div className="pointer-events-auto mx-auto flex items-center justify-between rounded-[26px] border border-white/60 bg-white/80 px-2.5 py-2.5 shadow-card backdrop-blur-xl">
            {NAV.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="relative flex flex-1 flex-col items-center gap-1 py-1.5"
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 -z-10 rounded-2xl bg-brand/10"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    />
                  )}
                  <Icon
                    className={cn(
                      'h-[19px] w-[19px] transition-colors',
                      active ? 'text-brand' : 'text-ink-soft',
                    )}
                  />
                  <span
                    className={cn(
                      'text-[9.5px] font-700 transition-colors',
                      active ? 'text-brand' : 'text-ink-soft',
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              )
            })}
          </div>
        </nav>
        </div>
      </div>
    </div>
  )
}
