import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber/native'
import * as THREE from 'three'
import { Pressable, View } from 'react-native'
import { ChartCanvas } from './ChartCanvas'
import { hexToNum } from './utils'

export interface PieSlice3D {
  key: string
  color: string
  pct: number
}

function PieScene({
  slices,
  selected,
}: {
  slices: PieSlice3D[]
  selected: string | null
}) {
  const group = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.35
  })

  let angle = 0
  const inner = 0.55
  const outer = 1.05
  return (
    <group ref={group} rotation={[0.42, 0, 0]} position={[0, -0.05, 0]}>
      {slices.map((seg) => {
        const theta = Math.max(seg.pct * Math.PI * 2, 0.02)
        const isSel = selected === seg.key
        const h = isSel ? 0.42 : 0.28
        const el = (
          <mesh key={seg.key} position={[0, h / 2, 0]}>
            <cylinderGeometry args={[outer, outer, h, 16, 1, false, angle, theta]} />
            <meshStandardMaterial
              color={hexToNum(seg.color)}
              emissive={hexToNum(seg.color)}
              emissiveIntensity={isSel ? 0.55 : selected && !isSel ? 0.08 : 0.28}
              transparent={!!selected && !isSel}
              opacity={selected && !isSel ? 0.45 : 1}
            />
          </mesh>
        )
        angle += theta
        return el
      })}
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[inner, inner, 0.34, 16]} />
        <meshStandardMaterial color={0xf4f8f6} emissive={0xdcefe7} emissiveIntensity={0.15} />
      </mesh>
    </group>
  )
}

export default function Pie3D({
  slices,
  selected,
  onSelect,
  size = 260,
}: {
  slices: PieSlice3D[]
  selected: string | null
  onSelect: (k: string) => void
  size?: number
}) {
  const normalized = useMemo(() => {
    const total = slices.reduce((s, x) => s + x.pct, 0) || 1
    return slices.map((s) => ({ ...s, pct: s.pct / total }))
  }, [slices])

  return (
    <View style={{ width: size, height: size, alignSelf: 'center' }}>
      <ChartCanvas height={size} width={size} camera={{ position: [0, 2.05, 3.05], fov: 34 }}>
        <PieScene slices={normalized} selected={selected} />
      </ChartCanvas>
      {normalized.map((seg, i) => {
        const mid = normalized.slice(0, i).reduce((s, x) => s + x.pct, 0) + seg.pct / 2
        const a = mid * Math.PI * 2 - Math.PI / 2
        const hitR = size * 0.34
        const cx = size / 2 + Math.cos(a) * hitR
        const cy = size / 2 + Math.sin(a) * hitR
        return (
          <Pressable
            key={`hit-${seg.key}`}
            onPress={() => onSelect(seg.key)}
            style={{ position: 'absolute', left: cx - 28, top: cy - 28, width: 56, height: 56, borderRadius: 28 }}
          />
        )
      })}
    </View>
  )
}
