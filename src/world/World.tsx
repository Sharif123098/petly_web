'use client'
import { addEffect, Canvas, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  HalfFloatType, NoToneMapping, PCFShadowMap, WebGLRenderTarget, type Camera, type Group, type Object3D, type Scene, type SkinnedMesh, type WebGLRenderer,
} from 'three'
import { journey, useWorld } from '@/lib/journey'
import { PETS } from '@/pets/kinds'
import { loadModel } from '@/pets/models'
import { holding } from '@/pets/touch'
import { CameraRig } from './CameraRig'
import { drawing, guessQuality, QUALITIES, type Quality } from './quality'
import { Governor } from './Governor'
import { CharacterSet } from './sets/CharacterSet'
import { DaySet } from './sets/DaySet'
import { DesktopSet } from './sets/DesktopSet'
import { HeroSet } from './sets/HeroSet'
import { HomeSet } from './sets/HomeSet'
import { TogetherSet } from './sets/TogetherSet'
import { shots } from './shots'
import { Sky } from './Sky'

/** Lets the tests see what happens in here. */
function Peephole() {
  const { gl, camera } = useThree()
  useEffect(() => {
    gl.info.autoReset = false
    Object.assign(window, { __info: () => ({ ...gl.info.render, shells: drawing.shells, dpr: gl.getPixelRatio() }), __gl: gl, __camera: camera })
  }, [gl, camera])
  return null
}

function hasPets(set: Object3D) {
  let found = false
  set.traverse(it => { found ||= (it as SkinnedMesh).isSkinnedMesh })
  return found
}

/** Builds the shaders of a new set and draws it once where nobody sees it, so that nothing stutters later. */
async function prepareFor(set: Object3D, gl: WebGLRenderer, scene: Scene, camera: Camera, effects: boolean) {
  const target = effects ? new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 }) : null
  const inTarget = (draw: () => void) => {
    const before = gl.getRenderTarget()
    gl.setRenderTarget(target)
    draw()
    gl.setRenderTarget(before)
  }
  // The figures join the set a moment after it was built.
  for (let i = 0; i < 60 && !hasPets(set); i++) await new Promise(resolve => setTimeout(resolve, 16))
  let done: Promise<unknown> = Promise.resolve()
  inTarget(() => { done = gl.compileAsync(set, camera, scene) })
  await Promise.race([done, new Promise(resolve => setTimeout(resolve, 6000))])
  // The next picture of the page is drawn over this one before it reaches the screen.
  await new Promise<void>(resolve => {
    const stop = addEffect(() => {
      stop()
      const hidden: Object3D[] = []
      const show = (it: Object3D) => { if (!it.visible) { hidden.push(it); it.visible = true } }
      set.visible = true
      const others = set.parent!.children.filter(it => it !== set && it.userData.isSet && it.visible)
      for (const other of others) other.visible = false
      set.traverse(show)
      inTarget(() => {
        gl.setScissorTest(true)
        gl.setScissor(0, 0, 1, 1)
        gl.render(scene, camera)
        gl.setScissorTest(false)
      })
      for (const it of hidden) it.visible = false
      for (const other of others) other.visible = true
      resolve()
    })
  })
  target?.dispose()
}

const SETS = [HeroSet, DesktopSet, CharacterSet, TogetherSet, DaySet, HomeSet]

/** Builds the set that the visitor sees first, and then the others one after the other. */
function Sets({ effects }: { effects: boolean }) {
  const [built, setBuilt] = useState<number[]>([])
  const { gl, scene, camera } = useThree()
  const ready = useWorld(state => state.ready)
  const groups = useRef<(Group | null)[]>([])
  const prepare = useCallback((index: number) => prepareFor(groups.current[index]!, gl, scene, camera, effects), [gl, scene, camera, effects])

  useEffect(() => {
    let isGone = false
    const set = useWorld.getState().set
    let done = 0
    Promise.all(PETS.map(it => loadModel(it.kind).then(() => set({ loaded: ++done / (PETS.length + 1) }))))
      .then(async () => {
        const first = Math.round(journey.at)
        setBuilt([first])
        // The figures are made from the models in a moment, and then the graphics chip prepares for them.
        await new Promise(resolve => setTimeout(resolve, 60))
        await prepare(first)
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        if (!isGone) set({ loaded: 1, ready: true })
      })
      .catch(error => {
        console.error('The pets can\'t come:', error)
        set({ failed: true })
      })
    return () => { isGone = true }
  }, [prepare])

  useEffect(() => {
    if (!ready || built.length === SETS.length) return
    // The first one has the stage for itself while the page opens.
    const timer = setTimeout(() => {
      const next = SETS.map((_, i) => i).filter(i => !built.includes(i)).sort((a, b) => Math.abs(a - journey.at) - Math.abs(b - journey.at))[0]
      setBuilt([...built, next])
      setTimeout(() => void prepare(next), 120)
    }, built.length === 1 ? 2600 : 500)
    return () => clearTimeout(timer)
  }, [ready, built, prepare])

  return SETS.map((Set, index) => built.includes(index) && (
    // Hidden until its shaders are there: whoever draws it earlier has to wait for them.
    <group key={index} visible={false} ref={group => { groups.current[index] = group }} userData={{ isSet: true }}><Set /></group>
  ))
}

export default function World() {
  const [quality, setQuality] = useState<Quality>(guessQuality)
  useMemo(() => Object.assign(drawing, { shells: quality.shells, deepShadows: quality.deepShadows }), [quality])

  // A finger that holds a pet doesn't scroll the page.
  useEffect(() => {
    const keep = (event: TouchEvent) => { if (holding.is && event.cancelable) event.preventDefault() }
    window.addEventListener('touchstart', keep, { passive: false })
    window.addEventListener('touchmove', keep, { passive: false })
    return () => {
      window.removeEventListener('touchstart', keep)
      window.removeEventListener('touchmove', keep)
    }
  }, [])

  return (
    <Canvas className="world" aria-hidden="true" shadows={{ type: PCFShadowMap }} dpr={[Math.min(1, quality.pixels), quality.pixels]}
      gl={{ antialias: !quality.effects, powerPreference: 'high-performance', toneMapping: NoToneMapping, toneMappingExposure: 1.14 }}
      onCreated={({ gl }) => {
        // Asking for errors waits for every shader on its own, instead of building them all at the same time.
        gl.debug.checkShaderErrors = process.env.NODE_ENV === 'development'
      }}
      camera={{ fov: 30, near: 0.5, far: 120 }} eventSource={document.body} eventPrefix="client">
      <Governor onSlow={() => setQuality(now => QUALITIES[Math.max(0, now.level - 1)])} />
        <CameraRig shots={shots} />
        <Sky shadow={quality.shadow} />
        {process.env.NODE_ENV === 'development' && <Peephole />}
        <Sets effects={quality.effects} />
        {quality.effects && (
          <EffectComposer multisampling={4}>
            <Bloom mipmapBlur intensity={0.35} luminanceThreshold={0.92} luminanceSmoothing={0.2} />
            <ToneMapping mode={ToneMappingMode.NEUTRAL} />
            <Vignette offset={0.32} darkness={0.22} />
            <Noise premultiply opacity={0.035} />
          </EffectComposer>
        )}
    </Canvas>
  )
}
