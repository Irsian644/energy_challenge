import { Canvas } from '@react-three/fiber/native'
import type { ReactNode } from 'react'
import { View, type ViewStyle } from 'react-native'

export function ChartCanvas({
  children,
  height = 120,
  width,
  style,
  camera = { position: [0, 1.4, 4.2] as [number, number, number], fov: 42 },
  animate = true,
}: {
  children: ReactNode
  height?: number
  width?: number | `${number}%`
  style?: ViewStyle
  camera?: { position: [number, number, number]; fov: number }
  animate?: boolean
}) {
  return (
    <View style={[{ height, width: width ?? '100%' }, style]}>
      <Canvas
        camera={camera}
        frameloop={animate ? 'always' : 'demand'}
        gl={{ antialias: false, alpha: true, powerPreference: 'low-power' }}
        style={{ flex: 1, backgroundColor: 'transparent' }}
      >
        <ambientLight intensity={0.85} />
        <pointLight position={[5, 6, 5]} intensity={32} color={0x0b8b82} />
        {children}
      </Canvas>
    </View>
  )
}
