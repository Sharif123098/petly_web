'use client'
import gsap from 'gsap'
import Lenis from 'lenis'
import dynamic from 'next/dynamic'
import { Component, useEffect, useState, type ReactNode } from 'react'
import { followPage } from '@/lib/follow'
import { journey, useWorld } from '@/lib/journey'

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

export function Experience() {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    Object.assign(window, { isAvatarHere: true })
    document.documentElement.classList.remove('no-world')
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const able = canDraw()
    useWorld.getState().set({ calm, failed: !able })
    setShown(able)

    let lenis: Lenis | null = null
    const tick = (time: number) => lenis?.raf(time * 1000)
    if (!calm) {
      lenis = new Lenis({ lerp: 0.11, anchors: { duration: 1.9 }, prevent: node => node.hasAttribute('data-scrolls') })
      gsap.ticker.add(tick)
      gsap.ticker.lagSmoothing(0)
      Object.assign(window, { __lenis: lenis })
    }
    // After the scrolling, and before the world is drawn.
    const leave = followPage({ calm, scrollTo: y => lenis ? lenis.scrollTo(y) : scrollTo(0, y) })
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

    return () => {
      leave()
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', move)
      gsap.ticker.remove(tick)
      lenis?.destroy()
    }
  }, [])

  return shown ? <Fallback><World /></Fallback> : null
}
