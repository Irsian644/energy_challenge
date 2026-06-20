import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber/native'
import * as THREE from 'three'
import { band3d, bandFor } from '../theme'

export interface GridNode {
  pos: [number, number, number]
  color: number
  hot: boolean
  scale: number
}

function makeNodes(count: number, highCount: number, radius = 2.25): GridNode[] {
  const nodes: GridNode[] = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  const all = Array.from({ length: count }, (_, i) => i)
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor((((i + 1) * 9301 + 49297) % 233280) / 233280 * (i + 1))
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  const hot = new Set(all.slice(0, highCount))

  for (let i = 0; i < count; i++) {
    const y = 1 - (i / Math.max(count - 1, 1)) * 2
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    const theta = golden * i
    const pos: [number, number, number] = [
      Math.cos(theta) * r * radius,
      y * radius,
      Math.sin(theta) * r * radius,
    ]
    const isHot = hot.has(i)
    const score = isHot ? 60 + ((i * 17) % 40) : (i * 13) % 45
    nodes.push({
      pos,
      color: band3d[bandFor(score)],
      hot: isHot,
      scale: isHot ? 0.12 : 0.065,
    })
  }
  return nodes
}

function Network({ nodes }: { nodes: GridNode[] }) {
  const group = useRef<THREE.Group>(null)
  const hub = useRef<THREE.Mesh>(null)
  const hotRefs = useRef<(THREE.Mesh | null)[]>([])

  const segments = useMemo(() => {
    const positions: number[] = []
    nodes.forEach((n) => positions.push(0, 0, 0, ...n.pos))
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    const mat = new THREE.LineBasicMaterial({ color: 0x7b5cff, transparent: true, opacity: 0.2 })
    return new THREE.LineSegments(geo, mat)
  }, [nodes])

  useFrame((state, delta) => {
    if (group.current) {
      group.current.rotation.y += delta * 0.22
      group.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.15) * 0.14
    }
    if (hub.current) hub.current.rotation.y -= delta * 0.4
    const t = state.clock.elapsedTime
    hotRefs.current.forEach((m, i) => {
      if (!m) return
      m.scale.setScalar(1 + Math.sin(t * 2.5 + i) * 0.28)
    })
  })

  let hotIndex = 0
  return (
    <group ref={group}>
      <primitive object={segments} />
      <mesh ref={hub}>
        <icosahedronGeometry args={[0.58, 0]} />
        <meshStandardMaterial color={0x2fa89e} emissive={0x0b8b82} emissiveIntensity={1.4} wireframe />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.28, 12, 12]} />
        <meshStandardMaterial color={0xdcefe7} emissive={0x4fae7e} emissiveIntensity={1.1} />
      </mesh>
      {nodes.map((n, i) => {
        const ref = n.hot ? hotIndex++ : -1
        return (
          <mesh
            key={i}
            position={n.pos}
            ref={(m) => {
              if (n.hot && ref >= 0) hotRefs.current[ref] = m
            }}
          >
            <sphereGeometry args={[n.scale, 10, 10]} />
            <meshStandardMaterial color={n.color} emissive={n.color} emissiveIntensity={n.hot ? 1.4 : 0.6} />
          </mesh>
        )
      })}
    </group>
  )
}

export default function Grid3D({ total = 28, highCount = 8 }: { total?: number; highCount?: number }) {
  const nodes = useMemo(() => makeNodes(total, highCount), [total, highCount])
  return (
    <Canvas
      camera={{ position: [0, 0, 6.2], fov: 50 }}
      frameloop="always"
      gl={{ antialias: false, alpha: true, powerPreference: 'low-power' }}
      style={{ flex: 1, backgroundColor: 'transparent' }}
    >
      <ambientLight intensity={0.8} />
      <pointLight position={[5, 5, 5]} intensity={38} color={0x0b8b82} />
      <pointLight position={[-5, -3, 2]} intensity={30} color={0x9bb95f} />
      <Network nodes={nodes} />
    </Canvas>
  )
}
