'use client'
import { type ThreeEvent, useFrame } from '@react-three/fiber'
import gsap from 'gsap'
import { useMemo, useRef, useState } from 'react'
import type { Group } from 'three'
import { clamp, damp, isNear, journey, useWorld } from '@/lib/journey'
import { Roamers, type Shelf } from '@/pets/Roamers'
import { type Seat, Sitters } from '@/pets/Sitters'
import { Floor } from '../Floor'
import { Pane } from '../Pane'
import { originOf } from '../shots'
import { type App, colorOf, paintTaskbar, paintWindow } from '../windows'

type Place = { app: App, x: number, y: number, z: number, width: number, height: number, from: [number, number, number, number] }

/** Where the windows stand in the end, and from where they come: x, y, z and how far they are turned. */
const WINDOWS: Place[] = [
  { app: 'mail', x: -3.55, y: 1.12, z: -0.5, width: 2.3, height: 1.5, from: [-7, 1.5, 3.5, 1.1] },
  { app: 'notes', x: -1.45, y: 2.22, z: -0.95, width: 2.5, height: 1.75, from: [-3, 6.5, -5, -0.9] },
  { app: 'photos', x: 1.35, y: 1.55, z: -0.6, width: 2.7, height: 2.05, from: [2.5, -3.5, 4, 0.8] },
  { app: 'music', x: 3.85, y: 2.42, z: -0.95, width: 2.4, height: 1.15, from: [8, 5, -3, -1.3] },
]
const BAR_WIDE = 19
const BAR_HIGH = 0.62
/** Milliseconds until a closed window is back. */
const CLOSED = 4200

/** A desktop whose windows are the pets' playground. Closing one takes the ground from under whoever sits on it. */
export function DesktopSet() {
  const [closed, setClosed] = useState<App[]>([])
  const calm = useWorld(state => state.calm)
  const boxes = useRef<(Group | null)[]>([])
  const settled = useRef(0)
  const [isBuilt, setBuilt] = useState(false)
  const pictures = useMemo(() => ({
    ...Object.fromEntries(WINDOWS.map(it => [it.app, paintWindow(it.app, it.width, it.height)])),
    bar: paintTaskbar(BAR_WIDE, BAR_HIGH),
  }) as Record<App | 'bar', ReturnType<typeof paintWindow>>, [])

  const shelves = useMemo<Shelf[]>(() => !isBuilt ? [] : WINDOWS.filter(it => !closed.includes(it.app)).map(it => {
    const top = it.y + it.height / 2
    const lands = () => {
      const box = boxes.current[WINDOWS.indexOf(it)]
      if (box && !calm) gsap.fromTo(box.rotation, { x: 0.05 }, { x: 0, duration: 1.1, ease: 'elastic.out(1, 0.3)' })
    }
    // Under another window there isn't enough room for ears.
    const above = WINDOWS.filter(other => other !== it && !closed.includes(other.app)
      && other.y - other.height / 2 > top && Math.abs(other.x - it.x) < (other.width + it.width) / 2)
    return {
      left: it.x - it.width / 2 + 0.12, right: it.x + it.width / 2 - 0.12, y: top, z: it.z,
      air: Math.min(9, ...above.map(other => other.y - other.height / 2 - top)), onLand: lands,
    }
  }), [closed, isBuilt, calm])

  const seats = useMemo<Seat[]>(() => {
    const on = (app: App, x: number): Seat => {
      const it = WINDOWS.find(it => it.app === app)!
      return closed.includes(app) ? { x, y: 0, z: 0.75 } : { x, y: it.y + it.height / 2, z: it.z }
    }
    return [on('photos', 1.2), { x: -0.6, y: 0, z: 0.75, turn: -15 }, on('music', 3.9), { x: -2.6, y: 0, z: 0.75, turn: 30 }]
  }, [closed])

  const close = (app: App, index: number) => (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (closed.includes(app) || !isBuilt) return
    const box = boxes.current[index]!
    setClosed(now => [...now, app])
    gsap.to(box.scale, { x: 0, y: 0, z: 0, duration: 0.32, ease: 'back.in(1.6)' })
    gsap.to(box.scale, {
      x: 1, y: 1, z: 1, duration: 0.7, ease: 'back.out(1.5)', delay: CLOSED / 1000,
      onComplete: () => setClosed(now => now.filter(it => it !== app)),
    })
  }

  useFrame((_, step) => {
    if (!isNear(1)) return
    // They fly together while the camera is still on its way.
    const target = calm ? 1 : clamp((journey.at - 0.35) / 0.62)
    settled.current = damp(settled.current, target, 6, step)
    const done = settled.current > 0.985
    if (done !== isBuilt) setBuilt(done)
    WINDOWS.forEach((it, index) => {
      const box = boxes.current[index]
      if (!box) return
      const own = clamp(settled.current * 1.45 - index * 0.13)
      const left = (1 - own) ** 3
      box.position.set(it.x + (it.from[0] - it.x) * left, it.y + (it.from[1] - it.y) * left, it.z + (it.from[2] - it.z) * left)
      box.rotation.y = it.from[3] * left * 1.6
      box.rotation.z = it.from[3] * left * 0.5
    })
  })

  const point = (isOver: boolean) => (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    document.documentElement.classList.toggle('is-over-button', isOver)
  }

  return (
    <group position-x={originOf(1)}>
      {WINDOWS.map((it, index) => (
        <group key={it.app} ref={box => { boxes.current[index] = box }}>
          <Pane width={it.width} height={it.height} picture={pictures[it.app]} color={colorOf(it.app)} />
          <mesh visible={false} position={[it.width / 2 - 0.16, it.height / 2 - 0.12, 0.12]} onClick={close(it.app, index)}
            onPointerOver={point(true)} onPointerOut={point(false)}>
            <boxGeometry args={[0.42, 0.36, 0.1]} />
          </mesh>
        </group>
      ))}
      <Pane width={BAR_WIDE} height={BAR_HIGH} deep={1.1} picture={pictures.bar} color="#3a3272" position={[0, -BAR_HIGH / 2, 0.75]} corner={0.2} />
      {calm
        ? <Sitters chapter={1} origin={originOf(1)} seats={seats} size={1.12} />
        : <Roamers chapter={1} origin={originOf(1)} shelves={shelves} width={11.4} top={5.4} floorZ={0.75} size={1.12} first={0.6} gap={1500} />}
      <group position-y={-BAR_HIGH - 0.02}><Floor /></group>
    </group>
  )
}
