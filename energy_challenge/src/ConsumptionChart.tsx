/** Daily kWh bar chart for case detail — last 30 days, always visible. */
import { useEffect, useMemo, useRef } from 'react'
import { Animated, Easing, ScrollView, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { colors, gradients } from './theme'

function Bar({
  pct,
  chartHeight,
  delay,
  hot,
}: {
  pct: number
  chartHeight: number
  delay: number
  hot: boolean
}) {
  const anim = useRef(new Animated.Value(0)).current
  const target = Math.max(6, chartHeight * pct)

  useEffect(() => {
    anim.setValue(0)
    Animated.timing(anim, {
      toValue: 1,
      duration: 650,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
  }, [pct, delay, anim, chartHeight])

  return (
    <Animated.View
      style={{
        width: 11,
        height: anim.interpolate({ inputRange: [0, 1], outputRange: [4, target] }),
        borderTopLeftRadius: 6,
        borderTopRightRadius: 6,
        borderBottomLeftRadius: 2,
        borderBottomRightRadius: 2,
        overflow: 'hidden',
      }}
    >
      <LinearGradient
        colors={hot ? [colors.high, colors.critical] : gradients.blue}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{ flex: 1 }}
      />
    </Animated.View>
  )
}

export default function ConsumptionChart({
  data,
  height = 220,
  days = 30,
}: {
  data: number[]
  height?: number
  days?: number
}) {
  const series = useMemo(() => (data.length ? data.slice(-days) : []), [data, days])
  const max = useMemo(() => Math.max(...series, 1), [series])
  const avg = useMemo(() => (series.length ? series.reduce((a, b) => a + b, 0) / series.length : 0), [series])
  const peak = useMemo(() => (series.length ? Math.max(...series) : 0), [series])
  const chartHeight = height - 24

  if (!series.length) {
    return (
      <View style={{ height, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.muted, fontSize: 13 }}>No consumption data</Text>
      </View>
    )
  }

  return (
    <View style={{ minHeight: height }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
        <View>
          <Text style={{ color: colors.muted2, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' }}>Peak</Text>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>{peak.toFixed(1)} kWh</Text>
        </View>
        <View style={{ alignItems: 'center' }}>
          <Text style={{ color: colors.muted2, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' }}>Avg / day</Text>
          <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '800' }}>{avg.toFixed(1)} kWh</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: colors.muted2, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' }}>Days</Text>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>{series.length}</Text>
        </View>
      </View>

      <View style={{ height: chartHeight, flexDirection: 'row', alignItems: 'flex-end' }}>
        <View style={{ width: 34, height: chartHeight, justifyContent: 'space-between', paddingBottom: 16 }}>
          {[1, 0.66, 0.33, 0].map((t) => (
            <Text key={t} style={{ color: colors.muted2, fontSize: 9, fontWeight: '600' }}>
              {Math.round(max * t)}
            </Text>
          ))}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flex: 1 }}
          contentContainerStyle={{ alignItems: 'flex-end', gap: 4, paddingRight: 12, minHeight: chartHeight }}
        >
          {series.map((v, i) => {
            const hot = v / max > 0.85
            return (
              <View key={i} style={{ alignItems: 'center', justifyContent: 'flex-end', height: chartHeight - 16 }}>
                <Bar pct={v / max} chartHeight={chartHeight - 20} delay={i < 12 ? i * 12 : 0} hot={hot} />
                {(i % 5 === 0 || i === series.length - 1) && (
                  <Text style={{ color: colors.muted2, fontSize: 8, marginTop: 4, width: 22, textAlign: 'center' }}>
                    {i + 1}
                  </Text>
                )}
              </View>
            )
          })}
        </ScrollView>
      </View>
    </View>
  )
}
