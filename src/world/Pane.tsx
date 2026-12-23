'use client'
import { type ThreeElements, useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { ExtrudeGeometry, MeshPhongMaterial, Shape, ShapeGeometry, type Texture } from 'three'
import { daylight } from './daylight'

export const DEEP = 0.2

function outline(width: number, height: number, corner: number) {
  const [x, y, r] = [width / 2, height / 2, corner]
  const shape = new Shape()
  shape.moveTo(-x + r, -y)
  shape.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
  shape.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false)
  shape.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
  shape.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
  return shape
}

/** A window as a solid thing: a thick pane with round edges and a picture on its front. At night the picture glows. */
export function Pane({ width, height, picture, color, corner = 0.16, deep = DEEP, glow = 0.85, ...rest }: {
  width: number, height: number, picture: Texture, color: string, corner?: number, deep?: number, glow?: number,
} & Omit<ThreeElements['group'], 'children'>) {
  const { body, front, face, side } = useMemo(() => {
    const round = 0.035
    const body = new ExtrudeGeometry(outline(width - round * 2, height - round * 2, corner), {
      depth: deep - round * 2, bevelSize: round, bevelThickness: round, bevelSegments: 5, curveSegments: 12,
    })
    body.translate(0, 0, -deep / 2 + round)
    const front = new ShapeGeometry(outline(width - round * 2, height - round * 2, corner), 12)
    const { position, uv } = front.attributes
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / (width - round * 2) + 0.5, position.getY(i) / (height - round * 2) + 0.5)
    const face = new MeshPhongMaterial({
      map: picture, emissiveMap: picture, emissive: '#ffffff', emissiveIntensity: 0, specular: '#222222', shininess: 60,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    })
    const side = new MeshPhongMaterial({ color, specular: '#444444', shininess: 60 })
    return { body, front, face, side }
  }, [width, height, picture, color, corner, deep])

  useFrame(() => { face.emissiveIntensity = daylight.stars * glow })
  return (
    <group {...rest}>
      <mesh geometry={body} material={side} castShadow receiveShadow />
      <mesh geometry={front} material={face} position-z={deep / 2 + 0.002} receiveShadow />
    </group>
  )
}
