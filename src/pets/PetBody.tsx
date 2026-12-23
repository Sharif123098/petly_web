'use client'
import type { ThreeEvent } from '@react-three/fiber'
import type { Figure } from './figure'
import { takeHand, type Hand } from './touch'

/** How big the part of a pet is that can be touched: across, up and deep. */
const TOUCH = { cat: [0.95, 0.95, 0.6], dog: [0.95, 0.98, 0.6], rabbit: [0.8, 0.9, 0.6], guinea_pig: [0.9, 0.6, 0.6] } as const

/** A pet that can be touched. Bones have no surface for the mouse, so an unseen box stands in for them. */
export function PetBody({ figure, hand }: { figure: Figure, hand?: Hand }) {
  const [across, up, deep] = TOUCH[figure.kind]
  const over = (isOver: boolean) => (event: ThreeEvent<PointerEvent>) => {
    if (isOver && !figure.visible) return
    event.stopPropagation()
    document.documentElement.classList.toggle('is-over-pet', isOver)
  }
  if (process.env.NODE_ENV === 'development') ((window as unknown as { __pets?: Set<Figure> }).__pets ??= new Set()).add(figure)
  return (
    <primitive object={figure}>
      {hand && (
        <mesh visible={false} position={[0, up / 2, 0]} onPointerDown={event => figure.visible && takeHand(event, hand)}
          onPointerOver={over(true)} onPointerOut={over(false)}>
          <boxGeometry args={[across, up, deep]} />
        </mesh>
      )}
    </primitive>
  )
}
