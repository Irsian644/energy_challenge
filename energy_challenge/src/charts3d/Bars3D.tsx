import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber/native'
import * as THREE from 'three'
import { View, Text } from 'react-native'
import { ChartCanvas } from './ChartCanvas'
import { hexToNum } from './utils'

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function VerticalBarsScene({
  values,
  colors: barColors,
}: {
  values: number[]
  colors?: string[]
}) {
  const group = useRef<THREE.Group>(null)
  const meshRefs = useRef<(THREE.Mesh | null)[]>([])
  const targets = useMemo(() => {
    const max = Math.max(...values, 1)
    return values.map((v) => Math.max(0.08, v / max))
  }, [values])
  const scales = useRef(values.map(() => 0.02))

  useEffect(() => {
    scales.current = values.map(() => 0.02)
  }, [values])

  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y = Math.sin(performance.now() * 0.0004) * 0.12
    targets.forEach((t, i) => {
      scales.current[i] = lerp(scales.current[i], t, Math.min(1, delta * 4))
      const m = meshRefs.current[i]
      if (m) m.scale.y = Math.max(0.02, scales.current[i])
    })
  })

  const n = values.length
  const w = Math.min(0.55, 0.45)
  const step = w + 0.08
  const span = n * step

  return (
    <group ref={group} position={[-span / 2 + w / 2, -0.6, 0]}>
      {values.map((_, i) => {
        const col = barColors?.[i] ?? '#1FA89B'
        return (
          <mesh
            key={i}
            ref={(m) => {
              meshRefs.current[i] = m
            }}
            position={[i * step, 1.1, 0]}
            scale={[1, 0.02, 1]}
          >
            <boxGeometry args={[w, 2.2, w * 0.85]} />
            <meshStandardMaterial color={hexToNum(col)} emissive={hexToNum(col)} emissiveIntensity={0.35} />
          </mesh>
        )
      })}
    </group>
  )
}

export function VerticalBars3D({
  values,
  colors: barColors,
  height = 180,
}: {
  values: number[]
  colors?: string[]
  height?: number
}) {
  return (
    <ChartCanvas height={height} camera={{ position: [0, 1.6, 4.5], fov: 40 }}>
      <VerticalBarsScene values={values} colors={barColors} />
    </ChartCanvas>
  )
}

function HorizontalBarScene({ value, color, delay = 0 }: { value: number; color: string; delay?: number }) {
  const mesh = useRef<THREE.Mesh>(null)
  const target = Math.min(1, Math.max(0, value))
  const scale = useRef(0.02)
  const t0 = useRef(performance.now() + delay)

  useFrame((_, delta) => {
    if (performance.now() < t0.current) return
    scale.current = lerp(scale.current, target, Math.min(1, delta * 3.5))
    if (mesh.current) mesh.current.scale.x = Math.max(0.02, scale.current)
  })

  return (
    <mesh ref={mesh} position={[-1.35, 0, 0]} scale={[0.02, 1, 1]}>
      <boxGeometry args={[2.7, 0.42, 0.42]} />
      <meshStandardMaterial color={hexToNum(color)} emissive={hexToNum(color)} emissiveIntensity={0.4} />
    </mesh>
  )
}

export function HorizontalBar3D({
  value,
  color = '#1FA89B',
  delay = 0,
  height = 44,
}: {
  value: number
  color?: string
  delay?: number
  height?: number
}) {
  return (
    <ChartCanvas height={height} camera={{ position: [0, 0.5, 2.8], fov: 42 }}>
      <HorizontalBarScene value={value} color={color} delay={delay} />
    </ChartCanvas>
  )
}

