// One pet in the world. The engine says how its bones lie, and this shows it.
import {
  Bone, Group, Matrix4, Mesh, MeshBasicMaterial, type MeshLambertMaterial, Object3D, Skeleton, SkinnedMesh, Vector3,
  type BufferGeometry, type Camera, type Material, type Texture,
} from 'three'
import { furMaterial, furUniforms, groomShells, shellsOf, type FurUniforms } from '@/world/fur'
import { glossMaterial } from '@/world/gloss'
import { drawing } from '@/world/quality'
import { view } from '@/world/view'
import type { Coat, Kind } from './kinds'
import { coatOf, loadModel, simpleOf, type Model } from './models'

const FUR = { cat: 0.03, dog: 0.026, rabbit: 0.036, guinea_pig: 0.044 }
const WIPE_SECONDS = 1.3
/** The longest hairs of a pet, compared with those on its back. */
const LONGEST = 1.25
/** Up to so many pixels between feet and ears nobody sees the difference between simple and fine fur. */
const SMALL = 260

/** The engine writes finished matrices, so there is nothing left to work out. */
class ReadySkeleton extends Skeleton {
  constructor(count: number) {
    super(Array.from({ length: count }, () => new Bone()))
    this.computeBoneTexture()
  }
  override update() {}
  bend(matrices: Float32Array) {
    this.boneMatrices!.set(matrices)
    this.boneTexture!.needsUpdate = true
  }
}

class PetMesh extends SkinnedMesh {
  constructor(geometry: BufferGeometry, material: Material, far: number, skeleton: Skeleton) {
    super(geometry, material)
    this.frustumCulled = false
    this.matrixAutoUpdate = false
    this.skeleton = skeleton
    // The numbers in the file go from -1 to 1. This brings them back to their real size.
    this.bindMatrix = new Matrix4().makeScale(far, far, far)
    this.bindMatrixInverse = new Matrix4()
  }
  override updateMatrixWorld(force?: boolean) {
    Object3D.prototype.updateMatrixWorld.call(this, force)
  }
}

/** The fur of a pet: its skin and the layers over it. */
type Coated = { skin: PetMesh, fur: PetMesh, uniforms: FurUniforms, materials: MeshLambertMaterial[] }

export class Figure extends Group {
  readonly kind: Kind
  coat: Coat
  private readonly model: Model
  private readonly bent: ReadySkeleton
  private readonly turned = new Group()
  /** With every hair of the texture. */
  private readonly fine: Coated | null
  /** For weaker graphics chips, while the pet is small in the picture. */
  private readonly simple: Coated | null
  private wiping = false

  /** @param isClose the camera comes so near that the fur has to be as fine as it can be. */
  static async of(kind: Kind, { coat = 'natural', isClose = false }: { coat?: Coat, isClose?: boolean } = {}) {
    return new Figure(await loadModel(kind), coat, isClose)
  }

  private constructor(model: Model, coat: Coat, isClose: boolean) {
    super()
    this.model = model
    this.kind = model.kind
    this.coat = coat
    this.bent = new ReadySkeleton(model.joints.length)
    this.turned.matrixAutoUpdate = false
    const map = coatOf(model, coat)
    const part = (name: string) => model.parts.find(it => it.name === name)!
    const fur = part('fur')
    const look = { length: FUR[model.kind], density: 4.2, soft: 0.3, root: 0.74, streak: new Vector3(0.9, 0.45, 0.35), far: fur.far, vertexColors: true, lengths: true }
    const add = (geometry: BufferGeometry, material: Material, far: number) => {
      const mesh = new PetMesh(geometry, material, far, this.bent)
      mesh.receiveShadow = true
      this.turned.add(mesh)
      return mesh
    }
    const wrap = (geometry: BufferGeometry, map: Texture | null): Coated => {
      const uniforms = furUniforms({ ...look, map })
      const materials = [furMaterial({ ...look, map }, uniforms, false), furMaterial({ ...look, map }, uniforms, true)]
      const skin = add(geometry, materials[0], fur.far)
      skin.castShadow = true
      return { skin, fur: add(shellsOf(geometry), materials[1], fur.far), uniforms, materials }
    }
    this.fine = isClose || !drawing.isSimple ? wrap(fur.geometry, map) : null
    if (drawing.isSimple) {
      const { geometry, color } = simpleOf(model, coat)
      this.simple = wrap(geometry.clone().setAttribute('color', color), null)
    }
    else this.simple = null
    add(part('gloss').geometry, glossMaterial(map), part('gloss').far)
    const shade = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, opacity: 0.34 })
    const shadow = add(part('shadow').geometry, shade, part('shadow').far)
    shadow.renderOrder = -3
    shadow.receiveShadow = false
    this.add(this.turned)
  }

  /** Takes over what the engine has worked out for this moment. */
  pose(bones: Float32Array, root: Float32Array) {
    this.bent.bend(bones)
    this.turned.matrix.fromArray(root)
    this.turned.matrixWorldNeedsUpdate = true
  }

  /** The new colour runs up the fur from the paws to the ears. */
  wear(coat: Coat) {
    if (coat === this.coat) return
    this.settle()
    this.coat = coat
    if (this.simple) for (const { geometry } of [this.simple.skin, this.simple.fur]) geometry.setAttribute('color', simpleOf(this.model, coat).color)
    if (!this.fine) return
    this.fine.uniforms.uNext.value = coatOf(this.model, coat)
    this.fine.uniforms.uWipe.value = 0.001
    this.wiping = true
  }

  /** The wipe is over, or another one begins. */
  private settle() {
    if (!this.wiping || !this.fine) return
    for (const material of this.fine.materials) material.map = this.fine.uniforms.uNext.value
    this.fine.uniforms.uWipe.value = 0
    this.wiping = false
  }

  /** Makes the fur as good as the camera can see it. */
  groom(seconds: number, camera: Camera) {
    if (this.wiping && this.fine) {
      this.fine.uniforms.uWipe.value += seconds / WIPE_SECONDS
      if (this.fine.uniforms.uWipe.value >= 1) this.settle()
    }
    const high = this.scale.y * view.pixels / middle.setFromMatrixPosition(this.matrixWorld).distanceTo(camera.position)
    const isSimple = !!this.simple && !this.wiping && (!this.fine || high < SMALL)
    for (const [coated, isShown] of [[this.simple, isSimple], [this.fine, !isSimple]] as const) {
      if (!coated) continue
      coated.skin.visible = coated.fur.visible = isShown
      if (isShown) groomShells([coated.fur], coated.uniforms, camera, this.scale.y * LONGEST)
    }
  }
}

const middle = new Vector3()
