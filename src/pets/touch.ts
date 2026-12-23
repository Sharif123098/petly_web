// Turns what the mouse or a finger does into taps, strokes and drags, as PetTouchView does in the app.
import type { ThreeEvent } from '@react-three/fiber'
import { view } from '@/world/CameraRig'
import { Plane, Raycaster, Vector2, Vector3, type Camera } from 'three'

/** Milliseconds after which a hand that keeps still strokes the pet. */
const REST_MILLIS = 360
/** The hand has moved further than this, so it wants to carry or turn the pet. */
const SLOP = 6
/** A hand that strokes stays on the pet. After so many pet lengths it carries it along instead. */
const STROKES = 0.85

// The camera of the engine, see Figure.kt: places on a pet are measured in its picture.
const PICTURE_WIDTH = 1.45
const LOOK_HEIGHT = 0.5
const EYE_DISTANCE = 9.455
const EYE_FAR = Math.hypot(2.17 - LOOK_HEIGHT, EYE_DISTANCE)

/** What the hand does to a pet. Places are in the pet's picture, from 0 to 1. */
export type Hand = {
  /** Where the pet's feet are now, and how long it is. */
  place: () => { x: number, y: number, z: number, size: number }
  tap: () => void
  touch: (x: number, y: number) => void
  rest: () => void
  stroke: (x: number, y: number) => void
  letGo: () => void
  /** Without this the pet can't be carried, but maybe turned. */
  carry?: { pickUp: () => void, to: (x: number, y: number) => void, drop: () => void }
  turn?: { by: (pixelsX: number, pixelsY: number) => void, end: () => void }
}

const ray = new Raycaster()
const point = new Vector2()
const plane = new Plane(new Vector3(0, 0, 1))
const hit = new Vector3()

/** What is under the mouse at a certain depth of the world. */
export function pointAt(clientX: number, clientY: number, z: number, camera: Camera) {
  point.set(clientX / view.width * 2 - 1, 1 - clientY / view.height * 2)
  ray.setFromCamera(point, camera)
  plane.constant = -z
  return ray.ray.intersectPlane(plane, hit) ? hit : null
}

/** Set while a finger holds a pet, so that the page doesn't scroll away under it. */
export const holding = { is: false }

export function takeHand(event: ThreeEvent<PointerEvent>, hand: Hand) {
  if (event.button !== 0) return
  event.stopPropagation()
  const camera = event.camera
  const start = { x: event.clientX, y: event.clientY }
  let last = start
  let mode: 'stroke' | 'carry' | 'turn' | null = null
  let offset = { x: 0, y: 0 }

  const inPicture = (x: number, y: number): [number, number] => {
    const pet = hand.place()
    const at = pointAt(x, y, pet.z, camera)
    if (!at) return [0.5, 0.5]
    const across = (at.x - pet.x) / pet.size
    const up = (at.y - pet.y) / pet.size
    return [0.5 + across / PICTURE_WIDTH, 0.5 - (up - LOOK_HEIGHT) * EYE_DISTANCE / (PICTURE_WIDTH * EYE_FAR)]
  }

  hand.touch(...inPicture(start.x, start.y))
  holding.is = true
  const resting = window.setTimeout(() => {
    mode = 'stroke'
    hand.rest()
  }, REST_MILLIS)

  const move = (now: PointerEvent) => {
    const pet = hand.place()
    if (mode === 'stroke') {
      const at = pointAt(now.clientX, now.clientY, pet.z, camera)
      const isNear = at && Math.hypot(at.x - pet.x, at.y - pet.y - pet.size / 2) < pet.size * STROKES
      if (isNear || !hand.carry) return hand.stroke(...inPicture(now.clientX, now.clientY))
      hand.letGo()
      mode = null
    }
    if (mode === null && Math.hypot(now.clientX - start.x, now.clientY - start.y) > SLOP) {
      clearTimeout(resting)
      if (hand.carry) {
        // The pet comes along from where it is, and doesn't jump to the hand.
        const at = pointAt(now.clientX, now.clientY, pet.z, camera)
        offset = at ? { x: pet.x - at.x, y: pet.y - at.y } : offset
        mode = 'carry'
        hand.carry.pickUp()
        document.documentElement.classList.add('is-carrying')
      }
      else mode = 'turn'
    }
    if (mode === 'carry') {
      const at = pointAt(now.clientX, now.clientY, pet.z, camera)
      if (at) hand.carry!.to(at.x + offset.x, at.y + offset.y)
    }
    if (mode === 'turn') hand.turn?.by(now.clientX - last.x, now.clientY - last.y)
    last = { x: now.clientX, y: now.clientY }
  }
  const end = (now: PointerEvent) => {
    clearTimeout(resting)
    holding.is = false
    if (mode === 'carry') hand.carry!.drop()
    else if (mode === 'stroke') hand.letGo()
    else if (mode === 'turn') hand.turn?.end()
    else if (now.type === 'pointerup') hand.tap()
    document.documentElement.classList.remove('is-carrying')
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}
