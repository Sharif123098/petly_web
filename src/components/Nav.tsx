'use client'
import { useEffect, useRef } from 'react'
import { journey, useWorld } from '@/lib/journey'
import { release, under } from '@/lib/release'
import { clock } from '@/lib/clock'

export function Nav() {
  const time = useRef<HTMLSpanElement>(null)
  const orb = useRef<HTMLSpanElement>(null)
  const failed = useWorld(state => state.failed)

  // The clock shows the hour of the world, which goes on while somebody scrolls.
  useEffect(() => {
    let last = -1
    let frame = 0
    const tick = () => {
      const minute = Math.round((journey.hour % 24 + 24) % 24 * 12) * 5 % 1440
      if (minute !== last && time.current && orb.current) {
        last = minute
        time.current.textContent = clock(minute)
        orb.current.style.setProperty('--turn', `${minute / 1440 * 360}deg`)
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    const system = (navigator as { userAgentData?: { platform: string } }).userAgentData?.platform || navigator.userAgent
    if (!/windows|win32|win64/i.test(system)) document.documentElement.classList.add('not-windows')
    if (failed) document.documentElement.classList.add('no-world')
  }, [failed])

  return (
    <header className="nav">
      <a className="nav-home" href="#top"><img src={under('/icon.svg')} alt="" width="34" height="34" />Avatar</a>
      <nav aria-label="Main">
        <a href="#desktop">On your desktop</a><a href="#character">Character</a><a href="#together">Together</a><a href="#day">Their day</a>
      </nav>
      <p className="nav-clock" title="The time in the pets' world" aria-hidden="true"><span className="orb" ref={orb}><i /><b /></span><span ref={time} /></p>
      <a className="nav-get on-windows" href={under(release.file)} download>Download</a>
      <a className="nav-get elsewhere" href="#get">Download</a>
    </header>
  )
}
