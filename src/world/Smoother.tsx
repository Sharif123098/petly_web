'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  Camera, LinearFilter, Mesh, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, UniformsUtils, WebGLRenderTarget, type Vector2,
} from 'three'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'

/** A little less soft than the original, so that the small writing in the windows stays sharp. */
const SMOOTHING = FXAAShader.fragmentShader
  .replace('_SubpixelBlending = 1.0', '_SubpixelBlending = 0.35')
  .replace('return texture( tex2D, uv )', 'return textureLod( tex2D, uv, 0.0 )')

/**
 * Smooths edges after everything has been drawn. Graphics chips that are part of the processor need half as long for
 * the fur this way, because each of its layers is blended once for every pixel instead of four times.
 */
export function Smoother() {
  const gl = useThree(state => state.gl)
  const { target, mesh, page, eye, pixel } = useMemo(() => {
    const target = new WebGLRenderTarget(4, 4, { minFilter: LinearFilter, magFilter: LinearFilter, colorSpace: SRGBColorSpace })
    // The colours in it are finished, exactly as on the screen. That is what three.js calls it for a headset.
    Object.assign(target, { isXRRenderTarget: true })
    const material = new ShaderMaterial({
      uniforms: UniformsUtils.clone(FXAAShader.uniforms), vertexShader: FXAAShader.vertexShader, fragmentShader: SMOOTHING,
      depthTest: false, depthWrite: false, toneMapped: false,
    })
    material.uniforms.tDiffuse.value = target.texture
    const whole = new PlaneGeometry(2, 2)
    const mesh = new Mesh(whole, material)
    mesh.frustumCulled = false
    const page = new Scene()
    page.add(mesh)
    return { target, mesh, page, eye: new Camera(), pixel: material.uniforms.resolution.value as Vector2 }
  }, [])
  useEffect(() => () => {
    target.dispose()
    mesh.geometry.dispose()
    mesh.material.dispose()
  }, [target, mesh])

  // Whoever draws after everybody else also draws instead of the canvas.
  useFrame(({ scene, camera }) => {
    const size = gl.getDrawingBufferSize(pixel)
    if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y)
    pixel.set(1 / size.x, 1 / size.y)
    gl.setRenderTarget(target)
    gl.render(scene, camera)
    gl.setRenderTarget(null)
    gl.render(page, eye)
  }, 1)
  return null
}
