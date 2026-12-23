// Where on the page the visitor is. The page writes it when somebody scrolls, and the world reads it on every frame.
import { create } from 'zustand'

export const CHAPTERS = ['top', 'desktop', 'character', 'together', 'day', 'download'] as const
export type Chapter = typeof CHAPTERS[number]

/**
 * What time it is along the way: the chapter, and the hour. The page is one day long, and its last chapter is the
 * next morning. That comes fast, so that nobody has to read dark words in the dark.
 */
const HOURS = [[0, 6.7], [1, 10.2], [2, 13.4], [3, 17.9], [4, 22.6], [4.5, 29.2], [4.75, 30.3], [5, 30.7]]
export function hourAt(at: number) {
  const next = Math.max(1, HOURS.findIndex(it => it[0] >= at))
  const [a, b] = [HOURS[next - 1], HOURS[next]]
  return mix(a[1], b[1], (at - a[0]) / (b[0] - a[0]))
}

export const journey = {
  /** 1 is where the second chapter rests, and 1.5 is on the way from there to the third one. */
  at: 0,
  /** How much of the window the end of the page has taken, from 0 to 1. */
  after: 0,
  /** The hour that somebody has chosen in "Their day". */
  chosen: null as number | null,
  /** The hour that the world shows. */
  hour: 6.7,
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
export const clamp = (value: number, from = 0, to = 1) => Math.min(to, Math.max(from, value))
/** From 0 to 1, with a soft start and a soft end. */
export const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Comes closer to [to] by the same share in the same time, however long a frame takes. */
export const damp = (from: number, to: number, speed: number, seconds: number) => mix(to, from, Math.exp(-speed * seconds))
