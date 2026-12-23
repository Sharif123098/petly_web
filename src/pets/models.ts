// Loads the pets' models. tools/pack-pets.mjs makes these files from those of the app.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace,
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
export type Model = {
  kind: Kind, joints: string[], parts: Part[], coats: Map<Coat, Texture>, picture: ImageBitmap,
  /** See [simpleOf]. */
  simple?: { geometry: BufferGeometry, corners: Uint16Array, colors: Map<Coat, BufferAttribute> },
}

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

/**
 * The fur of a pet that is small in the picture. In the model each little square has a corner of its own at every
 * place, because it also has its own part of the texture. Here they share their corners, which are a quarter as
 * many, and each corner knows its colour.
 */
export function simpleOf(model: Model, coat: Coat) {
  const { geometry } = model.parts.find(it => it.name === 'fur')!
  const { position, normal, skinIndex, skinWeight, furry } = geometry.attributes
  if (!model.simple) {
    const known = new Map<string, number>()
    const firsts: number[] = []
    const corners = new Uint16Array(position.count)
    for (let i = 0; i < position.count; i++) {
      const of = (it: typeof position) => Array.from(it.array.subarray(i * it.itemSize, (i + 1) * it.itemSize) as Uint8Array).join()
      const key = [position, normal, skinIndex, skinWeight].map(it => of(it as typeof position)).join('|')
      if (!known.has(key)) known.set(key, firsts.push(i) - 1)
      corners[i] = known.get(key)!
    }
    const simple = new BufferGeometry()
    for (const [name, all] of Object.entries({ position, normal, skinIndex, skinWeight, furry })) {
      const size = all.itemSize
      const some = new (all.array.constructor as Uint8ArrayConstructor)(firsts.length * size)
      firsts.forEach((from, to) => some.set(all.array.subarray(from * size, (from + 1) * size) as Uint8Array, to * size))
      simple.setAttribute(name, new BufferAttribute(some, size, all.normalized))
    }
    simple.setIndex(new BufferAttribute(Uint16Array.from(geometry.index!.array, it => corners[it]), 1))
    model.simple = { geometry: simple, corners, colors: new Map() }
  }
  const { geometry: simple, corners, colors } = model.simple
  if (!colors.has(coat)) colors.set(coat, colorsOf(geometry, coatOf(model, coat), corners, simple.attributes.position.count))
  return { geometry: simple, color: colors.get(coat)! }
}

/** What the texture shows around each corner. */
function colorsOf(geometry: BufferGeometry, texture: Texture, corners: Uint16Array, count: number) {
  const canvas = texture.image as HTMLCanvasElement
  const { data, width, height } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
  const { uv, color } = geometry.attributes
  const index = geometry.index!
  const linear = Float32Array.from({ length: 256 }, (_, value) => new Color().setRGB(value / 255, 0, 0, SRGBColorSpace).r)
  const sums = new Float32Array(count * 4)
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    const u = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3
    const v = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3
    for (const corner of [a, b, c]) {
      const to = corners[corner] * 4
      // Not at the very corner, where the next part of the texture begins.
      for (const near of [0.25, 0.6]) {
        const x = Math.min(width - 1, Math.floor((uv.getX(corner) + (u - uv.getX(corner)) * near) * width))
        const y = Math.min(height - 1, Math.floor((uv.getY(corner) + (v - uv.getY(corner)) * near) * height))
        for (let part = 0; part < 3; part++) sums[to + part] += linear[data[(y * width + x) * 4 + part]] * color.getComponent(corner, part)
        sums[to + 3]++
      }
    }
  }
  const colors = new Uint16Array(count * 4)
  for (let i = 0; i < colors.length; i++) colors[i] = i % 4 === 3 ? 65535 : 65535 * Math.min(1, sums[i] / sums[i - i % 4 + 3])
  return new BufferAttribute(colors, 4, true)
}
