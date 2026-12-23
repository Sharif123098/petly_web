'use client'
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type { Group } from 'three'
import { HomePet, sizeOf } from '@/engine/pet-engine.mjs'
import { isSeen } from '@/world/view'
import { Figure } from './figure'
import { PETS } from './kinds'
import { PetBody } from './PetBody'
import type { Hand } from './touch'

/** Where a pet sits, measured from the middle of the floor, and how many degrees it is turned. */
export type Seat = { x: number, y: number, z: number, turn?: number }

type Sitter = { home: HomePet, figure: Figure, hand: Hand }

/**
 * For people who asked their computer for less motion: the pets keep their seats instead of walking about, and
 * only answer whoever touches them. The seats are in the order of [PETS].
 */
export function Sitters({ chapter, origin, seats, size = 1 }: { chapter: number, origin: number, seats: Seat[], size?: number }) {
  const [sitters, setSitters] = useState<Sitter[]>([])
  const box = useRef<Group>(null)

  useEffect(() => {
    let isGone = false
    Promise.all(PETS.map(async ({ kind, name }) => {
      const figure = await Figure.of(kind)
      const home = new HomePet(kind, 0.8)
      const scale = size * sizeOf(kind)
      figure.name = name
      figure.scale.setScalar(scale)
      const hand: Hand = {
        place: () => ({ x: origin + figure.position.x, y: figure.position.y, z: figure.position.z, size: scale }),
        tap: () => home.tap(), touch: (x, y) => home.touch(x, y), rest: () => home.rest(),
        stroke: (x, y) => home.stroke(x, y), letGo: () => home.letGo(),
      }
      return { home, figure, hand }
    })).then(all => !isGone && setSitters(all))
    return () => { isGone = true }
  }, [origin, size])

  useFrame(({ camera }, step) => {
    const shown = isSeen(chapter)
    if (box.current) box.current.visible = shown
    if (!shown) return
    const time = performance.now()
    sitters.forEach(({ home, figure }, index) => {
      const { x, y, z, turn = 0 } = seats[index]
      figure.position.set(x, y, z)
      home.draw(time, turn, 0)
      figure.pose(home.bones, home.root)
      figure.groom(step, camera)
    })
  })

  return <group ref={box}>{sitters.map(({ figure, hand }) => <PetBody key={figure.kind} figure={figure} hand={hand} />)}</group>
}
