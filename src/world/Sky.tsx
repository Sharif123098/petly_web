'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  BackSide, Color, DataTexture, LinearFilter, RedFormat, RepeatWrapping, type DirectionalLight, type HemisphereLight, type Mesh, ShaderMaterial, Vector2, Vector3,
} from 'three'
import { damp, HOURS, journey, mix } from '@/lib/journey'
import { daylight, shineAt } from './daylight'
import { drawing } from './quality'
import { focus } from './view'

/** The random numbers that clouds are made of. Working them out for every pixel took longer than all the rest of the sky. */
function noiseTexture() {
  const size = 128
  const fract = (n: number) => n - Math.floor(n)
  const data = new Uint8Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // Those beyond the middle are the ones on the other side of 0.
    const p = [(x < size / 2 ? x : x - size) * 0.1031, (y < size / 2 ? y : y - size) * 0.1030, 0.0973].map(fract)
    const more = p[0] * (p[1] + 33.33) + p[1] * (p[0] + 33.33) + p[2] * (p[2] + 33.33)
    data[y * size + x] = 255 * fract((p[0] + p[1] + 2 * more) * (p[2] + more))
  }
  const texture = new DataTexture(data, size, size, RedFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = texture.minFilter = LinearFilter
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  return texture
}

/** The whole sky with its sun, moon, stars and a few soft clouds. */
function skyMaterial() {
  return new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      uTop: { value: new Color() }, uHorizon: { value: new Color() }, uGround: { value: new Color() },
      uSun: { value: new Color() }, uDisc: { value: new Vector3() }, uSeen: { value: 1 }, uSize: { value: 5 }, uStars: { value: 0 }, uTime: { value: 0 }, uPicture: { value: new Vector2(1, 1) }, uNoise: { value: noiseTexture() },
    },
    vertexShader: `
      varying vec3 vWay;
      void main() {
        vWay = position;
        gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position.z = gl_Position.w * 0.99999;
      }`,
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uGround, uSun, uDisc;
      uniform float uStars, uTime, uSeen, uSize;
      uniform vec2 uPicture;
      varying vec3 vWay;
      float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      uniform sampler2D uNoise;
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return texture2D(uNoise, (i + f + 0.5) / 128.0).r;
      }
      void main() {
        vec3 way = normalize(vWay);
        vec3 color = mix(uHorizon, uTop, smoothstep(-0.02, 0.27, way.y));
        color = mix(color, uGround, smoothstep(0.01, -0.16, way.y));
        // The sun stands behind everything, low enough to be seen.
        vec3 disc = uDisc;
        float near = max(dot(way, disc), 0.0);
        float bright = mix(1.0, 0.55, uStars);
        color += uSun * (pow(near, 10.0) * 0.12 + pow(near, 60.0) * 0.26) * bright * uSeen;
        float rim = cos(radians(uSize));
        // Its lower edge melts into the haze.
        float down = (way.y - disc.y) / sin(radians(uSize));
        float face = smoothstep(rim, rim + 0.00012, near) * mix(smoothstep(-1.0, 0.15, down), 1.0, uStars);
        vec3 shine = mix(mix(uSun, uHorizon, 0.35), mix(uSun, vec3(1.0), 0.6), smoothstep(-1.0, 1.0, down));
        color = mix(color, shine, face * uSeen * mix(0.85, 0.95, uStars));
        // Clouds, stretched towards the horizon.
        vec2 at = way.xz / (way.y + 0.16) * vec2(0.7, 1.6) + uTime * 0.006;
        float height = smoothstep(0.02, 0.16, way.y) * smoothstep(0.75, 0.3, way.y);
        if (height > 0.0) {
          float cloud = noise(at * 1.6) * 0.55 + noise(at * 3.7) * 0.3 + noise(at * 8.1) * 0.15;
          color = mix(color, mix(uHorizon, vec3(1.0), 0.5), smoothstep(0.5, 0.86, cloud) * height * mix(0.5, 0.06, uStars));
        }
        if (uStars > 0.01 && way.y > 0.0) {
          vec3 grid = way * 90.0;
          vec3 cell = floor(grid);
          float lucky = hash(cell);
          float far = length(fract(grid) - 0.5 - (vec3(hash(cell + 3.0), hash(cell + 7.0), hash(cell + 11.0)) - 0.5) * 0.5);
          float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + lucky * 3.0) + lucky * 90.0);
          color += vec3(0.85, 0.88, 1.0) * step(0.965, lucky) * smoothstep(0.16, 0.0, far) * uStars * twinkle * smoothstep(0.0, 0.12, way.y);
        }
        // The corners are a little darker, as in a photo.
        color *= smoothstep(0.8, 0.256, distance(gl_FragCoord.xy / uPicture, vec2(0.5)) * 0.54);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // Without a little noise, wide gradients show stripes.
        gl_FragColor.rgb += (hash(vec3(gl_FragCoord.xy, 5.0)) - 0.5) / 90.0;
      }`,
  })
}

/** The time of day, and all light in the world. */
export function Sky() {
  // Pets move so little from one picture to the next that every second shadow is enough.
  const beat = useRef(0)
  const shadow = drawing.quality.shadow
  const sun = useRef<DirectionalLight>(null)
  const air = useRef<HemisphereLight>(null)
  const dome = useRef<Mesh>(null)
  const material = useMemo(skyMaterial, [])
  const scene = useThree(state => state.scene)
  const chosen = useRef(0)

  useFrame((state, step) => {
    state.gl.shadowMap.autoUpdate = false
    state.gl.shadowMap.needsUpdate = beat.current++ % 2 === 0
    const at = journey.at
    const from = Math.min(HOURS.length - 2, Math.floor(at))
    const page = mix(HOURS[from], HOURS[from + 1], at - from)
    // In "Their day" the visitor sets the clock. Whoever scrolls on takes it back.
    const holds = journey.chosen !== null && Math.abs(at - 4) < 0.5
    chosen.current = damp(chosen.current, holds ? 1 : 0, 4, step)
    const target = journey.chosen === null ? page : mix(page, journey.chosen, chosen.current)
    journey.hour = damp(journey.hour, target, holds ? 9 : 5, step)
    if (Math.abs(at - 4) > 0.9) journey.chosen = null

    shineAt(journey.hour)
    // The words of the page have to be readable on it.
    const sky = daylight.stars > 0.4 ? 'night' : 'day'
    if (document.documentElement.dataset.sky !== sky) document.documentElement.dataset.sky = sky
    const uniforms = material.uniforms
    uniforms.uTop.value.copy(daylight.top)
    uniforms.uHorizon.value.copy(daylight.horizon)
    uniforms.uGround.value.copy(daylight.ground)
    uniforms.uSun.value.copy(daylight.sun)
    // Unprojected, so that it stands where the picture needs it, whatever the camera does.
    // In a tall window the headline is above the scene, so the moon goes to the other side and lower.
    const aside = state.size.width < state.size.height ? daylight.stars : 0
    uniforms.uDisc.value.set(focus.x + daylight.disc.x * (1 - 2.1 * aside), focus.y + daylight.disc.y * (1 - 0.75 * aside), 0.5)
      .unproject(state.camera).sub(state.camera.position).normalize()
    uniforms.uSize.value = daylight.disc.z
    uniforms.uSeen.value = daylight.seen
    uniforms.uStars.value = daylight.stars
    uniforms.uTime.value += step
    state.gl.getDrawingBufferSize(uniforms.uPicture.value)
    if (air.current) {
      air.current.color.copy(daylight.top).lerp(daylight.horizon, 0.6).lerp(WHITE, 0.35)
      air.current.groundColor.copy(daylight.ground).lerp(WHITE, 0.3)
      air.current.intensity = daylight.sky * 2.5
    }
    if (sun.current) {
      const light = sun.current
      light.color.copy(daylight.sun)
      light.intensity = daylight.power
      light.target.position.copy(focus.at)
      light.position.copy(focus.at).addScaledVector(daylight.from, 16)
      light.target.updateMatrixWorld()
      const camera = light.shadow.camera
      if (Math.abs(camera.right - focus.reach) > 0.05) {
        camera.left = camera.bottom = -focus.reach
        camera.right = camera.top = focus.reach
        camera.updateProjectionMatrix()
      }
    }
  })

  return <>
    <mesh ref={dome} material={material} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[10, 48, 32]} /></mesh>
    <hemisphereLight ref={air} />
    <directionalLight ref={sun} castShadow key={shadow} shadow-mapSize={[shadow, shadow]} shadow-radius={shadow / 410} shadow-bias={-0.0004}
      shadow-normalBias={0.02} shadow-camera-near={1} shadow-camera-far={40} />
  </>
}

const WHITE = new Color('#ffffff')