function MultiHorizontalScene({
  items,
}: {
  items: { value: number; color: string }[]
}) {
  const meshRefs = useRef<(THREE.Mesh | null)[]>([])
  const scales = useRef(items.map(() => 0.02))
  const targets = items.map((it) => Math.min(1, Math.max(0, it.value)))

  useEffect(() => {
    scales.current = items.map(() => 0.02)
  }, [items])

  useFrame((_, delta) => {
    targets.forEach((t, i) => {
      scales.current[i] = lerp(scales.current[i], t, Math.min(1, delta * 3.2))
      const m = meshRefs.current[i]
      if (m) m.scale.x = Math.max(0.02, scales.current[i])
    })
  })

  const step = 0.55
  const startY = ((items.length - 1) * step) / 2

  return (
    <group>
      {items.map((it, i) => {
        const y = startY - i * step
        return (
          <mesh
            key={i}
            ref={(m) => {
              meshRefs.current[i] = m
            }}
            position={[-1.35, y, 0]}
            scale={[0.02, 1, 1]}
          >
            <boxGeometry args={[2.7, 0.36, 0.36]} />
            <meshStandardMaterial color={hexToNum(it.color)} emissive={hexToNum(it.color)} emissiveIntensity={0.38} />
          </mesh>
        )
      })}
    </group>
  )
}

export function MultiHorizontalBars3D({
  items,
  height,
}: {
  items: { value: number; color: string }[]
  height?: number
}) {
  const h = height ?? Math.max(80, items.length * 36 + 24)
  return (
    <ChartCanvas height={h} camera={{ position: [0, 0, 4.8], fov: 38 }}>
      <MultiHorizontalScene items={items} />
    </ChartCanvas>
  )
}

function SparkBarsScene({ values }: { values: number[] }) {
  const group = useRef<THREE.Group>(null)
  const meshRefs = useRef<(THREE.Mesh | null)[]>([])
  const max = Math.max(...values, 1)
  const targets = values.map((v) => Math.max(0.06, v / max))
  const scales = useRef(values.map(() => 0.02))

  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y = Math.sin(performance.now() * 0.0005) * 0.08
    targets.forEach((t, i) => {
      scales.current[i] = lerp(scales.current[i], t, Math.min(1, delta * 4.5))
      const m = meshRefs.current[i]
      if (m) m.scale.y = Math.max(0.02, scales.current[i])
    })
  })

  const n = values.length
  const w = 0.22
  const step = w + 0.06
  const span = n * step

  return (
    <group ref={group} position={[-span / 2 + w / 2, -0.5, 0]}>
      {values.map((v, i) => {
        const hot = v / max > 0.66
        const col = hot ? 0x0e8c7f : 0x9ed4cc
        return (
          <mesh
            key={i}
            ref={(m) => {
              meshRefs.current[i] = m
            }}
            position={[i * step, 0.9, 0]}
            scale={[1, 0.02, 1]}
          >
            <boxGeometry args={[w, 1.8, w * 0.7]} />
            <meshStandardMaterial color={col} emissive={col} emissiveIntensity={hot ? 0.5 : 0.25} />
          </mesh>
        )
      })}
    </group>
  )
}

export function SparkBars3D({ data, height = 64 }: { data: number[]; height?: number }) {
  return (
    <ChartCanvas height={height} camera={{ position: [0, 0.8, 3.2], fov: 42 }}>
      <SparkBarsScene values={data} />
    </ChartCanvas>
  )
}

/** One canvas with multiple labeled horizontal bars (regional risk, etc.) */
export function LabeledBars3D({
  rows,
  height,
}: {
  rows: { label: string; value: number; max: number; color: string; rightLabel?: string }[]
  height?: number
}) {
  const h = height ?? Math.max(120, rows.length * 52 + 16)
  const items = rows.map((r) => ({ value: r.value / Math.max(r.max, 1), color: r.color }))
  return (
    <View>
      <MultiHorizontalBars3D items={items} height={h} />
      {rows.map((r, i) => (
        <View key={r.label} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: i === 0 ? -h + 8 : 8, marginBottom: 4, paddingHorizontal: 2 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: '#1C2A24' }}>{r.label}</Text>
          <Text style={{ fontSize: 12, color: '#6B7B72' }}>{r.rightLabel ?? String(Math.round(r.value))}</Text>
        </View>
      ))}
    </View>
  )
}
