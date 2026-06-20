import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState, View, type ViewStyle } from 'react-native'
import { acquireGlSlot } from './glSlots'

function scheduleIdle(fn: () => void, timeoutMs: number): () => void {
  const ric = (globalThis as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
    .requestIdleCallback
  if (ric) {
    const id = ric(fn, { timeout: timeoutMs })
    const cancel = (globalThis as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback
    return () => cancel?.(id)
  }
  const t = setTimeout(fn, Math.min(timeoutMs, 400))
  return () => clearTimeout(t)
}

/** Mount WebGL charts after idle + when a GL slot is free. */
export function DeferredChart({
  children,
  height,
  width,
  delayMs = 480,
  style,
  placeholder,
}: {
  children: ReactNode
  height: number
  width?: number | `${number}%`
  delayMs?: number
  style?: ViewStyle
  placeholder?: ReactNode
}) {
  const [ready, setReady] = useState(false)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    let release: (() => void) | undefined
    let cancelIdle: (() => void) | undefined

    cancelIdle = scheduleIdle(() => {
      const timer = setTimeout(() => {
        void acquireGlSlot().then((rel) => {
          if (!mounted.current) {
            rel()
            return
          }
          release = rel
          setReady(true)
        })
      }, delayMs)
      cancelIdle = () => clearTimeout(timer)
    }, 900)

    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') release?.()
    })

    return () => {
      mounted.current = false
      cancelIdle?.()
      release?.()
      sub.remove()
    }
  }, [delayMs])

  if (!ready) {
    return (
      <View style={[{ height, width: width ?? '100%' }, style]}>
        {placeholder}
      </View>
    )
  }

  return <View style={[{ height, width: width ?? '100%' }, style]}>{children}</View>
}
