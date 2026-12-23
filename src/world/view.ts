// What the camera sees now. The rig writes it before anything else happens in a picture.
import { Box3, Frustum, Matrix4, Vector3, type Camera } from 'three'
import { CHAPTERS, isNear } from '@/lib/journey'
import { originOf } from './shots'

/** How big the picture of the world is on the page, and how many pixels of a screen something has that is 1 big and 1 away. */
export const view = { width: 1, height: 1, pixels: 1000 }

/** What everybody looks at now. The sun throws its shadows there. */
export const focus = { at: new Vector3(), reach: 7, x: 0, y: 0 }

/** How far each set reaches to its sides, with its shadows. */
const REACH = [9, 9, 4.5, 5, 6, 9]
const boxes = CHAPTERS.map((_, chapter) => new Box3(
  new Vector3(originOf(chapter) - REACH[chapter], -1, -6), new Vector3(originOf(chapter) + REACH[chapter], 8, 6)))
const seen = CHAPTERS.map(() => true)
const frustum = new Frustum()
const matrix = new Matrix4()

export function look(camera: Camera) {
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  boxes.forEach((box, chapter) => { seen[chapter] = isNear(chapter) && frustum.intersectsBox(box) })
}

/** Where the picture ends on the floor: on the left (-1) or on the right (1), at a certain depth of the world. */
export function edgeOf(camera: Camera, side: number, z: number) {
  const m = matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements
  return (side * (m[11] * z + m[15]) - m[8] * z - m[12]) / (m[0] - side * m[3])
}

/** Whether anything of this set can be in the picture. Nobody has to move or draw the others. */
export const isSeen = (chapter: number) => seen[chapter]
