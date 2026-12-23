'use client'
import { advance, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect } from 'react'
import { journey, useWorld } from '@/lib/journey'
import { draw, drawing, isFixed, sharpness } from './quality'

/** Pictures per second that are enough while nobody scrolls, for strong chips and for others, and while nobody is there. */
const CALM = 64
const CALM_FOR_LESS = 52
const ALONE = 32
/** Milliseconds without a mouse, a finger or a key after which nobody seems to be there. */
const PATIENCE = 30_000
const PATIENCE_ELSEWHERE = 5_000
/** Fewer pictures per second than this look slow. */
const SLOW = 45
/** A graphics chip that needs fewer milliseconds for a picture isn't the reason. */
const BUSY = 10

/** Asks the graphics chip now and then how long it takes for a picture. Not every browser tells. */
function stopwatch(gl: WebGL2RenderingContext) {
  const clock = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const times: number[] = []
  let query: WebGLQuery | null = null
  let isRunning = false
  let count = 0
  const read = () => {
    if (!query || !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return
    if (!gl.getParameter(clock.GPU_DISJOINT_EXT)) times.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6)
    if (times.length > 7) times.shift()
    gl.deleteQuery(query)
    query = null
  }
  return {
    start() {
      if (!clock || gl.isContextLost()) return
      if (query) return read()
      if (count++ % 6) return
      query = gl.createQuery()
      gl.beginQuery(clock.TIME_ELAPSED_EXT, query!)
      isRunning = true
    },
    stop() {
      if (isRunning) gl.endQuery(clock.TIME_ELAPSED_EXT)
      isRunning = false
    },
    /** The time that most pictures take, or nothing if the browser doesn't say. */
    usual: () => times.length < 3 ? null : times.slice().sort((a, b) => a - b)[times.length >> 1],
  }
}

/**
 * Draws the world, but never more often than it helps: a screen that shows 144 pictures a second gets all of them
 * while somebody scrolls, and every second one while the pets are only walking about. Where the computer can't
 * keep up, the pictures get a little coarser.
 */
export function Heart() {
  const get = useThree(state => state.get)
  const calm = useWorld(state => state.calm)

  useEffect(() => {
    const now = { time: 0, beats: 0, drawn: 0, last: performance.now(), at: journey.at, moved: 0, touched: performance.now() }
    const gaps = new Float32Array(40).fill(1000 / 60)
    const measured = {
      from: 0, pictures: 0, slow: 0, since: 0, isDone: false, isSteady: false,
      /** How it was before the last step down. */
      before: null as { level: number, rate: number } | null,
    }
    const watch = stopwatch(get().gl.getContext() as WebGL2RenderingContext)
    const touch = () => { now.touched = performance.now() }

    const resize = () => {
      const { size, setDpr, viewport } = get()
      const dpr = Math.round(sharpness(size.width, size.height) * 100) / 100
      if (Math.abs(viewport.dpr - dpr) > 0.005) setDpr(dpr)
    }

    /** Milliseconds between two pictures of the screen, when nothing holds them up. */
    const usual = () => gaps.slice().sort()[gaps.length >> 2]
    /** How many pictures the screen shows until the next one of the world. */
    const pace = (time: number, rate: number) => {
      const isMoving = time - now.moved < 180 || journey.opening < 1
      if (measured.isSteady) return Math.max(1, Math.round(rate / 32))
      if (isMoving) return Math.max(1, Math.floor(rate / (drawing.level > 2 ? 100 : 56)))
      const isAlone = time - now.touched > (document.hasFocus() ? PATIENCE : PATIENCE_ELSEWHERE)
      return Math.max(1, Math.round(rate / (isAlone ? ALONE : drawing.level > 2 ? CALM : CALM_FOR_LESS)))
    }

    /** Asks for less when the computer can't keep up, but not because of a hiccup. */
    const judge = (time: number, wanted: number) => {
      const { ready, settled } = useWorld.getState()
      if (!ready || !measured.since) measured.since = time
      const isMeasured = ready && !isFixed() && !measured.isDone && time - measured.since > 1500
      // A picture that was left out on purpose says nothing about the computer.
      if (!isMeasured || wanted < SLOW && wanted < 30 + 1e3 / usual() / 2) return restart(time)
      measured.pictures++
      if (time - measured.from < 1200) return
      const rate = measured.pictures * 1000 / (time - measured.from)
      restart(time)
      const busy = watch.usual()
      if (process.env.NODE_ENV === 'development') console.debug(`heart: level ${drawing.level}, ${rate.toFixed(0)} pictures a second of ${wanted.toFixed(0)}, ${busy?.toFixed(1)} ms each`)
      const { before } = measured
      if (before) {
        measured.before = null
        // Less to draw didn't help, so something else sets the pace, such as a browser that saves the battery.
        if (rate < before.rate * 1.12) {
          draw(before.level)
          measured.isDone = true
          measured.isSteady = before.rate < 40
          return
        }
      }
      // The other sets are still being built in the first seconds, so only what is far too slow counts.
      const isSlow = rate < (settled ? SLOW : SLOW / 2) && (busy === null || busy > BUSY)
      measured.slow = isSlow ? measured.slow + 1 : 0
      if (measured.slow < 2) return
      measured.slow = 0
      measured.since = time - 500
      if (drawing.level > 0) {
        measured.before = settled ? { level: drawing.level, rate } : null
        draw(drawing.level - 1)
      }
      else {
        // Thirty even pictures look better than forty that come when they like.
        measured.isDone = true
        measured.isSteady = rate < 42
      }
    }
    const restart = (time: number) => {
      measured.from = time
      measured.pictures = 0
    }

    const beat = () => {
      const time = performance.now()
      const gap = time - now.last
      now.last = time
      if (gap < 250) gaps[now.beats % gaps.length] = gap
      now.beats++
      if (Math.abs(journey.at - now.at) > 1e-5) {
        now.moved = time
        now.at = journey.at
      }
      now.time += Math.min(gap, 100) / 1000
      // Nothing of the world can be seen behind the end of the page.
      if (journey.covered || document.hidden) return restart(time)
      const gapNow = usual()
      const every = pace(time, 1000 / gapNow)
      // By the time and not by counting, because a slow computer leaves out pictures by itself.
      if (time - now.drawn < (every - 0.5) * gapNow) return
      now.drawn = time
      judge(time, 1000 / gapNow / every)
      resize()
      const isWatching = !measured.isDone && !isFixed()
      if (isWatching) watch.start()
      advance(now.time)
      if (isWatching) watch.stop()
    }
    gsap.ticker.add(beat)
    const signs = ['pointermove', 'pointerdown', 'wheel', 'touchmove', 'keydown', 'scroll'] as const
    for (const sign of signs) addEventListener(sign, touch, { passive: true })
    return () => {
      gsap.ticker.remove(beat)
      for (const sign of signs) removeEventListener(sign, touch)
    }
  }, [get, calm])
  return null
}
