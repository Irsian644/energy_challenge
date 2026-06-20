import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import { useThemeSafe } from './ThemeContext'
import { Icon, type IconName } from './ui'

export type ToastKind = 'success' | 'error' | 'info' | 'warning'

interface ToastItem {
  id: number
  message: string
  kind: ToastKind
}

interface ToastCtx {
  show: (message: string, kind?: ToastKind) => void
  success: (message: string) => void
  error: (message: string) => void
  info: (message: string) => void
}

const Ctx = createContext<ToastCtx | null>(null)

const ICON: Record<ToastKind, IconName> = {
  success: 'check-circle',
  error: 'alert-circle',
  info: 'info',
  warning: 'alert-triangle',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const idRef = useRef(0)

  const show = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = ++idRef.current
    setItems((prev) => [...prev.slice(-2), { id, message, kind }])
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3200)
  }, [])

  const value = useMemo(
    () => ({
      show,
      success: (m: string) => show(m, 'success'),
      error: (m: string) => show(m, 'error'),
      info: (m: string) => show(m, 'info'),
    }),
    [show],
  )

  return (
    <Ctx.Provider value={value}>
      {children}
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        {items.map((t, i) => (
          <ToastBubble key={t.id} item={t} index={i} onDismiss={() => setItems((p) => p.filter((x) => x.id !== t.id))} />
        ))}
      </View>
    </Ctx.Provider>
  )
}

function ToastBubble({ item, index, onDismiss }: { item: ToastItem; index: number; onDismiss: () => void }) {
  const { theme } = useThemeSafe()
  const { colors, radius, shadow } = theme
  const a = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.spring(a, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 6 }).start()
  }, [a])

  const tint =
    item.kind === 'success'
      ? colors.low
      : item.kind === 'error'
        ? colors.critical
        : item.kind === 'warning'
          ? colors.high
          : colors.accent

  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: 56 + index * 62,
        left: 16,
        right: 16,
        opacity: a,
        transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }],
      }}
    >
      <Pressable onPress={onDismiss}>
        <View style={[styles.toast, { backgroundColor: colors.glassStrong, borderColor: tint + '44', borderRadius: radius.lg, ...shadow.lg }]}>
          <View style={[styles.iconWrap, { backgroundColor: tint + '18' }]}>
            <Icon name={ICON[item.kind]} size={18} color={tint} />
          </View>
          <Text style={{ flex: 1, color: colors.text, fontSize: 13.5, fontWeight: '600', lineHeight: 18 }}>{item.message}</Text>
        </View>
      </Pressable>
    </Animated.View>
  )
}

export function useToast(): ToastCtx {
  const ctx = useContext(Ctx)
  if (!ctx) {
    return { show: () => {}, success: () => {}, error: () => {}, info: () => {} }
  }
  return ctx
}

const styles = StyleSheet.create({
  toast: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1 },
  iconWrap: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
})
