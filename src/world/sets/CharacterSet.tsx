'use client'
import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CircleGeometry, type Group, Mesh, Vector3 } from 'three'
import { HomePet, natureOf, sizeOf } from '@/engine/pet-engine.mjs'
import { journey, useWorld } from '@/lib/journey'
import { SHAPE, useRoom } from '@/lib/room'
import { Figure } from '@/pets/figure'
import { PETS, type Kind } from '@/pets/kinds'
import { PetBody } from '@/pets/PetBody'
import { pointAt, type Hand } from '@/pets/touch'
import { furMaterial, furUniforms, groomShells, shellsOf } from '../fur'
import { originOf } from '../shots'
import { isSeen } from '../view'

const DEGREES_PER_PIXEL = 0.7
const MOST_TILT = 32
/** How far behind the first pet the last one stands. */
const DEEP = 3.4
const SIZE = 1.5

type Star = { kind: Kind, home: HomePet, figure: Figure, scale: number, turn: number, tilt: number, speed: number, held: boolean, hand: Hand }

/** Four pets in a circle. The one that somebody has chosen comes to the front and shows its character. */
export function CharacterSet() {
  const [stars, setStars] = useState<Star[]>([])
  const calm = useWorld(state => state.calm)
  const { kind, pets, decided } = useRoom()
  const camera = useThree(state => state.camera)
  const circle = useRef({ at: 0 })
  const box = useRef<Group>(null)
  const active = useRef(false)

  useEffect(() => {
    let isGone = false
    useRoom.getState().meet(Object.fromEntries(PETS.map(it =>
      [it.kind, [...natureOf(it.kind).map(value => Math.round(value * 100)), 50]])) as Record<Kind, number[]>)
    Promise.all(PETS.map(async ({ kind }) => {
      const figure = await Figure.of(kind, { isClose: true })
      const home = new HomePet(kind, 0.8)
      const scale = SIZE * sizeOf(kind) ** 0.55
      figure.scale.setScalar(scale)
      const star: Star = { kind, home, figure, scale, turn: 0, tilt: 0, speed: 0, held: false, hand: null! }
      star.hand = {
        place: () => ({ x: originOf(2) + figure.position.x, y: figure.position.y, z: figure.position.z, size: scale }),
        tap: () => {
          if (useRoom.getState().kind !== kind) return useRoom.getState().choose(kind)
          // Whoever is petted wants to see who that is, so it turns its face to the front.
          star.turn -= Math.round(star.turn / 360) * 360
          if (Math.abs(star.turn) > 40) gsap.to(star, { turn: Math.sign(star.turn) * 30, duration: 0.5, ease: 'power2.out' })
          home.tap()
        },
        touch: (x, y) => home.touch(x, y), rest: () => home.rest(), stroke: (x, y) => home.stroke(x, y), letGo: () => home.letGo(),
        turn: {
          by: (x, y) => {
            star.held = true
            star.speed = x * DEGREES_PER_PIXEL
            star.turn += star.speed
            star.tilt = Math.min(MOST_TILT, Math.max(0, star.tilt + y * 0.25))
          },
          end: () => { star.held = false },
        },
      }
      return star
    })).then(all => !isGone && setStars(all))
    return () => { isGone = true }
  }, [])

  const chosen = PETS.findIndex(it => it.kind === kind)
  useEffect(() => {
    // The short way round.
    const from = circle.current.at
    const to = from + ((chosen - from) % 4 + 6) % 4 - 2
    if (calm) circle.current.at = to
    else gsap.to(circle.current, { at: to, duration: 1.25, ease: 'power3.inOut', overwrite: true })
  }, [chosen, calm])

  useEffect(() => {
    for (const { figure, home, kind } of stars) {
      figure.wear(pets[kind].coat)
      home.setWeight(pets[kind].values[SHAPE] / 50 - 1)
    }
  }, [stars, pets])

  // It answers once somebody has decided, and not to everything on the way there.
  useEffect(() => {
    if (!decided) return
    const star = stars.find(it => it.kind === useRoom.getState().kind)
    const [lively, brave, social, curious] = useRoom.getState().pets[useRoom.getState().kind].values.map(value => value / 100)
    star?.home.become(lively, brave, social, curious)
  }, [decided, stars])

  const rug = useMemo(() => {
    const look = { length: 0.17, density: 1.9, color: '#f1dfd0', lay: new Vector3(0.5, 0, 0.9), streak: new Vector3(1, 1, 0.35), root: 0.5, tuft: 0.14, start: 0.02 }
    const uniforms = furUniforms(look)
    const geometry = new CircleGeometry(1.12, 96).rotateX(-Math.PI / 2)
    const skin = furMaterial(look, uniforms, false)
    const hairs = furMaterial(look, uniforms, true)
    const base = new Mesh(geometry, skin)
    const fur = new Mesh(shellsOf(geometry), hairs)
    base.receiveShadow = fur.receiveShadow = true
    fur.renderOrder = -2
    return { base, fur, uniforms, materials: [skin, hairs] }
  }, [])
  const coat = pets[kind].coat
  useEffect(() => {
    const color = { natural: '#f1dfd0', rose: '#f6b9c8', gold: '#f7c651', moon: '#bccdf0', midnight: '#7d74bd' }[coat]
    for (const material of rug.materials) gsap.to(material.color, { ...rgbOf(color), duration: calm ? 0 : 1.2 })
  }, [coat, rug, calm])

  useFrame((_, step) => {
    const near = isSeen(2)
    if (box.current) box.current.visible = near
    if (near !== active.current) {
      active.current = near
      for (const { home } of stars) if (near && !calm) home.start(); else home.pause()
    }
    if (!near) return
    groomShells([rug.fur], rug.uniforms, camera)
    const time = performance.now()
    const { clientX, clientY } = journey.pointer
    stars.forEach((star, index) => {
      // The circle turns a little with the page.
      const angle = (index - circle.current.at - (calm ? 0 : journey.at - 2) * 0.32) * Math.PI / 2
      const front = (Math.cos(angle) + 1) / 2
      star.figure.position.set(Math.sin(angle) * 1.22 + (1 - front) ** 2 * 0.6, 0, (front - 1) * DEEP)
      star.figure.scale.setScalar(star.scale * (0.62 + 0.38 * front))
      if (!star.held) {
        // It keeps spinning for a moment, but doesn't stay tilted.
        star.turn += star.speed
        star.speed *= Math.exp(-3.4 * step)
        if (Math.abs(star.speed) < 0.02) star.speed = 0
        star.tilt *= Math.exp(-6 * step)
      }
      const at = clientX < 0 ? null : pointAt(clientX, clientY, star.figure.position.z + 0.8, camera)
      if (at && !star.held) {
        const across = (at.x - originOf(2) - star.figure.position.x) / star.scale
        const up = at.y / star.scale - 0.6
        if (Math.hypot(across, up) < 5) star.home.lookTo(across, up)
      }
      star.home.draw(time, star.turn - Math.sin(angle) * 24, star.tilt)
      star.figure.pose(star.home.bones, star.home.root)
      star.figure.groom(step, camera)
    })
  })

  return (
    <group ref={box} position-x={originOf(2)}>
      <primitive object={rug.base} position-y={0.012} />
      <primitive object={rug.fur} position-y={0.012} />
      {stars.map(({ kind, figure, hand }) => <PetBody key={kind} figure={figure} hand={hand} />)}
    </group>
  )
}

function rgbOf(hex: string) {
  const linear = (part: number) => ((part / 255 + 0.055) / 1.055) ** 2.4
  const color = parseInt(hex.slice(1), 16)
  return { r: linear(color >> 16), g: linear(color >> 8 & 255), b: linear(color & 255) }
}
