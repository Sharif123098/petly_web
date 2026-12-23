'use client'
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type { Group } from 'three'
import { PetDuo, sizeOf, type StagePet } from '@/engine/pet-engine.mjs'
import { isNear, useWorld } from '@/lib/journey'
import { NAMES, PAIRS, useStage } from '@/lib/stage'
import { Figure } from '@/pets/figure'
import { Floor } from '../Floor'
import { originOf } from '../shots'
import { isSeen } from '../view'

const PIXELS = 100
const PICTURE_WIDTH = 1.45
const WIDTH = 7.6

type Actor = { pet: StagePet, figure: Figure }

/** A stage in the evening sun, where two pets do whatever they are asked to. */
export function TogetherSet() {
  const [cast, setCast] = useState<{ duo: PetDuo, actors: Actor[] } | null>(null)
  const box = useRef<Group>(null)
  const greeted = useRef(false)
  const pair = useStage(state => state.pair)
  const asked = useStage(state => state.asked)
  const calm = useWorld(state => state.calm)

  useEffect(() => {
    let duo: PetDuo | null = null
    let isGone = false
    const { kinds } = PAIRS[pair]
    Promise.all(kinds.map((kind, index) => Figure.of(kind, { isClose: true, coat: index && kinds[0] === kinds[1] ? 'moon' : 'natural' }))).then(figures => {
      if (isGone) return
      // Small pets may be a little bigger here, or they would get lost on the stage.
      const biggest = Math.max(...kinds.map(sizeOf))
      const unit = 1.75 / Math.max(0.8, biggest)
      const [a, b] = kinds.map(kind => unit * sizeOf(kind))
      duo = new PetDuo(kinds[0], a * PICTURE_WIDTH * PIXELS, kinds[1], b * PICTURE_WIDTH * PIXELS, WIDTH * PIXELS, 0)
      const tell = useStage.getState().tell
      duo.onPlay = playing => tell({ playing })
      tell({ unable: NAMES.filter(name => !duo!.can(name)), playing: '' })
      figures[0].scale.setScalar(a)
      figures[1].scale.setScalar(b)
      greeted.current = false
      setCast({ duo, actors: [{ pet: duo.left, figure: figures[0] }, { pet: duo.right, figure: figures[1] }] })
    })
    return () => {
      isGone = true
      duo?.destroy()
    }
  }, [pair])

  useEffect(() => {
    if (!asked || !cast) return
    greeted.current = true
    cast.duo.play(useStage.getState().wanted)
  }, [asked, cast])

  useFrame(({ camera }, step) => {
    const near = isSeen(3)
    if (box.current) box.current.visible = near
    if (!near || !cast) return
    // They say hello by themselves as soon as somebody sees them.
    if (!greeted.current && !calm && isNear(3, 0.3)) {
      greeted.current = true
      cast.duo.play('high_five')
    }
    const time = performance.now()
    cast.actors.forEach(({ pet, figure }, index) => {
      pet.move(time)
      pet.draw(time)
      figure.position.set(pet.x / PIXELS - WIDTH / 2, -pet.y / PIXELS, index * 0.02)
      figure.pose(pet.bones, pet.root)
      figure.groom(step, camera)
    })
  })

  return (
    <group ref={box} position-x={originOf(3)}>
      {cast?.actors.map(({ figure }) => <primitive key={figure.uuid} object={figure} />)}
      <Floor />
    </group>
  )
}
