import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber/native'
import * as THREE from 'three'
import { band3d, bandFor } from './theme'

export interface GridNode {
  pos: [number, number, number]
  color: number
  hot: boolean
  scale: number
}

// Distribute N points evenly on a sphere (Fibonacci sphere).
function makeNodes(count: number, highCount: number, radius = 2.25): GridNode[] {
  const nodes: GridNode[] = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  // Decide which indices are high-risk hotspots.
  const hotSet = new Set<number>()
  for (let i = 0; i < count; i++) hotSet.add(i)
  const all = Array.from(hotSet)
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  const hot = new Set(all.slice(0, highCount))

  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const theta = golden * i
    const pos: [number, number, number] = [
      Math.cos(theta) * r * radius,
      y * radius,
      Math.sin(theta) * r * radius,
    ]
    const isHot = hot.has(i)
    const score = isHot ? 60 + Math.random() * 40 : Math.random() * 45
    nodes.push({
      pos,
      color: band3d[bandFor(score)],
      hot: isHot,
      scale: isHot ? 0.13 : 0.07,
    })
  }
  return nodes
}

function Network({ nodes }: { nodes: GridNode[] }) {
  const group = useRef<THREE.Group>(null)
  const hub = useRef<THREE.Mesh>(null)
  const hotRefs = useRef<(THREE.Mesh | null)[]>([])

  // Connection lines from the hub to every node (energy flow).
  const segments = useMemo(() => {
    const positions: number[] = []
    nodes.forEach((n) => positions.push(0, 0, 0, ...n.pos))
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    const mat = new THREE.LineBasicMaterial({
      color: 0x7b5cff,
      transparent: true,
      opacity: 0.22,
    })
    return new THREE.LineSegments(geo, mat)
  }, [nodes])

  useFrame((state, delta) => {
    if (group.current) {
      group.current.rotation.y += delta * 0.28
      group.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.18) * 0.18
    }
    if (hub.current) hub.current.rotation.y -= delta * 0.5
    const t = state.clock.elapsedTime
    hotRefs.current.forEach((m, i) => {
      if (!m) return
      const s = 1 + Math.sin(t * 3 + i) * 0.35
      m.scale.setScalar(s)
    })
  })

  let hotIndex = 0
  return (
    <group ref={group}>
      <primitive object={segments} />

      {/* Glowing grid hub */}
      <mesh ref={hub}>
        <icosahedronGeometry args={[0.62, 1]} />
        <meshStandardMaterial
          color={0x2fa89e}
          emissive={0x0b8b82}
          emissiveIntensity={1.6}
          wireframe
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.3, 24, 24]} />
        <meshStandardMaterial color={0xdcefe7} emissive={0x4fae7e} emissiveIntensity={1.3} />
      </mesh>

      {/* Customer / transformer nodes */}
      {nodes.map((n, i) => {
        const ref = n.hot ? (hotIndex++, hotRefs.current.length) : -1
        return (
          <mesh
            key={i}
            position={n.pos}
            ref={(m) => {
              if (n.hot) hotRefs.current[ref] = m
            }}
          >
            <sphereGeometry args={[n.scale, 16, 16]} />
            <meshStandardMaterial
              color={n.color}
              emissive={n.color}
              emissiveIntensity={n.hot ? 1.6 : 0.7}
            />
          </mesh>
        )
      })}
    </group>
  )
}

export default function Grid3D({
  total = 46,
  highCount = 10,
}: {
  total?: number
  highCount?: number
}) {
  const nodes = useMemo(() => makeNodes(total, highCount), [total, highCount])
  return (
    <Canvas
      camera={{ position: [0, 0, 6.2], fov: 50 }}
      gl={{ antialias: true }}
      style={{ flex: 1, backgroundColor: 'transparent' }}
    >
      <ambientLight intensity={0.85} />
      <pointLight position={[5, 5, 5]} intensity={45} color={0x0b8b82} />
      <pointLight position={[-5, -3, 2]} intensity={38} color={0x9bb95f} />
      <pointLight position={[0, 0, 0]} intensity={10} color={0x2fa89e} />
      <Network nodes={nodes} />
    </Canvas>
  )
}
