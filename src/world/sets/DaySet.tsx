'use client'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Group } from 'three'
import { dayOf, DayPet, sizeOf } from '@/engine/pet-engine.mjs'
import { clamp, journey, useWorld } from '@/lib/journey'
import { Figure } from '@/pets/figure'
import { PETS } from '@/pets/kinds'
import { Pane } from '../Pane'
import { originOf } from '../shots'
import { isSeen } from '../view'
import { type App, colorOf, paintWindow } from '../windows'

const PIXELS = 100
const PICTURE_WIDTH = 1.45
const SIZE = 1.18

/** Each pet has a window of its own: the middle of its upper edge, and how big it is. */
const PLACES: { app: App, x: number, y: number, z: number, width: number, height: number, side: number }[] = [
  { app: 'music', x: -1.42, y: 3.0, z: -0.5, width: 2.55, height: 1.02, side: 1 },
  { app: 'chat', x: 1.5, y: 2.62, z: -0.2, width: 2.55, height: 1.3, side: -1 },
  { app: 'photos', x: -1.5, y: 0.98, z: 0.3, width: 2.3, height: 0.98, side: 1 },
  { app: 'mail', x: 1.35, y: 0.62, z: 0.5, width: 2.4, height: 0.62, side: -1 },
]

/** From where the windows come: x, y and z, for those on the left and those on the right. */
const FROM = [[-1.5, 1.2, -6], [5, 0.6, -3]]

type Sleeper = { day: DayPet, figure: Figure, parts: [doing: string, until: number][] }

/** Four pets that show what they do at the hour that the page has. */
export function DaySet() {
  const [sleepers, setSleepers] = useState<Sleeper[]>([])
  const box = useRef<Group>(null)
  const panes = useRef<(Group | null)[]>([])
  const calm = useWorld(state => state.calm)
  const pictures = useMemo(() => PLACES.map(it => paintWindow(it.app, it.width, it.height)), [])

  useEffect(() => {
    let isGone = false
    Promise.all(PETS.map(async ({ id, kind }, index) => {
      const figure = await Figure.of(kind)
      const scale = SIZE * sizeOf(kind) ** 0.7
      figure.scale.setScalar(scale)
      const place = PLACES[index]
      const day = new DayPet(kind, scale * PICTURE_WIDTH * PIXELS, Math.round((place.width - 0.2) * PIXELS), place.side)
      return { day, figure, parts: dayOf(id, kind) as [string, number][] }
    })).then(all => !isGone && setSleepers(all))
    return () => { isGone = true }
  }, [])

  useFrame(({ camera }, step) => {
    const near = isSeen(4)
    if (box.current) box.current.visible = near
    if (!near) return
    // Each window brings its pet along.
    const settled = calm ? 1 : clamp((journey.at - 3.3) / 0.6)
    panes.current.forEach((pane, index) => {
      const left = (1 - clamp(settled * 1.4 - index * 0.13)) ** 3
      const [x, y, z] = FROM[index % 2]
      pane?.position.set(x * left, y * left, z * left)
    })
    const time = performance.now()
    const minute = (journey.hour % 24 + 24) % 24 * 60
    sleepers.forEach(({ day, figure, parts }, index) => {
      const place = PLACES[index]
      const [doing] = parts.find(([, until]) => until > minute) ?? parts[parts.length - 1]
      day.live(calm && doing !== 'asleep' ? 'resting' : doing)
      day.move(time)
      day.draw(time)
      figure.position.set(place.x + day.x / PIXELS - (place.width - 0.2) / 2, place.y, place.z)
      figure.pose(day.bones, day.root)
      figure.groom(step, camera)
    })
  })

  return (
    <group ref={box} position-x={originOf(4)}>
      {PLACES.map((it, index) => (
        <group key={it.app} ref={pane => { panes.current[index] = pane }}>
          <Pane position={[it.x, it.y - it.height / 2, it.z]} width={it.width} height={it.height} deep={0.62}
            picture={pictures[index]} color={colorOf(it.app)} glow={0.75} />
          {sleepers[index] && <primitive object={sleepers[index].figure} />}
        </group>
      ))}
    </group>
  )
}
