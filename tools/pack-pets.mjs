// Makes the app's pet models small enough for a website. The app ships them as they are, with the fur as a
// PNG; here the fur becomes a WebP, and every number gets only as many bytes as it needs.
//
//   node tools/pack-pets.mjs [path to the avatar project]
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import sharp from 'sharp'

const app = resolve(process.argv[2] ?? '../avatar', 'app/src/main/assets')
const out = resolve('public/pets')
await mkdir(out, { recursive: true })

const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
const ARRAYS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }

for (const kind of ['cat', 'dog', 'rabbit', 'guinea_pig']) {
  const file = await readFile(resolve(app, `${kind}.glb`))
  const length = file.readUInt32LE(12)
  const gltf = JSON.parse(file.subarray(20, 20 + length))
  const binary = file.subarray(28 + length)

  const read = index => {
    const accessor = gltf.accessors[index]
    const view = gltf.bufferViews[accessor.bufferView]
    const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
    const Type = ARRAYS[accessor.componentType]
    const count = accessor.count * SIZES[accessor.type]
    const bytes = binary.subarray(start, start + count * Type.BYTES_PER_ELEMENT)
    return new Type(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  }

  const parts = []
  const chunks = []
  let size = 0
  const put = array => {
    const at = size
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength)
    const padded = Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4)])
    chunks.push(padded)
    size += padded.length
    return [at, array.length]
  }

  for (const primitive of gltf.meshes[0].primitives) {
    const a = primitive.attributes
    const place = read(a.POSITION)
    // A 32767th of two pet lengths is far less than a pixel.
    const far = Math.max(...place.map(Math.abs))
    const part = { material: gltf.materials[primitive.material].name, far }
    part.position = put(Int16Array.from(place, v => Math.round((v / far) * 32767)))
    part.normal = put(Int8Array.from(read(a.NORMAL), v => Math.round(v * 127)))
    part.color = put(read(a.COLOR_0))
    part.joints = put(read(a.JOINTS_0))
    part.weights = put(read(a.WEIGHTS_0))
    if (a.TEXCOORD_0 !== undefined)
      part.uv = put(Uint16Array.from(read(a.TEXCOORD_0), v => Math.round(Math.min(1, Math.max(0, v)) * 65535)))
    part.index = put(read(primitive.indices))
    parts.push(part)
  }

  const image = gltf.bufferViews[gltf.images[0].bufferView]
  const png = binary.subarray(image.byteOffset ?? 0, (image.byteOffset ?? 0) + image.byteLength)
  const webp = await sharp(png).webp({ quality: 90, effort: 6 }).toBuffer()
  const joints = gltf.skins[0].joints.map(i => gltf.nodes[i].name)

  await writeFile(resolve(out, `${kind}.bin`), Buffer.concat(chunks))
  await writeFile(resolve(out, `${kind}.webp`), webp)
  await writeFile(resolve(out, `${kind}.json`), JSON.stringify({ joints, parts }))
  console.log(kind, `${(file.length / 1024) | 0} KB ->`, `${((size + webp.length) / 1024) | 0} KB`,
    `(fur ${(webp.length / 1024) | 0} KB)`)
}
