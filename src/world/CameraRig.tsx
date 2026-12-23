'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { PerspectiveCamera, Vector3 } from 'three'
import { CHAPTERS, clamp, damp, journey, mix, smooth, useWorld } from '@/lib/journey'
import { gapAfter, shots } from './shots'
import { edgeOf, focus, look as see, view } from './view'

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

type View = { at: Vector3, from: Vector3, far: number, lens: number, x: number, y: number, reach: number }

function viewOf(shot: Shot, aspect: number, lookX: number, lookY: number, into: View) {
  const [left, bottom, right, top] = shot.part
  const lens = shot.lens * Math.PI / 180
  const far = Math.max(shot.height / ((top - bottom) / 2), shot.width / ((right - left) / 2 * aspect)) / (2 * Math.tan(lens / 2))
  const around = (shot.around + lookX * 3.2) * Math.PI / 180
  const above = Math.max(1.5, shot.above - lookY * 1.8) * Math.PI / 180
  into.at.set(...shot.at)
  into.from.set(Math.sin(around) * Math.cos(above), Math.sin(above), Math.cos(around) * Math.cos(above)).multiplyScalar(far).add(into.at)
  into.far = far
  into.lens = shot.lens
  into.x = (left + right) / 2
  into.y = (bottom + top) / 2
  into.reach = Math.max(shot.width, shot.height) * 0.5 + 2.6
  return into
}

const empty = (): View => ({ at: new Vector3(), from: new Vector3(), far: 10, lens: 30, x: 0, y: 0, reach: 7 })

/** Low windows have little room above and below the pets, as on small laptops and phones that lie on their side. */
function shapeOf(width: number, height: number) {
  const aspect = width / height
  const isTall = aspect < 0.95
  return { aspect, isTall, isLow: !isTall && height <= 760 }
}

/** @param x and [y] move the middle of the picture to this place of the window, from -1 to 1. */
function aim(camera: PerspectiveCamera, at: Vector3, lens: number, aspect: number, x: number, y: number) {
  camera.lookAt(at)
  camera.fov = lens
  camera.aspect = aspect
  camera.near = 0.5
  camera.far = 120
  camera.updateProjectionMatrix()
  camera.projectionMatrix.elements[8] = -x
  camera.projectionMatrix.elements[9] = -y
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  camera.updateMatrixWorld()
}

const resting = new PerspectiveCamera()

/** Where the picture ends while a chapter rests, see [edgeOf]. */
export function edgeAtRest(chapter: number, side: number, z: number) {
  const { aspect, isTall, isLow } = shapeOf(view.width, view.height)
  const { at, from, lens, x, y } = viewOf(shots(chapter, 0, isTall, isLow), aspect, 0, 0, empty())
  resting.position.copy(from)
  aim(resting, at, lens, aspect, x, y)
  return edgeOf(resting, side, z)
}

export function CameraRig() {
  const look = useRef({ x: 0, y: 0, at: 0, opening: 0 })
  const views = useRef([empty(), empty()])
  const camera = useThree(state => state.camera) as PerspectiveCamera
  const calm = useWorld(state => state.calm)

  useFrame((state, step) => {
    const { size } = state
    const { aspect, isTall, isLow } = shapeOf(size.width, size.height)
    const last = CHAPTERS.length - 1
    const now = look.current
    now.x = damp(now.x, calm ? 0 : journey.pointer.x, 2.5, step)
    now.y = damp(now.y, calm ? 0 : journey.pointer.y, 2.5, step)

    const at = clamp(journey.at, 0, last)
    const from = Math.min(last - 1, Math.floor(at))
    const between = at - from
    // The camera walks past one set and then past the next one, and in between it goes over from walk to walk. So it
    // moves with every bit of scrolling, and never starts or stops. Whoever wants less motion gets a cut instead.
    const way = calm ? Math.round(between) : smooth(between)
    const [a, b] = views.current
    viewOf(shots(from, calm ? 0 : between, isTall, isLow), aspect, now.x, now.y, a)
    viewOf(shots(from + 1, calm ? 0 : between - 1, isTall, isLow), aspect, now.x, now.y, b)

    // On the way it steps back, so that both sets are in the picture. In a tall window that is further.
    const arc = calm ? 0 : Math.sin(between * Math.PI) ** 2
    camera.position.lerpVectors(a.from, b.from, way)
    focus.at.lerpVectors(a.at, b.at, way)
    const far = camera.position.distanceTo(focus.at)
    const back = clamp(gapAfter(from) / (Math.tan((a.lens + b.lens) * Math.PI / 720) * aspect * (a.far + b.far) / 2) - 1, 0.3, 1.15)
    camera.position.z += arc * far * back
    camera.position.y += arc * far * back * 0.3
    focus.reach = mix(a.reach, b.reach, way) + arc * 4

    // The page opens its eye close to the pets and then steps back.
    const open = calm ? 1 : 1 - (1 - journey.opening) ** 3
    if (open < 1) {
      camera.position.lerp(focus.at, 0.42 * (1 - open))
      camera.position.y += 0.5 * (1 - open)
    }
    focus.x = mix(a.x, b.x, way)
    // The end of the page pushes the world up, but not as fast as itself.
    focus.y = mix(a.y, b.y, way) + (calm ? 0 : journey.after * 0.9)
    aim(camera, focus.at, mix(a.lens, b.lens, way), aspect, focus.x, focus.y)
    Object.assign(view, { width: size.width, height: size.height, pixels: size.height * state.viewport.dpr / (2 * Math.tan(camera.fov * Math.PI / 360)) })
    see(camera)
  }, -1)
  return null
}
