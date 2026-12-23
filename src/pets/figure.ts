// One pet in the world. The engine says how its bones lie, and this shows it.
import {
  Bone, Group, Matrix4, Mesh, MeshBasicMaterial, type MeshLambertMaterial, Object3D, Skeleton, SkinnedMesh, Vector3,
  type BufferGeometry, type Material,
} from 'three'
import { furMaterial, furUniforms, groomShells, shellsOf, type FurUniforms } from '@/world/fur'
import { glossMaterial } from '@/world/gloss'
import type { Coat, Kind } from './kinds'
import { coatOf, loadModel, type Model } from './models'

const FUR = { cat: 0.03, dog: 0.026, rabbit: 0.036, guinea_pig: 0.044 }
const WIPE_SECONDS = 1.3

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

export class Figure extends Group {
  readonly kind: Kind
  coat: Coat
  private readonly model: Model
  private readonly bent: ReadySkeleton
  private readonly turned = new Group()
  private readonly furs: Mesh[] = []
  private readonly uniforms: FurUniforms
  private readonly skins: MeshLambertMaterial[]
  private wiping = false

  static async of(kind: Kind, coat: Coat = 'natural') {
    return new Figure(await loadModel(kind), coat)
  }

  private constructor(model: Model, coat: Coat) {
    super()
    this.model = model
    this.kind = model.kind
    this.coat = coat
    this.bent = new ReadySkeleton(model.joints.length)
    this.turned.matrixAutoUpdate = false
    const map = coatOf(model, coat)
    const part = (name: string) => model.parts.find(it => it.name === name)!
    const fur = part('fur')
    const look = { map, length: FUR[model.kind], density: 4.2, soft: 0.3, root: 0.74, streak: new Vector3(0.9, 0.45, 0.35), far: fur.far, vertexColors: true, lengths: true }
    this.uniforms = furUniforms(look)
    const skin = furMaterial(look, this.uniforms, false)
    const hairs = furMaterial(look, this.uniforms, true)
    const gloss = glossMaterial(map)
    this.skins = [skin, hairs]
    const add = (geometry: BufferGeometry, material: Material, far: number) => {
      const mesh = new PetMesh(geometry, material, far, this.bent)
      this.turned.add(mesh)
      return mesh
    }
    add(fur.geometry, skin, fur.far).castShadow = true
    this.furs.push(add(shellsOf(fur.geometry), hairs, fur.far))
    add(part('gloss').geometry, gloss, part('gloss').far)
    const shade = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, opacity: 0.55 })
    add(part('shadow').geometry, shade, part('shadow').far).renderOrder = -3
    for (const mesh of this.turned.children) if (mesh !== this.turned.children[3]) mesh.receiveShadow = true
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
    this.uniforms.uNext.value = coatOf(this.model, coat)
    this.uniforms.uWipe.value = 0.001
    this.wiping = true
  }

  /** The wipe is over, or another one begins. */
  private settle() {
    if (!this.wiping) return
    for (const skin of this.skins) skin.map = this.uniforms.uNext.value
    this.uniforms.uWipe.value = 0
    this.wiping = false
  }

  groom(seconds: number) {
    if (this.wiping) {
      this.uniforms.uWipe.value += seconds / WIPE_SECONDS
      if (this.uniforms.uWipe.value >= 1) this.settle()
    }
    for (const fur of this.furs) groomShells(fur, this.uniforms)
  }
}
