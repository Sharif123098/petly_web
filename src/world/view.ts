// What the camera sees now. The rig writes it before anything else happens in a picture.
import { Box3, Frustum, Matrix4, Vector3, type Camera } from 'three'
import { CHAPTERS, isNear } from '@/lib/journey'
import { originOf } from './shots'

/** How big the picture of the world is on the page, and how many pixels of a screen something has that is 1 big and 1 away. */
export const view = { width: 1, height: 1, pixels: 1000 }

/** What everybody looks at now. The sun throws its shadows there. */
export const focus = { at: new Vector3(), reach: 7, x: 0, y: 0 }

/** How far each set reaches to its sides, with its shadows. */
const REACH = [9, 11, 5, 6, 6.5, 9]
const boxes = CHAPTERS.map((_, chapter) => new Box3(
  new Vector3(originOf(chapter) - REACH[chapter], -1, -6), new Vector3(originOf(chapter) + REACH[chapter], 8, 6)))
const seen = CHAPTERS.map(() => true)
const frustum = new Frustum()
const matrix = new Matrix4()

export function look(camera: Camera) {
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  boxes.forEach((box, chapter) => { seen[chapter] = isNear(chapter) && frustum.intersectsBox(box) })
}

/** Whether anything of this set can be in the picture. Nobody has to move or draw the others. */
export const isSeen = (chapter: number) => seen[chapter]
