// Real fur: the same skin is drawn many times, each time a little further out, and only where a hair still is.
import {
  Data3DTexture, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, MeshLambertMaterial, RGFormat,
  RepeatWrapping, Vector2, Vector3, type BufferGeometry, type Camera, type IUniform, type Mesh, type Texture,
} from 'three'
import { drawing } from './quality'
import { view } from './view'

/** The fur looks as if it had so many layers, however few there are. */
const LAYERS = 22

const VOXELS = 64
const HAIRS = 13

let strands: Data3DTexture | null = null

/**
 * Hairs in a block of space that repeats. Red is how long the hair is that passes a point, and green is its shade.
 * Because it fills space and not a surface, it fits every body without seams.
 */
function strandTexture() {
  if (strands) return strands
  let seed = 7
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  // Five numbers for each hair: where it is in its cell, how long it is, and its shade.
  const hairs = new Float32Array(HAIRS ** 3 * 5)
  for (let i = 0; i < hairs.length; i += 5) {
    hairs[i] = random()
    hairs[i + 1] = random()
    hairs[i + 2] = random()
    hairs[i + 3] = 0.42 + random() * 0.58
    hairs[i + 4] = random()
  }
  const data = new Uint8Array(VOXELS ** 3 * 2)
  const cell = VOXELS / HAIRS
  let at = 0
  // This runs for a quarter of a million points while the visitor waits, so it is written for speed.
  for (let z = 0; z < VOXELS; z++) for (let y = 0; y < VOXELS; y++) for (let x = 0; x < VOXELS; x++) {
    const px = x / cell
    const py = y / cell
    const pz = z / cell
    const cx = Math.floor(px)
    const cy = Math.floor(py)
    const cz = Math.floor(pz)
    let nearest = 9
    let hair = 0
    for (let iz = cz - 1; iz <= cz + 1; iz++) for (let iy = cy - 1; iy <= cy + 1; iy++) {
      const row = ((iy + HAIRS) % HAIRS + (iz + HAIRS) % HAIRS * HAIRS) * HAIRS
      for (let ix = cx - 1; ix <= cx + 1; ix++) {
        const other = (row + (ix + HAIRS) % HAIRS) * 5
        const dx = ix + hairs[other] - px
        const dy = iy + hairs[other + 1] - py
        const dz = iz + hairs[other + 2] - pz
        const far = dx * dx + dy * dy + dz * dz
        if (far < nearest) {
          nearest = far
          hair = other
        }
      }
    }
    data[at++] = 255 * Math.max(0, hairs[hair + 3] * (1 - nearest * 1.15))
    data[at++] = 255 * hairs[hair + 4]
  }
  strands = new Data3DTexture(data, VOXELS, VOXELS, VOXELS)
  strands.format = RGFormat
  strands.wrapS = strands.wrapT = strands.wrapR = RepeatWrapping
  strands.minFilter = LinearMipmapLinearFilter
  strands.magFilter = LinearFilter
  strands.generateMipmaps = true
  strands.unpackAlignment = 1
  strands.needsUpdate = true
  return strands
}

export type FurLook = {
  /** How far the hairs stand out, in the size of the world. */
  length: number
  /** How often the block of hairs repeats within 1. */
  density: number
  /** What the numbers of the geometry are multiplied with. */
  far?: number
  map?: Texture | null
  color?: string
  /** Which way the hairs lie. */
  lay?: Vector3
  /** Bends the hairs wherever a hand has stroked them, see [StrokeField]. */
  field?: { texture: Texture, from: Vector2, size: Vector2 }
  /** More of this hides single hairs, which helps where they are thinner than a pixel. */
  soft?: number
  /** How bright the fur is at the skin, compared with its tips. */
  root?: number
  /** How much light and dark hairs differ. */
  tuft?: number
  /** Nobody can see the roots of hairs through all the others, so the first layer is so far out. */
  start?: number
  /** Hairs look longest where this is smallest. */
  streak?: Vector3
  vertexColors?: boolean
  /** The geometry has an attribute "furry" that says how long the hairs are. */
  lengths?: boolean
}

export type FurUniforms = Record<
  'uStrands' | 'uShells' | 'uLength' | 'uDensity' | 'uFar' | 'uLay' | 'uNext' | 'uWipe' | 'uTime' | 'uField' | 'uFieldFrom' |
  'uFieldSize' | 'uStart' | 'uRim' | 'uSoft' | 'uRoot' | 'uTuft' | 'uStreak', IUniform
>

