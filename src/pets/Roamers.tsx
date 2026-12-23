'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Group } from 'three'
import { PetPage, sizeOf, type RoamingPet } from '@/engine/pet-engine.mjs'
import { damp, isNear, journey, useWorld } from '@/lib/journey'
import { edgeAtRest } from '@/world/CameraRig'
import { edgeOf, isSeen } from '@/world/view'
import { Figure } from './figure'
import { PETS } from './kinds'
import { PetBody } from './PetBody'
import { pointAt, type Hand } from './touch'

/** The engine thinks in pixels. So many of them are 1 in the world. */
const PIXELS = 100
const PICTURE_WIDTH = 1.45
/** The floor of the engine. Everything else is measured from there. */
const FLOOR = 4000

/**
 * They walk in as soon as the page is so near to their chapter. Then the camera has arrived, and both sides are equally
 * far. If the page stops a little further away, they come after so many milliseconds.
 */
const THERE = 0.08
const NEARLY_THERE = 0.3
const PATIENCE = 700
/**
 * How each of [PETS] comes in: from the left (-1) or the right (1), how far it goes from the middle to that side, and
 * after how many milliseconds. The big ones go first and further, so nobody has to walk around anybody.
 */
const ENTRANCES = [
  { side: -1, far: 0.27, wait: 0 }, { side: 1, far: 0.3, wait: 250 },
  { side: -1, far: 0.72, wait: 900 }, { side: 1, far: 0.7, wait: 1200 },
]
/** From its middle to the tip of its nose or tail, in lengths of the pet, with a little room to spare. */
const HALF_A_PET = 0.95

/** Something to stand on, measured from the middle of the floor. */
export type Shelf = { left: number, right: number, y: number, z: number, air?: number, onLand?: () => void }

type Walker = { pet: RoamingPet, figure: Figure, hand: Hand, scale: number, shelf: Shelf | null }

/**
 * Pets that walk about on their own. Their brains are the app's own, see /engine: the shelves are what windows and
 * buttons are for the pets of the app.
 */
