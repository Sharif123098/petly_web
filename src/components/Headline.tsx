'use client'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { useRef, type ReactNode } from 'react'
import { clamp, journey, useWorld } from '@/lib/journey'

gsap.registerPlugin(useGSAP, SplitText)

/** The first letter hops up so far before its chapter rests, and the last one has landed here. */
const FROM = -0.5
const UNTIL = -0.15

/** A headline whose letters hop up one after the other while the page is scrolled, as if a pet walked along under them. */
export function Headline({ children, chapter }: { children: ReactNode, chapter: number }) {
  const box = useRef<HTMLHeadingElement>(null)
  const failed = useWorld(state => state.failed)
  useGSAP(() => {
    if (failed || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let split: SplitText | null = null
    let hops: gsap.core.Timeline | null = null
    let shown = NaN
    const tick = () => {
      const way = clamp((journey.at - chapter - FROM) / (UNTIL - FROM))
      if (way === shown) return
      shown = way
      hops!.progress(way)
    }
    let isGone = false
    document.fonts.ready.then(() => {
      if (isGone || !box.current) return
      split = SplitText.create(box.current, { type: 'words,chars', charsClass: 'char' })
      hops = gsap.timeline({ paused: true })
        .from(split.chars, { yPercent: 90, scaleY: 0.3, opacity: 0, transformOrigin: '50% 100%', duration: 0.5, stagger: 0.03, ease: 'back.out(2.2)' })
      gsap.ticker.add(tick)
    })
    return () => {
      isGone = true
      gsap.ticker.remove(tick)
      hops?.kill()
      split?.revert()
    }
  }, { scope: box, dependencies: [failed, chapter], revertOnUpdate: true })
  return <h2 ref={box} data-depth="1">{children}</h2>
}
