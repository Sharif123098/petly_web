'use client'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import dynamic from 'next/dynamic'
import { Component, useEffect, useState, type ReactNode } from 'react'
import { CHAPTERS, clamp, journey, useWorld } from '@/lib/journey'

const World = dynamic(() => import('@/world/World'), { ssr: false })

/** Without 3D there is still everything to read, and the download. */
class Fallback extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override componentDidCatch(error: unknown) {
    console.error('The pets can\'t come:', error)
    useWorld.getState().set({ failed: true })
  }
  override render() {
    return this.state.failed ? null : this.props.children
  }
}

function canDraw() {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  }
  catch {
    return false
  }
}

/** Tells the world where on the page the visitor is. */
function followPage() {
  let places: { from: number, to: number }[] = []
  const end = document.querySelector('.after')!
  const measure = () => {
    const high = window.innerHeight
    places = CHAPTERS.map(id => {
      const part = document.getElementById(id)!
      const from = part.getBoundingClientRect().top + window.scrollY
      return { from, to: Math.max(from, from + part.offsetHeight - high) }
    })
    follow()
  }
  const follow = () => {
    const y = window.scrollY
    places.forEach(({ from, to }, chapter) => {
      journey.local[chapter] = to > from ? clamp((y - from) / (to - from)) : y >= from ? 1 : 0
    })
    journey.covered = end.getBoundingClientRect().top < -100
    const next = places.findIndex(({ from }) => y < from)
    if (next === 0) journey.at = 0
    else if (next < 0) journey.at = places.length - 1
    else journey.at = next - 1 + clamp((y - places[next - 1].to) / (places[next].from - places[next - 1].to))
  }
  const watch = new ResizeObserver(measure)
  watch.observe(document.getElementById('main')!)
  addEventListener('resize', measure)
  addEventListener('scroll', follow, { passive: true })
  measure()
  return () => {
    watch.disconnect()
    removeEventListener('resize', measure)
    removeEventListener('scroll', follow)
  }
}

export function Experience() {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const able = canDraw()
    useWorld.getState().set({ calm, failed: !able })
    setShown(able)

    gsap.registerPlugin(ScrollTrigger)
    const leave = followPage()
    const move = (event: PointerEvent) => {
      // A finger that has gone doesn't point at anything any more.
      if (event.pointerType === 'touch' && event.type === 'pointerup') return void (journey.pointer.clientX = -1)
      journey.pointer.clientX = event.clientX
      journey.pointer.clientY = event.clientY
      if (event.pointerType === 'touch') return
      journey.pointer.x = event.clientX / innerWidth * 2 - 1
      journey.pointer.y = 1 - event.clientY / innerHeight * 2
    }
    addEventListener('pointermove', move, { passive: true })
    addEventListener('pointerup', move, { passive: true })

    // The menu makes room for the dark end of the page.
    const below = ScrollTrigger.create({
      trigger: '.after', start: 'top 76px', end: '+=99999', toggleClass: { targets: document.documentElement, className: 'is-below' },
    })

    let lenis: Lenis | null = null
    const tick = (time: number) => lenis?.raf(time * 1000)
    if (!calm) {
      lenis = new Lenis({ lerp: 0.11, anchors: { duration: 1.9 }, prevent: node => node.hasAttribute('data-scrolls') })
      lenis.on('scroll', ScrollTrigger.update)
      gsap.ticker.add(tick)
      gsap.ticker.lagSmoothing(0)
      Object.assign(window, { __lenis: lenis })
    }
    return () => {
      leave()
      below.kill()
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', move)
      gsap.ticker.remove(tick)
      lenis?.destroy()
    }
  }, [])

  return shown ? <Fallback><World /></Fallback> : null
}
