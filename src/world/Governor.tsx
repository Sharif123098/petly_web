'use client'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { useWorld } from '@/lib/journey'
import { isFixed } from './quality'

/** Seconds that are measured before anything is decided, and the frames per second that are wanted. */
const WINDOW = 1.6
const WANTED = 42

/** Asks for less when the computer can't keep up, but only after everything has been loaded. */
export function Governor({ onSlow }: { onSlow: () => void }) {
  const now = useRef({ time: 0, frames: 0, slow: 0, since: 0 })
  const ready = useWorld(state => state.ready)
  useFrame((_, step) => {
    const it = now.current
    if (!ready || isFixed() || document.hidden || step > 0.4) return
    it.since += step
    // Shaders are still being prepared in the first seconds.
    if (it.since < 3) return
    it.time += step
    it.frames++
    if (it.time < WINDOW) return
    it.slow = it.frames / it.time < WANTED ? it.slow + 1 : 0
    it.time = it.frames = 0
    if (it.slow < 2) return
    it.slow = it.since = 0
    onSlow()
  })
  return null
}