export function furUniforms(look: FurLook): FurUniforms {
  return {
    uStrands: { value: strandTexture() },
    uShells: { value: LAYERS },
    uLength: { value: look.length },
    uDensity: { value: look.density },
    uFar: { value: look.far ?? 1 },
    uLay: { value: look.lay ?? new Vector3(0, -0.9, -0.7) },
    uNext: { value: look.map ?? null },
    uWipe: { value: 0 },
    uTime: { value: 0 },
    uField: { value: look.field?.texture ?? null },
    uFieldFrom: { value: look.field?.from ?? new Vector2() },
    uFieldSize: { value: look.field?.size ?? new Vector2(1, 1) },
    uStart: { value: look.start ?? 0.16 },
    uRim: { value: 0.35 },
    uSoft: { value: look.soft ?? 0 },
    uRoot: { value: look.root ?? 0.66 },
    uTuft: { value: look.tuft ?? 0.3 },
    uStreak: { value: look.streak ?? new Vector3(1, 0.3, 0.5) },
  }
}

/** @param shells false makes the skin under the fur, which has the same colours but no hairs. */
export function furMaterial(look: FurLook, uniforms: FurUniforms, shells: boolean) {
  // Fur doesn't shine, so the simplest light is enough. It is drawn many times.
  const material = new MeshLambertMaterial({
    map: look.map ?? null, color: look.color ?? '#ffffff', vertexColors: look.vertexColors ?? false,
    // From the skin outwards, each layer is blended over the last one. That is softer than cutting the hairs out.
    transparent: shells, depthWrite: !shells,
  })
  const wipes = !!look.map
  const field = !!look.field
  material.defines = {
    ...material.defines, LAYERS: LAYERS.toFixed(1), ...(shells && { FUR_SHELLS: '' }), ...(drawing.isSimple && { FUR_SIMPLE: '' }), ...(wipes && { FUR_WIPES: '' }), ...(field && { FUR_FIELD: '' }), ...(look.lengths && { FUR_LENGTHS: '' }),
  }
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uShells, uLength, uFar, uStart;
        uniform vec3 uLay;
        varying float vShell;
        varying vec3 vRest;
        varying vec3 vPlace;
        varying float vFurry;
        #ifdef FUR_LENGTHS
          attribute float furry;
        #endif
        #ifdef FUR_SHELLS
          // Light changes so little from one hair to the next that it is worked out for the corners only.
          varying float vSun, vSky, vEdge;
          struct DirectionalLight { vec3 direction; vec3 color; };
          struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; };
          uniform DirectionalLight directionalLights[1];
          uniform HemisphereLight hemisphereLights[1];
        #endif`)
      .replace('#include <begin_vertex>', `
        vRest = position * uFar;
        vFurry = 1.0;
        #ifdef FUR_LENGTHS
          vFurry = furry * 1.3;
        #endif
        #ifdef FUR_SHELLS
          vShell = mix(uStart, 1.0, (float(gl_InstanceID) + 0.5) / (uShells - 0.5));
          // Hairs lie along the skin and never go back into it.
          vec3 along = uLay - normal * dot(normal, uLay);
          vec3 transformed = position + (normal * (1.0 - 0.3 * vShell) + along * vShell) * vShell * uLength * vFurry / uFar;
        #else
          vShell = 0.0;
          vec3 transformed = position;
        #endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #ifdef FUR_SHELLS
          vec3 outwards = normalize(transformedNormal);
          vSun = dot(outwards, directionalLights[0].direction);
          vSky = 0.5 * dot(outwards, hemisphereLights[0].direction) + 0.5;
          vEdge = 1.0 - max(dot(outwards, normalize(-mvPosition.xyz)), 0.0);
        #endif`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform mediump sampler3D uStrands;
        uniform sampler2D uNext, uField;
        uniform vec2 uFieldFrom, uFieldSize;
        uniform float uDensity, uLength, uWipe, uTime, uRim, uSoft, uRoot, uTuft;
        uniform vec3 uStreak;
        varying float vShell;
        varying vec3 vRest;
        varying vec3 vPlace;
        varying float vFurry;
        uniform float uShells, uStart;
        #ifdef FUR_SHELLS
          varying float vSun, vSky, vEdge;
        #endif
        float furSheen = 0.0;`)
      .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>
        #if defined(FUR_SHELLS) && defined(FUR_SIMPLE) && defined(USE_SHADOWMAP)
          // Hairs hide how hard the edge of a shadow is.
          float furShadow(sampler2DShadow shadows, vec2 size, float intensity, float bias, float radius, vec4 at) {
            return mix(1.0, texture(shadows, vec3(at.xy, at.z + bias) / at.w), intensity);
          }
          #define getShadow furShadow
        #endif`)
      .replace('#include <map_fragment>', `
        vec3 lies = vec3(0.0);
        #ifdef FUR_FIELD
          vec2 comb = texture2D(uField, (vPlace.xy - uFieldFrom) / uFieldSize).xy;
          comb += 0.10 * vec2(sin(uTime * 0.9 + vPlace.x * 1.7 + vPlace.y), sin(uTime * 0.7 + vPlace.x * 1.1));
          lies = vec3(comb, 0.0);
          furSheen += dot(comb, vec2(-0.12, 0.3)) * vShell;
        #endif
        #ifdef FUR_SHELLS
          // Most of a layer is air, and nothing else is worked out there.
          float hair = texture(uStrands, (vRest - lies * uLength * 1.7 * vShell * vShell) * uDensity, uSoft).r;
          float thin = max(fwidth(hair) * 0.9, 0.16);
          if (hair + 0.15 - vShell * 0.72 < -thin) discard;
        #endif
        #include <map_fragment>
        #ifdef FUR_WIPES
          if (uWipe > 0.0) {
            vec4 other = texture2D(uNext, vMapUv);
            float ragged = texture(uStrands, vRest * 2.3).g * 0.16 + sin(vRest.x * 21.0 + vRest.z * 17.0) * 0.03;
            float line = uWipe * 1.5 - 0.12;
            float changed = 1.0 - smoothstep(line - 0.05, line, vRest.y + ragged);
            diffuseColor.rgb = mix(diffuseColor.rgb, other.rgb, changed);
            furSheen += 1.4 * (1.0 - smoothstep(0.0, 0.09, abs(vRest.y + ragged - line)));
          }
        #endif
        // Light and dark hairs in streaks along the way they lie.
        vec3 streaks = (vRest - lies * uLength * 1.6 * vShell) * uDensity * uStreak;
        float tuft = texture(uStrands, streaks * 0.7).g;
        #ifdef FUR_SHELLS
          float covers = smoothstep(-thin, thin, hair + (tuft - 0.5) * 0.3 - vShell * 0.72);
          if (covers < 0.01) discard;
          // Fewer layers have to cover more, or the fur would get thinner with them.
          diffuseColor.a = 1.0 - pow(1.0 - covers, LAYERS * (1.0 - uStart) / uShells);
        #endif
        diffuseColor.rgb *= mix(mix(0.96, uRoot, min(vFurry, 1.0)), 1.04, pow(vShell, 0.75)) * (1.0 + (tuft - 0.6) * uTuft);
`)
      .replace('#include <lights_lambert_fragment>', `
        #ifdef FUR_SHELLS
          vec3 furLight = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, vSky);
          if (vSun > 0.0) {
            float furLit = vSun;
            #ifdef USE_SHADOWMAP
              if (receiveShadow) furLit *= getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity,
                directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
            #endif
            furLight += directionalLights[0].color * furLit;
          }
          reflectedLight.directDiffuse = furLight * BRDF_Lambert(diffuseColor.rgb);
        #else
        #include <lights_lambert_fragment>`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #endif`)
      .replace('#include <opaque_fragment>', `
        // Light shines through the tips of the hairs at the outline.
        #ifdef FUR_SHELLS
          float edge = vEdge * vEdge * vEdge;
        #else
          float edge = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.0);
        #endif
        outgoingLight += (edge * uRim + furSheen) * vShell * diffuseColor.rgb;
        #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => `fur-${shells}-${wipes}-${field}-${!!look.lengths}`
  return material
}

/** The same shape, to be drawn once for every layer of fur. */
export function shellsOf(geometry: BufferGeometry, index = geometry.index) {
  const shells = new InstancedBufferGeometry()
  shells.index = index
  for (const [name, attribute] of Object.entries(geometry.attributes)) shells.setAttribute(name, attribute)
  shells.instanceCount = LAYERS
  return shells
}

/** How many layers hairs need that are [long] in the world, so that there are no gaps between them on the screen. */
function layersFor(long: number, away: number, now: number) {
  const { fur, most } = drawing.quality
  const wanted = Math.min(most, Math.max(5, Math.ceil(long * view.pixels / away * fur * 0.84)))
  // It doesn't go back and forth between two numbers while the camera moves.
  return Math.abs(wanted - now) > 1 || wanted === most ? wanted : now
}

const middle = new Vector3()

/**
 * Gives fur as many layers as can be seen from the camera.
 *
 * @param meshes all that share these [uniforms]. The first one says how far away they are.
 * @param size how much bigger the thing is than its fur says.
 */
export function groomShells(meshes: Mesh[], uniforms: FurUniforms, camera: Camera, size = 1) {
  const away = middle.setFromMatrixPosition(meshes[0].matrixWorld).distanceTo(camera.position)
  const layers = Math.min(drawing.quality.most, layersFor(uniforms.uLength.value * size, away, uniforms.uShells.value))
  for (const mesh of meshes) (mesh.geometry as InstancedBufferGeometry).instanceCount = layers
  uniforms.uShells.value = layers
}
