/** Usage bar chart — fast 2D, always visible (no WebGL). */
import { useEffect, useMemo, useRef } from 'react'
import { Animated, Easing, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import type { SeriesPoint } from './api'
import { colors, gradients } from './theme'

function Bar({ pct, delay }: { pct: number; delay: number }) {
  const h = useRef(new Animated.Value(0)).current
  useEffect(() => {
    h.setValue(0)
    Animated.timing(h, {
      toValue: pct,
      duration: 650,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
  }, [pct, delay, h])
  return (
    <Animated.View style={{ flex: 1, height: h.interpolate({ inputRange: [0, 1], outputRange: ['4%', '100%'] }) }}>
      <LinearGradient
        colors={gradients.blue}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{ flex: 1, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 }}
      />
    </Animated.View>
  )
}

export default function UsageBarChart({ data }: { data: SeriesPoint[] }) {
  const max = useMemo(() => Math.max(...data.map((d) => d.kwh), 1), [data])

  if (!data.length) {
    return (
      <View style={{ height: 180, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '600' }}>…</Text>
      </View>
    )
  }

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 180, gap: 4 }}>
        {data.map((d, i) => (
          <Bar key={`${d.label}-${i}`} pct={d.kwh / max} delay={i * 40} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 4, marginTop: 8 }}>
        {data.map((d, i) => (
          <Text key={`${d.label}-lbl-${i}`} style={{ flex: 1, textAlign: 'center', color: colors.muted2, fontSize: 9 }} numberOfLines={1}>
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  )
}
