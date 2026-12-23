'use client'
import { addEffect, Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  NeutralToneMapping, PCFShadowMap, type Camera, type Group, type Object3D, type Scene, type SkinnedMesh, type WebGLRenderer,
} from 'three'
import { journey, useWorld } from '@/lib/journey'
import { PETS } from '@/pets/kinds'
import { loadModel } from '@/pets/models'
import { holding } from '@/pets/touch'
import { CameraRig } from './CameraRig'
import { Floor } from './Floor'
import { Heart } from './Heart'
import { drawing, guess } from './quality'
import { CharacterSet } from './sets/CharacterSet'
import { DaySet } from './sets/DaySet'
import { DesktopSet } from './sets/DesktopSet'
import { HeroSet } from './sets/HeroSet'
import { HomeSet } from './sets/HomeSet'
import { TogetherSet } from './sets/TogetherSet'
import { Smoother } from './Smoother'
import { Sky } from './Sky'
import { isSeen } from './view'

/** Lets the tests see what happens in here. */
function Peephole() {
  const { gl, camera, scene, get } = useThree()
  useEffect(() => {
    gl.info.autoReset = false
    Object.assign(window, { __info: () => ({ ...gl.info.render, level: drawing.level, dpr: gl.getPixelRatio() }), __gl: gl, __camera: camera, __scene: scene, __root: get })
  }, [gl, camera, scene])
  return null
}

function hasPets(set: Object3D) {
  let found = false
  set.traverse(it => { found ||= (it as SkinnedMesh).isSkinnedMesh })
  return found
}

/** Builds the shaders of a new set and draws it once where nobody sees it, so that nothing stutters later. */
async function prepareFor(set: Object3D, gl: WebGLRenderer, scene: Scene, camera: Camera) {
  // The figures join the set a moment after it was built.
  for (let i = 0; i < 60 && !hasPets(set); i++) await new Promise(resolve => setTimeout(resolve, 16))
  await Promise.race([gl.compileAsync(set, camera, scene), new Promise(resolve => setTimeout(resolve, 6000))])
  // The next picture of the page is drawn over this one before it reaches the screen.
  await new Promise<void>(resolve => {
    const stop = addEffect(() => {
      stop()
      const hidden: Object3D[] = []
      const outside: Object3D[] = []
      const show = (it: Object3D) => {
        if (!it.visible) { hidden.push(it); it.visible = true }
        // Neither the camera nor the sun looks there now, but both have to draw it.
        if (it.frustumCulled) { outside.push(it); it.frustumCulled = false }
      }
      set.visible = true
      const others = set.parent!.children.filter(it => it !== set && it.userData.isSet && it.visible)
      for (const other of others) other.visible = false
      set.traverse(show)
      gl.setScissorTest(true)
      gl.setScissor(0, 0, 1, 1)
      gl.shadowMap.needsUpdate = true
      gl.render(scene, camera)
      gl.setScissorTest(false)
      // The next picture needs the shadows of the others again.
      gl.shadowMap.needsUpdate = true
      for (const it of hidden) it.visible = false
      for (const it of outside) it.frustumCulled = true
      for (const other of others) other.visible = true
      set.userData.isReady = true
      resolve()
    })
  })
}

/** Milliseconds from the opening of the page until the pets have arrived. */
const ENTRANCE = 5600

const SETS = [HeroSet, DesktopSet, CharacterSet, TogetherSet, DaySet, HomeSet]

/** Builds the set that the visitor sees first, and then the others one after the other. */
function Sets() {
  const [built, setBuilt] = useState<number[]>([])
  const { gl, scene, camera } = useThree()
  const ready = useWorld(state => state.ready)
  const groups = useRef<(Group | null)[]>([])
  const prepare = useCallback((index: number) => prepareFor(groups.current[index]!, gl, scene, camera), [gl, scene, camera])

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
    // The first one has the stage for itself until its pets have walked in, or until somebody goes on.
    const begun = performance.now()
    const at = journey.at
    const wait = built.length === 1 ? ENTRANCE : 500
    const timer = setInterval(() => {
      const isLeaving = built.length === 1 && Math.abs(journey.at - at) > 0.01
      if (performance.now() - begun < wait && !isLeaving) return
      clearInterval(timer)
      const next = SETS.map((_, i) => i).filter(i => !built.includes(i)).sort((a, b) => Math.abs(a - journey.at) - Math.abs(b - journey.at))[0]
      setBuilt([...built, next])
      setTimeout(async () => {
        await prepare(next)
        if (built.length + 1 === SETS.length) setTimeout(() => useWorld.getState().set({ settled: true }), 1000)
      }, 120)
    }, 100)
    return () => clearInterval(timer)
  }, [ready, built, prepare])

  useFrame(() => groups.current.forEach((group, index) => {
    if (group?.userData.isReady) group.visible = isSeen(index)
  }))

  return SETS.map((Set, index) => built.includes(index) && (
    // Hidden until its shaders are there: whoever draws it earlier has to wait for them.
    <group key={index} visible={false} ref={group => { groups.current[index] = group }} userData-isSet><Set /></group>
  ))
}

export default function World() {
  // Once, before anything is made.
  useState(guess)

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
    <Canvas className="world" aria-hidden="true" shadows={{ type: PCFShadowMap }} dpr={1} frameloop="never"
      // Which of two graphics chips draws is up to the computer. The small one is fast enough, and quiet.
      gl={{ antialias: drawing.smooths === 'chip', alpha: false, stencil: false, powerPreference: 'default', toneMapping: NeutralToneMapping, toneMappingExposure: 1.14 }}
      onCreated={({ gl }) => {
        // Asking for errors waits for every shader on its own, instead of building them all at the same time.
        gl.debug.checkShaderErrors = process.env.NODE_ENV === 'development'
      }}
      camera={{ fov: 30, near: 0.5, far: 120 }} eventSource={document.body} eventPrefix="client">
        <Heart />
        <CameraRig />
        <Sky />
        <Floor />
        {drawing.smooths === 'after' && <Smoother />}
        {process.env.NODE_ENV === 'development' && <Peephole />}
        <Sets />
    </Canvas>
  )
}
