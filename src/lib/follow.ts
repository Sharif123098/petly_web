// Ties the page to its scroll position. Nothing here waits for a threshold: every bit of scrolling moves the words
// and the camera, a little slower where a chapter can be read and faster on the way to the next one.
import gsap from 'gsap'
import { CHAPTERS, clamp, damp, journey, smooth, useWorld } from './journey'

/** How much slower things go where a chapter rests. At 1 they would stand still there. */
const RESTFUL = 0.35
/** How fast the page catches up with a finger or a scroll bar. The wheel is already smooth. */
const CATCH_UP = 18
/** The words begin to fade so far away from where their chapter rests, and here they are gone. */
const FADES = 0.06
const GONE = 0.5

/** From one chapter to the next. It never stops, and its speed never jumps. */
const along = (t: number) => t - RESTFUL * Math.sin(2 * Math.PI * t) / (2 * Math.PI)

type Part = { box: HTMLElement, depth: number }
type Stage = { box: HTMLElement, parts: Part[], shown: number, tooHigh: number }

/** @returns what ends it again. Until then the page belongs to its scroll position. */
export function followPage({ calm, scrollTo }: { calm: boolean, scrollTo: (y: number) => void }) {
  const main = document.getElementById('main')!
  const nav = document.querySelector<HTMLElement>('.nav')!
  const end = document.querySelector<HTMLElement>('.after')!
  const rests = CHAPTERS.map(id => document.getElementById(id)!)
  const stages = rests.map((rest): Stage => {
    const box = rest.parentElement!.querySelector<HTMLElement>('.stage')!
    const parts = [...box.querySelectorAll<HTMLElement>('[data-depth]')].map(it => ({ box: it, depth: Number(it.dataset.depth) }))
    return { box, parts, shown: NaN, tooHigh: 0 }
  })
  let places: number[] = []
  let endsAt = Infinity
  let isFirst = true
  let navUp = 0
  // Behind the eye that opens, the browser paints all words once, so that it doesn't have to when they come.
  let isWarming = journey.opening === 0
  main.classList.toggle('is-warming', isWarming)
  if (isWarming) for (const { parts } of stages) for (const { box } of parts) {
    box.style.opacity = '0.5'
    box.style.transform = 'translate3d(1px, 0, 0)'
  }

  const measure = () => {
    const y = window.scrollY
    places = rests.map(it => it.getBoundingClientRect().top + y)
    endsAt = end.getBoundingClientRect().top + y
    for (const stage of stages) {
      stage.tooHigh = Math.max(0, stage.box.offsetHeight - innerHeight)
      stage.shown = NaN
    }
  }

  const placeOf = (y: number) => {
    const next = places.findIndex(it => y < it)
    if (next === 0) return 0
    if (next < 0) return places.length - 1
    return next - 1 + along((y - places[next - 1]) / (places[next] - places[next - 1]))
  }

  /** Moves the words of a chapter sideways with the camera, and lets them fade. */
  const show = (stage: Stage, way: number, left = 1) => {
    const isAway = Math.abs(way) >= GONE
    const shown = isAway ? Math.sign(way) : way + left
    if (shown === stage.shown) return
    stage.shown = shown
    const seen = left * (1 - smooth((Math.abs(way) - FADES) / (GONE - FADES)))
    stage.box.classList.toggle('is-away', seen < 0.3)
    // Not hidden for the keyboard: whoever gets there with it is taken to it.
    stage.box.classList.toggle('is-gone', isAway)
    if (isAway) return
    const wide = clamp(innerWidth, 620, 1700)
    const x = calm ? 0 : -way * (0.16 + 1.5 * way * way) * wide
    // Whatever doesn't fit into a low window goes by while its chapter rests.
    const y = -stage.tooHigh * smooth((way + 0.12) / 0.24)
    const isStill = Math.abs(x) < 0.05 && !stage.tooHigh
    for (const { box, depth } of stage.parts) {
      box.style.opacity = seen > 0.999 ? '' : seen.toFixed(3)
      box.style.transform = isStill ? '' : `translate3d(${(x * depth).toFixed(2)}px, ${y.toFixed(2)}px, 0)`
    }
  }

  const tick = (_: number, step: number) => {
    if (useWorld.getState().failed) return
    const y = window.scrollY
    const target = placeOf(y)
    const next = calm || isFirst ? target : damp(journey.at, target, CATCH_UP, Math.min(step, 100) / 1000)
    journey.at = Math.abs(next - target) < 2e-5 ? target : next
    isFirst = false
    if (isWarming && journey.opening > 0.02) main.classList.toggle('is-warming', isWarming = false)
    const high = innerHeight
    journey.after = clamp((high - (endsAt - y)) / high)
    journey.covered = endsAt - y < -100
    // At the end the last words and the menu make room, before they get into each other's way.
    const left = 1 - smooth((journey.after - 0.3) / 0.3)
    stages.forEach((stage, chapter) => show(stage, journey.at - chapter, chapter === stages.length - 1 ? left : 1))
    const up = Math.round((left - 1) * 110)
    if (up !== navUp) {
      navUp = up
      nav.style.transform = up ? `translateY(${up}px)` : ''
    }
  }

  // Whoever goes through the page with the keyboard gets to see where they are.
  const focus = (event: FocusEvent) => {
    const chapter = stages.findIndex(it => it.box.contains(event.target as Node))
    if (chapter >= 0 && Math.abs(journey.at - chapter) > 0.2 && (event.target as Element).matches(':focus-visible')) scrollTo(places[chapter])
  }

  const watch = new ResizeObserver(measure)
  watch.observe(main)
  addEventListener('resize', measure)
  main.addEventListener('focusin', focus)
  const leave = useWorld.subscribe(({ failed }) => { if (failed) clean() })
  const clean = () => {
    for (const { box, parts } of stages) {
      box.classList.remove('is-away', 'is-gone')
      for (const { box } of parts) box.style.opacity = box.style.transform = ''
    }
    nav.style.transform = ''
    main.classList.remove('is-warming')
  }
  measure()
  tick(0, 0)
  gsap.ticker.add(tick)
  return () => {
    gsap.ticker.remove(tick)
    watch.disconnect()
    removeEventListener('resize', measure)
    main.removeEventListener('focusin', focus)
    leave()
    clean()
  }
}
