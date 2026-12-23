'use client'
import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, ExtrudeGeometry, Group, Mesh, ShapePath, Vector3, type BufferGeometry } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, journey, useWorld } from '@/lib/journey'
import { pointAt } from '@/pets/touch'
import type { Shelf } from '@/pets/Roamers'
import { furMaterial, furUniforms, groomShells, shellsOf } from './fur'
import letters from './letters.json'
import { StrokeField } from './stroke-field'
import { isSeen } from './view'

export type HeadlineName = keyof typeof letters
type Command = [string, ...number[]]

/** How thick the letters are, and how round their edges, for a capital that is 1 high. */
const DEEP = 0.16
const ROUND = 0.085
const FUR = 0.072

function geometryOf(path: Command[], scale: number): BufferGeometry {
  const outline = new ShapePath()
  let [x, y, startX, startY] = [0, 0, 0, 0]
  // Straight edges get points of their own, or the fur on them would lean over from one corner to the next.
  const straight = (toX: number, toY: number) => {
    const steps = Math.max(1, Math.round(Math.hypot(toX - x, toY - y) / 0.1))
    for (let step = 1; step <= steps; step++) outline.lineTo(x + (toX - x) * step / steps, y + (toY - y) * step / steps)
  }
  for (const [type, ...n] of path) {
    if (type === 'M') {
      outline.moveTo(n[0], n[1]);
      [startX, startY] = n
    }
    else if (type === 'L') straight(n[0], n[1])
    else if (type === 'Z') straight(startX, startY)
    else if (type === 'Q') outline.quadraticCurveTo(n[0], n[1], n[2], n[3])
    else if (type === 'C') outline.bezierCurveTo(n[0], n[1], n[2], n[3], n[4], n[5]);
    [x, y] = type === 'Z' ? [startX, startY] : n.slice(-2)
  }
  const solid = new ExtrudeGeometry(outline.toShapes(), {
    depth: DEEP, curveSegments: 7, bevelSegments: 3, bevelSize: ROUND, bevelThickness: ROUND, bevelOffset: -ROUND * 1.14,
  })
  solid.translate(0, 0, -DEEP / 2)
  solid.deleteAttribute('uv')
  solid.deleteAttribute('normal')
  // One smooth skin without seams, or the fur would part along every edge.
  const smooth = mergeVertices(solid, 2e-3)
  smooth.computeVertexNormals()
  smooth.scale(scale, scale, scale)
  return smooth
}

/** The part of a letter that somebody in front of it can see. Its fur is drawn many times, so the rest is left out. */
function frontOf({ index, attributes }: BufferGeometry) {
  const { normal } = attributes
  const front: number[] = []
  for (let i = 0; i < index!.count; i += 3) {
    const corners = [index!.getX(i), index!.getX(i + 1), index!.getX(i + 2)]
    if (corners.some(it => normal.getZ(it) > -0.35)) front.push(...corners)
  }
  return new BufferAttribute(new Uint16Array(front), 1)
}

/** Where pets can stand on a headline whose lower left corner is at [left] and [bottom]. */
export function shelvesOf(name: HeadlineName, left: number, bottom: number, scale: number, z: number): Shelf[] {
  const { ledges, lines, line } = letters[name]
  const base = bottom + (lines - 1) * line * scale
  return ledges.map(([from, to, top]) => ({
    left: left + from * scale, right: left + to * scale, y: base + (top + FUR * 0.45) * scale, z,
  }))
}

/**
 * A headline made of fur. Whoever moves the mouse over it strokes it.
 *
 * @param left where it begins, measured from its set.
 */
export function FurryHeadline({ name, chapter, origin, left, bottom, scale, color, tip }: {
  name: HeadlineName, chapter: number, origin: number, left: number, bottom: number, scale: number, color: string, tip?: string,
}) {
  const { letters: signs, lines, line, width } = letters[name]
  const camera = useThree(state => state.camera)
  const ready = useWorld(state => state.ready)
  const calm = useWorld(state => state.calm)
  const came = useRef(false)
  const jumps = useRef<gsap.core.Timeline | null>(null)

  const { field, uniforms, items, furs } = useMemo(() => {
    const field = new StrokeField(origin + left - scale * 0.3, bottom - scale * 0.5, (width + 0.6) * scale, (line * lines + 0.7) * scale)
    const look = {
      length: FUR * scale, density: 3.1, color, lay: new Vector3(0.25, -1.15, 0),
      field: { texture: field.texture, from: field.from, size: field.size },
    }
    const uniforms = furUniforms(look)
    uniforms.uRim.value = 0.5
    const skin = furMaterial(look, uniforms, false)
    const hairs = furMaterial(look, uniforms, true)
    // The words have to be read before anything else, so they are a little brighter than real fur.
    for (const material of [skin, hairs]) material.color.multiplyScalar(1.22)
    const items = signs.map(sign => {
      const geometry = geometryOf(sign.path as Command[], scale)
      const group = new Group()
      const base = new Mesh(geometry, skin)
      base.castShadow = base.receiveShadow = true
      const fur = new Mesh(shellsOf(geometry, frontOf(geometry)), hairs)
      fur.receiveShadow = true
      fur.frustumCulled = false
      group.add(base, fur)
      group.position.set(left + sign.x * scale, bottom + (sign.y + (lines - 1) * line) * scale, 0)
      return { group, fur, y: group.position.y }
    })
    return { field, uniforms, items, furs: items.map(it => it.fur) }
  }, [signs, lines, line, width, origin, left, bottom, scale, color])

  // The letters jump in like kittens: they crouch, leap and land softly. The first ones do that when the page opens,
  // and the others while somebody scrolls to them.
  useEffect(() => {
    if (!ready || calm || came.current) return
    items.forEach(({ group, y }) => {
      group.position.y = y - scale * 3.2
      group.scale.set(0.9, 1.2, 0.9)
    })
    const all = gsap.timeline({ paused: true })
    items.forEach(({ group, y }, index) => {
      all.add(gsap.timeline()
        .to(group.position, { y: y + scale * 0.42, duration: 0.55, ease: 'power3.out' })
        .to(group.position, { y, duration: 0.3, ease: 'power2.in' })
        .to(group.scale, { x: 1, y: 1.08, z: 1, duration: 0.5 }, 0)
        .to(group.scale, { x: 1.1, y: 0.82, z: 1.1, duration: 0.09, ease: 'power1.out' }, 0.83)
        .to(group.scale, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'elastic.out(1, 0.38)' }, 0.92), index * 0.055)
    })
    if (chapter) {
      jumps.current = all
      return
    }
    const watch = window.setInterval(() => {
      if (journey.opening < 0.12) return
      clearInterval(watch)
      came.current = true
      all.play()
    }, 60)
    return () => clearInterval(watch)
  }, [ready, calm, items, chapter, scale])

  useFrame((state, step) => {
    if (!isSeen(chapter)) return
    jumps.current?.progress(clamp((journey.at - chapter + 0.56) / 0.52))
    const { clientX, clientY } = journey.pointer
    const at = clientX < 0 ? null : pointAt(clientX, clientY, DEEP * scale / 2, camera)
    if (at) field.stroke(at.x, at.y, scale * 0.34)
    else field.leave()
    field.fade(step)
    uniforms.uTime.value = calm ? 0 : state.clock.elapsedTime
    groomShells(furs, uniforms, camera)
  })

  return <group>{items.map(({ group }, index) => <primitive key={index} object={group} />)}</group>
}
