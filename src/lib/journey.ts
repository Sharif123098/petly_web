// Where on the page the visitor is. The page writes it when somebody scrolls, and the world reads it on every frame.
import { create } from 'zustand'

export const CHAPTERS = ['top', 'desktop', 'character', 'together', 'day', 'download'] as const
export type Chapter = typeof CHAPTERS[number]

/** What time it is in each chapter. The page is one day long, and the last one is the next morning. */
export const HOURS = [6.7, 10.2, 13.4, 17.9, 22.6, 30.7]

export const journey = {
  /** 1 is the second chapter, and 1.5 is on the way from there to the third one. */
  at: 0,
  /** How much of each chapter is over, from 0 to 1. */
  local: CHAPTERS.map(() => 0),
  /** The hour that somebody has chosen in "Their day". */
  chosen: null as number | null,
  /** The hour that the world shows. */
  hour: HOURS[0],
  /** 0 before the page has opened its eye, and 1 when all of it can be seen. */
  opening: 0,
  /** Whether the end of the page hides the whole world. */
  covered: false,
  /** Where the mouse is, from -1 to 1. */
  pointer: { x: 0, y: 0, clientX: -1, clientY: -1 },
}

type World = {
  /** From 0 to 1. */
  loaded: number
  ready: boolean
  /** Every set has been built. */
  settled: boolean
  failed: boolean
  /** Less motion, as set in the system. */
  calm: boolean
  set: (change: Partial<Omit<World, 'set'>>) => void
}

export const useWorld = create<World>(set => ({ loaded: 0, ready: false, settled: false, failed: false, calm: false, set }))

export const isNear = (chapter: number, reach = 0.98) => Math.abs(journey.at - chapter) < reach
export const ease = (t: number) => t * t * (3 - 2 * t)
export const clamp = (value: number, from = 0, to = 1) => Math.min(to, Math.max(from, value))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Comes closer to [to] by the same share in the same time, however long a frame takes. */
export const damp = (from: number, to: number, speed: number, seconds: number) => mix(to, from, Math.exp(-speed * seconds))