export function Roamers({ chapter, origin, shelves, width, top, floorZ, size = 1, first = 0 }: {
  /** Where the middle of the floor is in the world. */
  chapter: number, origin: number, shelves: Shelf[], width: number, top: number, floorZ: number, size?: number,
  /** Milliseconds before the first one comes. */
  first?: number,
}) {
  const [walkers, setWalkers] = useState<Walker[]>([])
  const page = useMemo(() => new PetPage(), [])
  const box = useRef<Group>(null)
  const ready = useWorld(state => state.ready)
  const camera = useThree(state => state.camera)
  /** When they begin to come in, or null while nobody sees this place. */
  const begins = useRef<number | null>(null)

  useEffect(() => {
    page.setView(Math.round(width * PIXELS), Math.round(FLOOR - top * PIXELS), FLOOR)
    page.setLedges(shelves.flatMap(it => [
      Math.round((it.left + width / 2) * PIXELS), Math.round((it.right + width / 2) * PIXELS),
      Math.round(FLOOR - it.y * PIXELS), Math.round((it.air ?? 9) * PIXELS),
    ]))
    page.notice()
  }, [page, shelves, width, top])

  useEffect(() => {
    let isGone = false
    Promise.all(PETS.map(async who => {
      const figure = await Figure.of(who.kind)
      const scale = size * sizeOf(who.kind)
      const friends = PETS.filter(it => it.id !== who.id).map(it => it.id)
      const pet = page.add(who.id, who.kind, PICTURE_WIDTH * PIXELS * scale, friends)
      figure.scale.setScalar(scale)
      figure.visible = false
      figure.name = who.name
      const hand: Hand = {
        place: () => ({ x: origin + figure.position.x, y: figure.position.y, z: figure.position.z, size: scale }),
        tap: () => pet.tap(), touch: (x, y) => pet.touch(x, y), rest: () => pet.rest(),
        stroke: (x, y) => pet.stroke(x, y), letGo: () => pet.letGo(),
        carry: {
          pickUp: () => pet.pickUp(),
          to: (x, y) => pet.carry((x - origin + width / 2) * PIXELS, (top - y) * PIXELS),
          drop: () => pet.drop(),
        },
      }
      return { pet, figure, hand, scale, shelf: null }
    })).then(all => !isGone && setWalkers(all))
    return () => { isGone = true }
    // The pets stay the same when the window changes its size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page])

  useEffect(() => () => walkers.forEach(({ pet }) => pet.leave()), [walkers])

  /** Sends in everybody who isn't there: two from the left and two from the right, from where the picture ends. */
  const comeIn = (time: number) => {
    begins.current = Math.min(begins.current ?? Infinity, time + first + (isNear(chapter, THERE) ? 0 : PATIENCE))
    walkers.forEach(({ pet, scale }, index) => {
      const { side, far, wait } = ENTRANCES[index]
      if (pet.isShown || time < begins.current! + wait) return
      const rest = edgeAtRest(chapter, side, floorZ) - origin
      const now = edgeOf(camera, side, floorZ) - origin
      const from = side * (Math.max(side * rest, side * now) + HALF_A_PET * scale)
      const to = side * far * Math.min(width / 2, side * rest - scale / 2)
      pet.come((from + width / 2) * PIXELS, (to + width / 2) * PIXELS)
    })
  }

  useFrame((_, step) => {
    if (!box.current) return
    const shown = isSeen(chapter)
    box.current.visible = shown
    if (!shown) {
      // Next time they come in again.
      if (begins.current !== null) for (const { pet } of walkers) pet.leave()
      begins.current = null
      return
    }
    const time = performance.now()
    if (ready && isNear(chapter, NEARLY_THERE)) comeIn(time)
    if (journey.pointer.clientX >= 0) {
      const at = pointAt(journey.pointer.clientX, journey.pointer.clientY, floorZ, camera)
      if (at) page.lookTo((at.x - origin + width / 2) * PIXELS, (top - at.y) * PIXELS)
    }
    for (const walker of walkers) {
      const { pet, figure } = walker
      pet.move(time)
      const wasShown = figure.visible
      figure.visible = pet.isShown
      if (!pet.isShown) continue
      const x = pet.x / PIXELS - width / 2
      const y = pet.anchor === 'page' ? (FLOOR - pet.y) / PIXELS
        : pet.anchor === 'floor' ? -pet.y / PIXELS : top - pet.y / PIXELS
      const shelf = pet.anchor === 'page' ? nearest(shelves, x, y) : null
      if (shelf !== walker.shelf) {
        if (shelf && Math.abs(shelf.y - y) < 0.05) {
          shelf.onLand?.()
          walker.shelf = shelf
        }
        else if (!shelf) walker.shelf = null
      }
      // Whoever peeks over an edge stands behind it.
      const hidden = pet.hidden / PIXELS
      const deep = shelf ? shelf.z - Math.min(1, hidden * 4) * 0.62 : pet.anchor === 'floor' ? floorZ : figure.position.z
      figure.position.set(x, y - hidden, wasShown ? damp(figure.position.z, deep, 7, step) : deep)
      pet.draw(time)
      figure.pose(pet.bones, pet.root)
      figure.groom(step, camera)
    }
  })

  return <group ref={box}>{walkers.map(({ figure, hand }) => <PetBody key={figure.kind} figure={figure} hand={hand} />)}</group>
}

function nearest(shelves: Shelf[], x: number, y: number) {
  let best: Shelf | null = null
  for (const shelf of shelves) {
    if (x < shelf.left - 0.3 || x > shelf.right + 0.3) continue
    if (!best || Math.abs(shelf.y - y) < Math.abs(best.y - y)) best = shelf
  }
  return best
}
