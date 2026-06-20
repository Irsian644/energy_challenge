import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Platform, View, type ViewStyle } from 'react-native'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { colors } from './theme'

type MapMessage = { type: 'ready' } | { type: 'select'; id: string }

export default function MapWebView({
  html,
  height,
  borderRadius = 20,
  onSelect,
  injectScript,
  style,
}: {
  html: string
  height: number
  borderRadius?: number
  onSelect?: (id: string) => void
  injectScript?: string
  style?: ViewStyle
}) {
  const webRef = useRef<WebView>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setLoading(true)
    setFailed(false)
  }, [html])

  const invalidate = useCallback(() => {
    webRef.current?.injectJavaScript('window.__vgInvalidate && window.__vgInvalidate(); true;')
  }, [])

  const finishLoad = useCallback(() => {
    setLoading(false)
    invalidate()
    setTimeout(invalidate, 350)
    if (injectScript) {
      setTimeout(() => webRef.current?.injectJavaScript(`${injectScript}; true;`), 400)
    }
  }, [injectScript, invalidate])

  const handleMessage = useCallback(
    (e: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(e.nativeEvent.data) as MapMessage
        if (msg.type === 'ready') {
          finishLoad()
          return
        }
        if (msg.type === 'select' && msg.id) onSelect?.(msg.id)
      } catch {
        if (e.nativeEvent.data) onSelect?.(e.nativeEvent.data)
      }
    },
    [finishLoad, onSelect],
  )

  return (
    <View style={[{ height, borderRadius, overflow: 'hidden', backgroundColor: colors.bg2 }, style]}>
      <WebView
        ref={webRef}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://voltguard.local' }}
        style={{ height, width: '100%', backgroundColor: colors.bg2 }}
        onLoadEnd={finishLoad}
        onError={() => {
          setFailed(true)
          setLoading(false)
        }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        scrollEnabled
        bounces={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        {...(Platform.OS === 'ios' ? { contentInsetAdjustmentBehavior: 'never' as const } : {})}
      />
      {loading && !failed && (
        <View style={styles.overlay}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      )}
      {failed && (
        <View style={styles.overlay}>
          <ActivityIndicator color={colors.muted2} size="small" />
        </View>
      )}
    </View>
  )
}

const styles = {
  overlay: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: colors.bg2,
  },
}
