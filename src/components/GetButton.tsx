'use client'
import gsap from 'gsap'
import { useRef, type PointerEvent } from 'react'
import { release, under } from '@/lib/release'

/** The download. It leans towards the mouse, and pricks up its ears. */
export function GetButton({ children, big }: { children: string, big?: boolean }) {
  const box = useRef<HTMLAnchorElement>(null)
  const lean = (event: PointerEvent) => {
    if (event.pointerType === 'touch' || !box.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const { left, top, width, height } = box.current.getBoundingClientRect()
    const isOut = event.type === 'pointerleave'
    const [x, y] = isOut ? [0, 0] : [(event.clientX - left - width / 2) * 0.16, (event.clientY - top - height / 2) * 0.28]
    gsap.to(box.current, { x, y, duration: isOut ? 0.9 : 0.35, ease: isOut ? 'elastic.out(1, 0.4)' : 'power3.out', overwrite: true })
  }
  const Ears = () => <span className="ears" aria-hidden="true"><i /><i /></span>
  return (
    <>
      <a ref={box} className={`button on-windows${big ? ' button-big' : ''}`} href={under(release.file)} download
        onPointerMove={lean} onPointerLeave={lean}><Ears /><span>{children}</span></a>
      <a className={`button elsewhere${big ? ' button-big' : ''}`} href="#download"><Ears /><span>Get it for your PC</span></a>
    </>
  )
}
