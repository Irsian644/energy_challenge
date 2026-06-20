import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber/native'
import type * as THREE from 'three'
import { Text, View } from 'react-native'
import { bandColor, bandFor, colors } from '../theme'
import { ChartCanvas } from './ChartCanvas'
import { hexToNum } from './utils'

function RingArc({ target, color }: { target: number; color: string }) {
  const [arc, setArc] = useState(0.05)
  const group = useRef<THREE.Group>(null)

  useEffect(() => {
    setArc(0.05)
  }, [target])

  useFrame((_, delta) => {
    setArc((a) => {
      const next = a + (target - a) * Math.min(1, delta * 2.8)
      return Math.abs(next - target) < 0.002 ? target : next
    })
    if (group.current) group.current.rotation.z = Math.PI / 2
  })

  const sweep = Math.max(0.05, arc) * Math.PI * 2

  return (
    <group ref={group} rotation={[0.35, 0, 0]}>
      <mesh>
        <torusGeometry args={[0.95, 0.13, 24, 64, Math.PI * 2]} />
        <meshStandardMaterial color={0xe8efeb} emissive={0xdcefe7} emissiveIntensity={0.08} />
      </mesh>
      <mesh rotation={[0, 0, -Math.PI / 2]}>
        <torusGeometry args={[0.95, 0.16, 24, 64, sweep]} />
        <meshStandardMaterial color={hexToNum(color)} emissive={hexToNum(color)} emissiveIntensity={0.55} />
      </mesh>
    </group>
  )
}

export function RingGauge3D({ score, size = 120 }: { score: number; size?: number }) {
  const band = bandFor(score)
  const col = bandColor[band]
  const target = Math.min(1, Math.max(0, score / 100))
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <ChartCanvas height={size} width={size} camera={{ position: [0, 0, 3.2], fov: 42 }}>
        <RingArc target={target} color={col} />
      </ChartCanvas>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <Text style={{ color: colors.text, fontSize: size * 0.3, fontWeight: '700' }}>{Math.round(score)}</Text>
        <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1, fontWeight: '600' }}>RISK</Text>
      </View>
    </View>
  )
}

function DonutScene({ segments }: { segments: { value: number; color: string }[] }) {
  const group = useRef<THREE.Group>(null)
  const total = segments.reduce((s, x) => s + x.value, 0) || 1
  let angle = -Math.PI / 2

  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.25
  })

  return (
    <group ref={group} rotation={[0.5, 0, 0]}>
      {segments.map((seg, i) => {
        const theta = Math.max((seg.value / total) * Math.PI * 2, 0.02)
        const start = angle
        angle += theta
        return (
          <mesh key={i} rotation={[Math.PI / 2, start + theta / 2, 0]}>
            <torusGeometry args={[0.85, 0.2, 16, 48, theta]} />
            <meshStandardMaterial color={hexToNum(seg.color)} emissive={hexToNum(seg.color)} emissiveIntensity={0.35} />
          </mesh>
        )
      })}
    </group>
  )
}

export function Donut3D({
  segments,
  size = 120,
  centerTop,
  centerBottom,
}: {
  segments: { value: number; color: string }[]
  size?: number
  centerTop?: string
  centerBottom?: string
}) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <ChartCanvas height={size} width={size} camera={{ position: [0, 2.2, 3.4], fov: 40 }}>
        <DonutScene segments={segments} />
      </ChartCanvas>
      {(centerTop || centerBottom) && (
        <View style={{ position: 'absolute', alignItems: 'center' }}>
          {centerTop ? (
            <Text style={{ color: colors.text, fontSize: size * 0.22, fontWeight: '800' }}>{centerTop}</Text>
          ) : null}
          {centerBottom ? (
            <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '600', marginTop: 2 }}>{centerBottom}</Text>
          ) : null}
        </View>
      )}
    </View>
  )
}
