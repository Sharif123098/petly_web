'use client'
import { useWorld } from '@/lib/journey'
import { Roamers } from '@/pets/Roamers'
import { type Seat, Sitters } from '@/pets/Sitters'
import { Floor } from '../Floor'
import { FurryHeadline, shelvesOf } from '../FurryHeadline'
import { originOf } from '../shots'
import letters from '../letters.json'

const SCALE = 1.32
const LEFT = -letters.hero.width * SCALE / 2
const BOTTOM = 0.62
/** Room for the biggest pet on the highest letter. */
const TOP = 5.8
const SHELVES = shelvesOf('hero', LEFT, BOTTOM, SCALE, 0.02)
const SEATS: Seat[] = [
  { x: (SHELVES[3].left + SHELVES[3].right) / 2, y: SHELVES[3].y, z: 0.02, turn: -15 },
  { x: 1.7, y: 0, z: 1.8, turn: -20 }, { x: -2.3, y: 0, z: 1.8, turn: 25 }, { x: -1.2, y: 0, z: 1.8, turn: 30 },
]

/** The first thing that anybody sees: a headline of fur, and the pets that climb on it. */
export function HeroSet() {
  const calm = useWorld(state => state.calm)
  return (
    <group position-x={originOf(0)}>
      <FurryHeadline name="hero" chapter={0} origin={originOf(0)} left={LEFT} bottom={BOTTOM} scale={SCALE} color="#fffaf4" />
      {calm
        ? <Sitters chapter={0} origin={originOf(0)} seats={SEATS} size={1.3} />
        : <Roamers chapter={0} origin={originOf(0)} shelves={SHELVES} width={9.4} top={TOP} floorZ={1.8} size={1.3} first={1.2} gap={2000} />}
      <Floor />
    </group>
  )
}
