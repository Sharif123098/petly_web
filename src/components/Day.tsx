'use client'
import gsap from 'gsap'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { clock } from '@/lib/clock'
import { isNear, journey } from '@/lib/journey'
import { PETS } from '@/pets/kinds'
import { Headline } from './Headline'

const DAY = 24 * 60
/** From the quietest to the wildest. The wider a ring is, the more is going on. */
const DOING: Record<string, { level: number, now: string }> = {
  asleep: { level: 0.06, now: 'is asleep' },
  resting: { level: 0.3, now: 'is having a rest' },
  exploring: { level: 0.68, now: 'is off exploring' },
  playing: { level: 1, now: 'is playing' },
}
/** Where each pet's ring begins, and how wide it can get. */
const RINGS = [168, 137, 106, 75]
const WIDE = 25
const KNOB = 214
/** Minutes between two points of a ring, and how many of them flow into each other. */
const STEP = 8
const FLOW = 3

/** Minutes that a key turns the clock by. */
const KEYS: Record<string, number> = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 60, PageDown: -60 }

type Part = { doing: string, from: number, until: number }

const angleOf = (minute: number) => minute / DAY * Math.PI * 2 - Math.PI / 2
const placeOf = (minute: number, radius: number) => [Math.cos(angleOf(minute)) * radius, Math.sin(angleOf(minute)) * radius].map(it => it.toFixed(2))

/** How much is going on around the clock, without hard steps. */
function levelsOf(parts: Part[]) {
  const count = DAY / STEP
  const raw = Array.from({ length: count }, (_, i) => DOING[parts.find(it => it.until > i * STEP)?.doing ?? 'resting'].level)
  return raw.map((_, i) => {
    let [sum, all] = [0, 0]
    for (let k = -FLOW; k <= FLOW; k++) {
      const share = Math.exp(-k * k / 4)
      sum += raw[(i + k + count) % count] * share
      all += share
    }
    return sum / all
  })
}

function ringOf(levels: number[], radius: number) {
  const outside = levels.map((level, i) => placeOf(i * STEP, radius + 2 + level * WIDE).join(' '))
  const inside = levels.map((_, i) => placeOf(i * STEP, radius).join(' '))
  return `M${outside.join('L')}Z M${inside.reverse().join('L')}Z`
}

export function Day() {
  const [days, setDays] = useState<Part[][]>([])
  const [minute, setMinute] = useState(22 * 60 + 35)
  const dial = useRef<SVGSVGElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    import('@/engine/pet-engine.mjs').then(({ dayOf }) => setDays(PETS.map(pet => {
      let from = 0
      return dayOf(pet.id, pet.kind).map(([doing, until]) => {
        const part = { doing, from, until }
        from = until
        return part
      })
    })))
    const tick = () => { if (isNear(4, 0.5)) setMinute(Math.round((journey.hour % 24 + 24) % 24 * 60) % DAY) }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [])

  const choose = (to: number) => {
    // The short way round the clock, so that the sun doesn't race over the sky.
    const hour = to / 60
    const now = journey.hour
    journey.chosen = now + ((hour - now) % 24 + 36) % 24 - 12
  }
  const turn = (event: PointerEvent) => {
    if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId)
    else if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const box = dial.current!.getBoundingClientRect()
    const angle = Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) + Math.PI / 2
    choose((angle / (Math.PI * 2) * DAY + DAY) % DAY)
  }

  // From where the clock is going to be, and not from where it is, or fast fingers would get nowhere.
  const press = (event: KeyboardEvent) => {
    const by = KEYS[event.key]
    if (!by) return
    event.preventDefault()
    journey.chosen = (journey.chosen ?? journey.hour) + by / 60
  }
  useEffect(() => { input.current!.value = String(minute) }, [minute])

  const [knobX, knobY] = placeOf(minute, KNOB)
  const rings = useMemo(() => days.map(levelsOf), [days])
  const face = useMemo(() => (
    <svg viewBox="-252 -252 504 504" aria-hidden="true">
      {[0, 6, 12, 18].map(hour => {
        const [x, y] = placeOf(hour * 60, 237)
        return <text key={hour} x={x} y={y} className="dial-hour">{hour}</text>
      })}
      {rings.map((levels, ring) => <path key={ring} d={ringOf(levels, RINGS[ring])} className="dial-ring" />)}
      <circle r={KNOB} className="dial-track" />
    </svg>
  ), [rings])
  const partAt = (parts: Part[]) => parts.find(it => it.until > minute) ?? parts[parts.length - 1]
  return (
    <section className="day">
      <span className="rest" id="day" />
      <div className="stage">
        <div className="intro">
          <Headline chapter={4}>A life of their own</Headline>
          <p data-depth="1.12">Dogs live by day. Cats and rabbits are up early and late. Guinea pigs nap whenever they like. This is today, and tomorrow is different. <strong className="try">Turn the clock.</strong></p>
        </div>
        <div className="dial" data-depth="1.24">
          {face}
          <svg ref={dial} viewBox="-252 -252 504 504" onPointerDown={turn} onPointerMove={turn} aria-hidden="true">
            <circle r="252" className="dial-area" />
            {rings.map((levels, ring) => {
              const [x, y] = placeOf(minute, RINGS[ring] + 1 + levels[Math.floor(minute / STEP) % levels.length] * WIDE)
              return <circle key={ring} cx={x} cy={y} r="7.5" className="dial-pet" />
            })}
            <line x1={placeOf(minute, 74)[0]} y1={placeOf(minute, 74)[1]} x2={knobX} y2={knobY} className="dial-hand" />
            <circle cx={knobX} cy={knobY} r="17" className="dial-knob" />
          </svg>
          <output className="dial-time"><span>{clock(minute)}</span></output>
          <input ref={input} className="dial-input" type="range" min="0" max={DAY - 1} step="1" aria-label="Time of day" aria-valuetext={clock(minute)}
            onKeyDown={press} onInput={event => choose(Number(event.currentTarget.value))} />
        </div>
        <ul className="who" data-depth="1.1">
          {days.map((parts, ring) => {
            const part = partAt(parts)
            return (
              <li key={PETS[ring].kind}>
                <svg viewBox="-12 -12 24 24" width="26" height="26" aria-hidden="true">{[10.5, 7.7, 4.9, 2.1].map((r, i) => <circle key={r} r={r} className={i === ring ? 'is-own' : undefined} />)}</svg>
                <strong>{PETS[ring].name}</strong> {DOING[part.doing].now}{part.until < DAY && <small> until about {clock(part.until)}</small>}
              </li>
            )
          })}
        </ul>
        <p className="key" data-depth="1.3">One ring for each pet. The wider it is, the more is going on.</p>
        <details className="day-list" data-depth="1.1" data-scrolls="">
          <summary>Read it as a list</summary>
          <div>{days.map((parts, ring) => (
            <table key={PETS[ring].kind}><caption>{PETS[ring].name}, {PETS[ring].what}</caption>
              <thead><tr><th scope="col">From</th><th scope="col">Doing</th></tr></thead>
              <tbody>{parts.map(part => <tr key={part.from}><td>{clock(part.from)}</td><td>{part.doing}</td></tr>)}</tbody></table>
          ))}</div>
        </details>
      </div>
    </section>
  )
}
