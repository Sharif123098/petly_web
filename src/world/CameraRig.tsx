'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { PerspectiveCamera, Vector3 } from 'three'
import { clamp, damp, ease, journey, mix, useWorld } from '@/lib/journey'

/**
 * What the camera shows in a chapter: a box in the world, and the part of the window that the box fills. The rest of
 * the window belongs to the words.
 */
export type Shot = {
  /** The middle of the box. */
  at: [number, number, number]
  width: number
  height: number
  /** Left, bottom, right and top of its part of the window, from -1 to 1. */
  part: [number, number, number, number]
  /** Degrees around it and above it. */
  around: number
  above: number
  lens: number
}

/** @param isLow there is little room above and below the pets, as on small laptops and phones that lie on their side. */
export type Shots = (chapter: number, local: number, isTall: boolean, isLow: boolean) => Shot

/** What everybody looks at now. The sun throws its shadows there. */
export const focus = { at: new Vector3(), reach: 7, x: 0, y: 0 }

/** How big the picture of the world is on the page. */
export const view = { width: 1, height: 1 }

type View = { at: Vector3, from: Vector3, lens: number, x: number, y: number, reach: number }

function viewOf(shot: Shot, aspect: number, lookX: number, lookY: number, into: View) {
  const [left, bottom, right, top] = shot.part
  const lens = shot.lens * Math.PI / 180
  const far = Math.max(shot.height / ((top - bottom) / 2), shot.width / ((right - left) / 2 * aspect)) / (2 * Math.tan(lens / 2))
  const around = (shot.around + lookX * 3.2) * Math.PI / 180
  const above = Math.max(1.5, shot.above - lookY * 1.8) * Math.PI / 180
  into.at.set(...shot.at)
  into.from.set(Math.sin(around) * Math.cos(above), Math.sin(above), Math.cos(around) * Math.cos(above)).multiplyScalar(far).add(into.at)
  into.lens = shot.lens
  into.x = (left + right) / 2
  into.y = (bottom + top) / 2
  into.reach = Math.max(shot.width, shot.height) * 0.5 + 2.6
  return into
}

const empty = (): View => ({ at: new Vector3(), from: new Vector3(), lens: 30, x: 0, y: 0, reach: 7 })

export function CameraRig({ shots }: { shots: Shots }) {
  const look = useRef({ x: 0, y: 0, at: 0, opening: 0 })
  const views = useRef([empty(), empty()])
  const camera = useThree(state => state.camera) as PerspectiveCamera
  const calm = useWorld(state => state.calm)

  useFrame((state, step) => {
    const { size } = state
    Object.assign(view, { width: size.width, height: size.height })
    const aspect = size.width / size.height
    const isTall = aspect < 0.95
    const isLow = !isTall && size.height <= 760
    const last = journey.local.length - 1
    const now = look.current
    now.x = damp(now.x, calm ? 0 : journey.pointer.x, 2.5, step)
    now.y = damp(now.y, calm ? 0 : journey.pointer.y, 2.5, step)

    const at = clamp(journey.at, 0, last)
    const from = Math.min(last - 1, Math.floor(at))
    // Whoever wants less motion gets a cut and no flight.
    const way = calm ? Math.round(at - from) : ease(at - from)
    const [a, b] = views.current
    viewOf(shots(from, journey.local[from], isTall, isLow), aspect, now.x, now.y, a)
    viewOf(shots(from + 1, journey.local[from + 1], isTall, isLow), aspect, now.x, now.y, b)

    const arc = Math.sin(way * Math.PI)
    camera.position.lerpVectors(a.from, b.from, way)
    camera.position.z += arc * 3.5
    camera.position.y += arc * 1.4
    focus.at.lerpVectors(a.at, b.at, way)
    focus.reach = mix(a.reach, b.reach, way)

    // The page opens its eye close to the pets and then steps back.
    const open = calm ? 1 : 1 - (1 - journey.opening) ** 3
    if (open < 1) {
      camera.position.lerp(focus.at, 0.42 * (1 - open))
      camera.position.y += 0.5 * (1 - open)
    }
    camera.lookAt(focus.at)
    camera.fov = mix(a.lens, b.lens, way)
    camera.aspect = aspect
    camera.near = 0.5
    camera.far = 120
    camera.updateProjectionMatrix()
    focus.x = mix(a.x, b.x, way)
    focus.y = mix(a.y, b.y, way)
    camera.projectionMatrix.elements[8] = -focus.x
    camera.projectionMatrix.elements[9] = -focus.y
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
  }, -1)
  return null
}
