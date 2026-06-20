import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useColorScheme } from 'react-native'
import { getThemeMode, setThemeMode, type ThemeMode } from './store'
import { buildTheme, type AppTheme } from './theme'

interface ThemeCtx {
  theme: AppTheme
  mode: ThemeMode
  isDark: boolean
  setMode: (m: ThemeMode) => void
  toggle: () => void
}

const Ctx = createContext<ThemeCtx | null>(null)

export function ThemeProvider({
  children,
  initialMode,
}: {
  children: ReactNode
  initialMode?: ThemeMode
}) {
  const system = useColorScheme()
  const [mode, setModeState] = useState<ThemeMode>(() => initialMode ?? 'system')
  const bootApplied = useRef(initialMode !== undefined)

  useEffect(() => {
    if (initialMode !== undefined && !bootApplied.current) {
      bootApplied.current = true
      setModeState(initialMode)
      return
    }
    if (bootApplied.current) return
    getThemeMode().then(setModeState)
  }, [initialMode])

  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark')

  const setMode = useCallback(async (m: ThemeMode) => {
    setModeState(m)
    await setThemeMode(m)
  }, [])

  const toggle = useCallback(() => {
    setMode(isDark ? 'light' : 'dark')
  }, [isDark, setMode])

  const theme = useMemo(() => buildTheme(isDark), [isDark])

  const value = useMemo(
    () => ({ theme, mode, isDark, setMode, toggle }),
    [theme, mode, isDark, setMode, toggle],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useTheme(): ThemeCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}

/** Safe hook — returns light theme if provider missing (e.g. tests). */
export function useThemeSafe(): ThemeCtx {
  const ctx = useContext(Ctx)
  const fallback = useMemo(() => buildTheme(false), [])
  return (
    ctx ?? {
      theme: fallback,
      mode: 'light' as ThemeMode,
      isDark: false,
      setMode: async () => {},
      toggle: () => {},
    }
  )
}
