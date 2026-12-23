'use client'
import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { BufferAttribute, BufferGeometry, ShadowMaterial } from 'three'
import { daylight } from './daylight'

/** The height of the floor along the way. It is lower under the desktop, because pets walk on the taskbar there. */
const HEIGHTS = [[-40, 0], [7.1, 0], [7.4, -0.64], [24.6, -0.64], [24.9, 0], [104, 0]]
const DEEP = 20

/** One floor under all sets that nobody sees. It only carries shadows, and hides whatever is below it. */
export function Floor() {
  const { ground, shade } = useMemo(() => {
    const corners = HEIGHTS.flatMap(([x, y]) => [x, y, -DEEP, x, y, DEEP])
    const index = HEIGHTS.slice(1).flatMap((_, i) => [0, 1, 3, 0, 3, 2].map(it => it + i * 2))
    const ground = new BufferGeometry()
      .setAttribute('position', new BufferAttribute(new Float32Array(corners), 3))
      .setAttribute('normal', new BufferAttribute(new Float32Array(HEIGHTS.flatMap(() => [0, 1, 0, 0, 1, 0])), 3))
      .setIndex(index)
    return { ground, shade: new ShadowMaterial({ transparent: true, opacity: 0.2 }) }
  }, [])
  useFrame(() => {
    shade.color.copy(daylight.top).multiplyScalar(0.25)
    shade.opacity = 0.2 - daylight.stars * 0.01
  })
  return (
    <>
      <mesh geometry={ground} renderOrder={-5}><meshBasicMaterial colorWrite={false} /></mesh>
      <mesh geometry={ground} material={shade} receiveShadow renderOrder={-4} position-y={0.002} />
    </>
  )
}
