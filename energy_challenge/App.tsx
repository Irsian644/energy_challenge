/**
 * Minimal entry shell — keeps Expo Go first download small (~fast first paint).
 * Heavy UI loads in AppRoot chunk (prefetched while AsyncStorage boots).
 */
import { lazy, Suspense, useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { bootPromise, type BootState } from './src/bootstrap'
import { refreshApiBaseIfLanChanged } from './src/apiBase'

const AppRoot = lazy(() => import('./src/AppRoot'))

const EMPTY_BOOT: BootState = {
  apiBase: null,
  role: null,
  session: null,
  onboardingDone: true,
  themeMode: 'system',
}

function MiniSplash({ hint = 'Loading…' }: { hint?: string }) {
  return (
    <View style={styles.splash}>
      <Text style={styles.logo}>⚡ VoltGuard</Text>
      <ActivityIndicator color="#0E8C7F" size="large" style={{ marginTop: 24 }} />
      <Text style={styles.hint}>{hint}</Text>
    </View>
  )
}

export default function App() {
  const [boot, setBoot] = useState<BootState | null>(null)

  useEffect(() => {
    refreshApiBaseIfLanChanged()
    void import('./src/AppRoot')

    const hardCap = setTimeout(() => {
      setBoot((prev) => prev ?? EMPTY_BOOT)
    }, 3500)

    bootPromise
      .then((b) => {
        clearTimeout(hardCap)
        setBoot(b)
      })
      .catch(() => {
        clearTimeout(hardCap)
        setBoot(EMPTY_BOOT)
      })

    return () => clearTimeout(hardCap)
  }, [])

  return (
    <SafeAreaProvider>
      {!boot ? (
        <MiniSplash hint="Starting…" />
      ) : (
        <Suspense fallback={<MiniSplash hint="Loading app…" />}>
          <AppRoot boot={boot} />
        </Suspense>
      )}
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4F6F4',
    paddingHorizontal: 24,
  },
  logo: { fontSize: 28, fontWeight: '800', color: '#1C2A24' },
  hint: { marginTop: 12, color: '#6B776F', fontSize: 13, textAlign: 'center' },
})
