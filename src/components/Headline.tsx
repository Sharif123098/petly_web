'use client'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useRef, type ReactNode } from 'react'
import { useWorld } from '@/lib/journey'

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText)

/** A headline whose letters hop up one after the other, as if a pet had walked along under them. */
export function Headline({ children, className }: { children: ReactNode, className?: string }) {
  const box = useRef<HTMLHeadingElement>(null)
  const failed = useWorld(state => state.failed)
  useGSAP(() => {
    if (failed || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let split: SplitText | null = null
    let isGone = false
    document.fonts.ready.then(() => {
      if (isGone || !box.current) return
      split = SplitText.create(box.current, { type: 'words,chars', charsClass: 'char' })
      gsap.timeline({ scrollTrigger: { trigger: box.current, start: 'top 86%', toggleActions: 'play none none reverse' } })
        .from(split.chars, { yPercent: 90, scaleY: 0.3, opacity: 0, transformOrigin: '50% 100%', duration: 0.5, stagger: 0.022, ease: 'back.out(2.4)' })
    })
    return () => {
      isGone = true
      split?.revert()
    }
  }, { scope: box, dependencies: [failed], revertOnUpdate: true })
  return <h2 ref={box} className={className}>{children}</h2>
}
