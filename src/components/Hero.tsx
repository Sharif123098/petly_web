'use client'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useRef } from 'react'
import { useWorld } from '@/lib/journey'
import { release } from '@/lib/release'
import { GetButton } from './GetButton'

export function Hero() {
  const box = useRef<HTMLElement>(null)
  const ready = useWorld(state => state.ready)
  const calm = useWorld(state => state.calm)
  useGSAP(() => {
    if (!ready || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.from('.hero-foot > *', { y: 60, opacity: 0, duration: 1.1, stagger: 0.12, delay: 1.9, ease: 'expo.out' })
  }, { scope: box, dependencies: [ready] })
  return (
    <section className="hero" ref={box}>
      <span className="rest" id="top" />
      <div className="stage">
        {/* In the world these words are made of fur. */}
        <h1><span>Pets for</span> <span>your PC</span></h1>
        <div className="hero-foot" data-depth="1">
          <p className="lead">A cat, a dog, a rabbit and a guinea pig move in on your desktop. They climb on your windows, nap when they like, and slowly learn to trust you.</p>
          <div className="get">
            <GetButton big>Download for Windows</GetButton>
            <p>Version {release.version} for Windows 10 and 11, {release.size}</p>
          </div>
          <p className="hint">
            Try it right here: {calm ? 'stroke the letters or click a pet.' : 'stroke the letters, click a pet, or pick one up and put it on a letter.'}
          </p>
        </div>
      </div>
    </section>
  )
}
