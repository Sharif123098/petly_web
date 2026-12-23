'use client'
import gsap from 'gsap'
import { useEffect, useRef, useState } from 'react'
import { journey, useWorld } from '@/lib/journey'

/** Nobody waits longer than this for the pets. The page can be read without them. */
const PATIENCE = 14_000

/** A pupil that is [wide] and [high], around the middle of the eye. The wider it is, the rounder. */
const pupil = (wide: number, high: number) => {
  const [x, y] = [wide / 2, high / 2]
  const round = Math.min(1, Math.max(0, wide / high - 0.08) * 1.25)
  const [ax, ay, by] = [x * (0.4 + 0.152 * round), y * (0.62 + 0.38 * round), y * (0.3 + 0.252 * round)]
  return `M0 ${-y} C ${ax} ${-ay} ${x} ${-by} ${x} 0 C ${x} ${by} ${ax} ${ay} 0 ${y} `
    + `C ${-ax} ${ay} ${-x} ${by} ${-x} 0 C ${-x} ${-by} ${-ax} ${-ay} 0 ${-y} Z`
}
/** The fine threads of the iris, from the pupil outwards. They are always the same, on the server too. */
const FIBRES = Array.from({ length: 190 }, (_, i) => {
  const chance = (n: number) => (Math.sin(i * 12.9898 + n * 78.233) * 43758.5453 % 1 + 1) % 1
  const angle = i / 190 * Math.PI * 2 + chance(1) * 0.03
  const [from, to, bend] = [215 + chance(2) * 90, 330 + chance(3) * 380, (chance(4) - 0.5) * 0.09]
  const at = (r: number, a: number) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`
  return { d: `M${at(from, angle)} Q${at((from + to) / 2, angle + bend)} ${at(to, angle)}`, tone: chance(5) > 0.42 ? 'dark' : 'light' }
})
const AROUND = 'M-2400 -2400 H2400 V2400 H-2400 Z '

/** While the world is loading, a cat looks at the visitor. Then its pupil opens, and the page is behind it. */
export function Opening() {
  const [isGone, setGone] = useState(false)
  const iris = useRef<SVGPathElement>(null)
  const dark = useRef<SVGPathElement>(null)
  const lid = useRef<SVGGElement>(null)
  const eye = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const world = useWorld.getState
    const size = { wide: 26, high: 420, shine: 1 }
    const draw = () => {
      const hole = pupil(size.wide, size.high)
      iris.current?.setAttribute('d', AROUND + hole)
      dark.current?.setAttribute('d', hole)
    }
    let isOpen = false
    const open = () => {
      if (isOpen) return
      isOpen = true
      gsap.killTweensOf(size)
      if (world().failed || world().calm) {
        journey.opening = 1
        gsap.to(eye.current, { opacity: 0, duration: 0.4, onComplete: () => setGone(true) })
        return
      }
      gsap.timeline({ onComplete: () => setGone(true) })
        .to(size, { wide: 12, duration: 0.2, ease: 'power2.in', onUpdate: draw })
        .to(dark.current, { opacity: 0, duration: 0.35 }, 0.18)
        .to(size, { wide: 460, high: 540, duration: 0.65, ease: 'power2.inOut', onUpdate: draw }, 0.21)
        .to(size, { wide: 4200, high: 4200, duration: 0.8, ease: 'power3.in', onUpdate: draw }, 0.72)
        .to(journey, { opening: 1, duration: 2.3, ease: 'power2.inOut' }, 0.3)
    }
    // The more has been loaded, the wider the pupil.
    const follow = () => {
      const { loaded, ready, failed } = world()
      if (ready || failed) return open()
      gsap.to(size, { wide: 26 + loaded * 120, duration: 0.7, ease: 'power2.out', onUpdate: draw })
    }
    const blink = gsap.timeline({ repeat: -1, repeatDelay: 2.6, delay: 1.4 })
      .to(lid.current, { scaleY: 0.04, duration: 0.11, ease: 'power2.in' })
      .to(lid.current, { scaleY: 1, duration: 0.22, ease: 'power2.out' })
    draw()
    follow()
    const leave = useWorld.subscribe(follow)
    const timer = setTimeout(open, PATIENCE)
    return () => {
      leave()
      clearTimeout(timer)
      blink.kill()
    }
  }, [])

  if (isGone) return null
  return (
    <div className="opening" ref={eye} role="status" aria-label="The pets are on their way">
      <svg viewBox="-500 -500 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="iris" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="720">
            <stop offset="0" stopColor="#ffe28a" /><stop offset="0.3" stopColor="#f0b020" />
            <stop offset="0.62" stopColor="#c2701a" /><stop offset="1" stopColor="#4a2416" />
          </radialGradient>
        </defs>
        <g ref={lid}>
          <path ref={dark} fill="#120f26" />
          <path ref={iris} fill="url(#iris)" fillRule="evenodd" />
          <g className="fibres">{FIBRES.map(({ d, tone }, i) => <path key={i} d={d} className={tone} />)}</g>
          <ellipse className="shine" cx="-150" cy="-185" rx="62" ry="40" transform="rotate(-34 -150 -185)" />
          <ellipse className="shine" cx="132" cy="150" rx="22" ry="15" transform="rotate(-34 132 150)" />
        </g>
      </svg>
    </div>
  )
}
