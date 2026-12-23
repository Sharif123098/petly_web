// Loads the pets' models. tools/pack-pets.mjs makes these files from those of the app.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace,
  type Texture, type TypedArray,
} from 'three'
import { dye } from './dye'
import type { Coat, Kind } from './kinds'

type Range = [at: number, count: number]
type PartFile = {
  material: 'fur' | 'gloss' | 'shadow', far: number, position: Range, normal: Range, color: Range, joints: Range,
  weights: Range, uv?: Range, index: Range,
}
export type Part = { name: PartFile['material'], far: number, geometry: BufferGeometry }
export type Model = { kind: Kind, joints: string[], parts: Part[], coats: Map<Coat, Texture>, picture: ImageBitmap }

const loading = new Map<Kind, Promise<Model>>()

export function loadModel(kind: Kind) {
  if (!loading.has(kind)) loading.set(kind, load(kind))
  return loading.get(kind)!
}

async function load(kind: Kind): Promise<Model> {
  const url = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/pets/${kind}`
  const [contents, numbers, picture] = await Promise.all([
    get(`${url}.json`).then(it => it.json() as Promise<{ joints: string[], parts: PartFile[] }>),
    get(`${url}.bin`).then(it => it.arrayBuffer()),
    get(`${url}.webp`).then(it => it.blob()).then(it => createImageBitmap(it)),
  ])
  return {
    kind,
    joints: contents.joints,
    parts: contents.parts.map(part => {
      const geometry = geometryOf(part, numbers)
      if (part.material === 'fur') geometry.setAttribute('furry', furLengths(geometry, contents.joints, part.far))
      return { name: part.material, far: part.far, geometry }
    }),
    coats: new Map([['natural', textureOf(picture)]]),
    picture,
  }
}

async function get(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} is missing (${response.status})`)
  return response
}

function geometryOf(part: PartFile, numbers: ArrayBuffer) {
  const geometry = new BufferGeometry()
  type Numbers = new (from: ArrayBuffer, at: number, count: number) => TypedArray
  const add = (name: string, Type: Numbers, [at, count]: Range, size: number, normalized: boolean) =>
    geometry.setAttribute(name, new BufferAttribute(new Type(numbers, at, count), size, normalized))
  add('position', Int16Array, part.position, 3, true)
  add('normal', Int8Array, part.normal, 3, true)
  add('color', Uint8Array, part.color, 4, true)
  add('skinIndex', Uint8Array, part.joints, 4, false)
  add('skinWeight', Uint8Array, part.weights, 4, true)
  if (part.uv) add('uv', Uint16Array, part.uv, 2, true)
  geometry.setIndex(new BufferAttribute(new Uint16Array(numbers, ...part.index), 1))
  return geometry
}

/** How long the fur is on each part of the body, compared with the back. */
const LENGTHS: [joint: RegExp, share: number][] = [
  [/^(eye|pupil|lid|lower_lid|tongue|mouth|jaw)/, 0], [/^ear/, 0.4], [/_paw$/, 0.4], [/_(lower|heel)$/, 0.7],
  [/^head/, 0.72], [/^(neck|chest)/, 1.2], [/^tail/, 1.25],
]

/** On the face the fur is short, or it would hide the eyes and the mouth. */
function furLengths(geometry: BufferGeometry, joints: string[], far: number) {
  const { position, skinIndex, skinWeight } = geometry.attributes
  const shares = joints.map(joint => LENGTHS.find(([pattern]) => pattern.test(joint))?.[1] ?? 1)
  const isMouth = joints.map(joint => /^(mouth|jaw)/.test(joint))
  const isHead = joints.map(joint => joint === 'head')
  const muzzle = [0, 0, 0, 0]
  const weights = (vertex: number, use: (joint: number, weight: number) => void) => {
    for (let i = 0; i < 4; i++) use(skinIndex.getComponent(vertex, i), skinWeight.getComponent(vertex, i))
  }
  for (let vertex = 0; vertex < position.count; vertex++) weights(vertex, (joint, weight) => {
    if (!isMouth[joint] || !weight) return
    for (let i = 0; i < 3; i++) muzzle[i] += position.getComponent(vertex, i) * far * weight
    muzzle[3] += weight
  })
  const lengths = new Uint8Array(position.count)
  for (let vertex = 0; vertex < position.count; vertex++) {
    let length = 0
    let head = 0
    weights(vertex, (joint, weight) => {
      length += shares[joint] * weight
      if (isHead[joint]) head += weight
    })
    if (muzzle[3] && head > 0.3) {
      const away = Math.hypot(...[0, 1, 2].map(i => position.getComponent(vertex, i) * far - muzzle[i] / muzzle[3]))
      const near = Math.min(1, Math.max(0, (away - 0.07) / 0.2))
      length *= 0.12 + 0.88 * near * near * (3 - 2 * near)
    }
    lengths[vertex] = Math.round(Math.min(1, length / 1.3) * 255)
  }
  return new BufferAttribute(lengths, 1, true)
}

function textureOf(picture: ImageBitmap) {
  const canvas = document.createElement('canvas')
  canvas.width = picture.width
  canvas.height = picture.height
  canvas.getContext('2d', { willReadFrequently: true })!.drawImage(picture, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.flipY = false
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.anisotropy = 4
  return texture
}

/** The fur in another colour. Each is made when somebody first wears it. */
export function coatOf(model: Model, coat: Coat) {
  if (coat !== 'natural' && !model.coats.has(coat)) {
    const texture = textureOf(model.picture)
    const context = (texture.image as HTMLCanvasElement).getContext('2d')!
    const pixels = context.getImageData(0, 0, model.picture.width, model.picture.height)
    dye(pixels.data, coat)
    context.putImageData(pixels, 0, 0)
    model.coats.set(coat, texture)
  }
  return model.coats.get(coat)!
}
