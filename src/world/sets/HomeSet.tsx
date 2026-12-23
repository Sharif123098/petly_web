'use client'
import { useWorld } from '@/lib/journey'
import { Roamers } from '@/pets/Roamers'
import { type Seat, Sitters } from '@/pets/Sitters'
import { Floor } from '../Floor'
import { FurryHeadline, shelvesOf } from '../FurryHeadline'
import letters from '../letters.json'
import { originOf } from '../shots'

const SCALE = 1.32
const LEFT = -letters.home.width * SCALE / 2
const BOTTOM = 0.16
const TOP = 5.4
const SHELVES = shelvesOf('home', LEFT, BOTTOM, SCALE, 0.02)
const SEATS: Seat[] = [
  { x: (SHELVES[3].left + SHELVES[3].right) / 2, y: SHELVES[3].y, z: 0.02, turn: -15 },
  { x: 1.5, y: 0, z: 1.6, turn: -20 }, { x: -2.4, y: 0, z: 1.6, turn: 25 }, { x: -1.3, y: 0, z: 1.6, turn: 30 },
]

/** The next morning. Everybody is up and wants to come along. */
export function HomeSet() {
  const calm = useWorld(state => state.calm)
  return (
    <group position-x={originOf(5)}>
      <FurryHeadline name="home" chapter={5} origin={originOf(5)} left={LEFT} bottom={BOTTOM} scale={SCALE} color="#ffd07a" />
      {calm
        ? <Sitters chapter={5} origin={originOf(5)} seats={SEATS} size={1.3} />
        : <Roamers chapter={5} origin={originOf(5)} shelves={SHELVES} width={9.4} top={TOP} floorZ={1.6} size={1.3} first={0.4} gap={1100} />}
      <Floor />
    </group>
  )
}
