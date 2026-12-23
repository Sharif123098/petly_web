'use client'
import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { ShadowMaterial } from 'three'
import { daylight } from './daylight'

/** A floor that nobody sees. It only carries shadows, and hides whatever is below it. */
export function Floor({ size = 40 }: { size?: number }) {
  const shade = useMemo(() => new ShadowMaterial({ transparent: true, opacity: 0.3 }), [])
  useFrame(() => {
    shade.color.copy(daylight.top).multiplyScalar(0.25)
    shade.opacity = 0.34 - daylight.stars * 0.02
  })
  return (
    <group rotation-x={-Math.PI / 2}>
      <mesh renderOrder={-5}><planeGeometry args={[size, size]} /><meshBasicMaterial colorWrite={false} /></mesh>
      <mesh material={shade} receiveShadow renderOrder={-4} position-z={0.002}><planeGeometry args={[size, size]} /></mesh>
    </group>
  )
}
