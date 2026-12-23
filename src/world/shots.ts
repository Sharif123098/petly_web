import type { Shot } from './CameraRig'

/**
 * The sets stand side by side. Where a chapter rests, nobody sees the others, but halfway to the next one there is
 * a bit of both in the picture.
 */
const ORIGINS = [0, 16, 29, 39.5, 52, 64]
export const originOf = (chapter: number) => ORIGINS[chapter]
/** So far from its middle there is still something of each set. */
const HALVES = [4.7, 5, 1.8, 1, 2.9, 4.7]
/** Half of what the camera has to see between this chapter and the next one, so that both are in the picture. */
export const gapAfter = (chapter: number) =>
  (ORIGINS[chapter + 1] - HALVES[chapter + 1] - ORIGINS[chapter] - HALVES[chapter]) / 2 + 0.9

/** How far the camera walks along the set while its chapter goes by, and how many degrees it turns around it. */
const WALKS = [[3.2, 14], [2.6, -16], [1.3, -16], [1.6, -14], [2, 12], [2.6, -10]]

/**
 * What the camera shows in each chapter. The words of the page keep to the rest of the window.
 *
 * @param way 0 where the chapter rests, less before that and more after it.
 * @param isLow there is little room above and below the pets.
 */
export function shots(chapter: number, way: number, isTall: boolean, isLow: boolean): Shot {
  const shot = restOf(chapter, isTall, isLow)
  const [walk, turn] = WALKS[chapter]
  shot.at[0] += walk * way
  shot.around += turn * way
  return shot
}

function restOf(chapter: number, isTall: boolean, isLow: boolean): Shot {
  const x = originOf(chapter)
  switch (chapter) {
    case 0: return isTall
      ? { at: [x, 1.95, 0], width: 7.6, height: 5, part: [-0.96, -0.2, 0.96, 0.72], around: 0, above: 5, lens: 30 }
      : { at: [x, 1.95, 0], width: 7.6, height: 4.7, part: [-0.8, -0.5, 0.8, 0.8], around: -4, above: 5, lens: 30 }
    case 1: return isTall
      ? { at: [x, 1.75, 0], width: 7.4, height: 4.6, part: [-1, -0.86, 1, 0.3], around: 10, above: 7, lens: 30 }
      : { at: [x, 1.62, 0], width: 10.2, height: 4.75, part: [-0.95, -0.94, 0.95, 0.44], around: 5, above: 7, lens: 28 }
    case 2: return isTall
      ? { at: [x, 0.78, 0], width: 2.9, height: 1.9, part: [-0.9, 0.05, 0.9, 0.7], around: 0, above: 9, lens: 26 }
      : { at: [x, 0.74, 0], width: 2.75, height: 1.62, part: [-0.02, -0.66, 0.96, 0.6], around: 0, above: 8, lens: 26 }
    case 3: return isTall
      ? { at: [x, 0.9, 0], width: 4.1, height: 2.1, part: [-0.98, -0.3, 0.98, 0.35], around: 0, above: 4, lens: 24 }
      : { at: [x, 0.92, 0], width: 3.9, height: 1.72, part: [-0.7, isLow ? -0.18 : -0.32, 0.7, isLow ? 0.46 : 0.42], around: 0, above: 4, lens: 24 }
    case 4: return isTall
      ? { at: [x, 2.15, 0], width: 6, height: 4.6, part: [-0.96, -0.08, 0.96, 0.72], around: 0, above: 6, lens: 28 }
      : { at: [x, 2.15, 0], width: 6, height: 4.7, part: [-0.04, isLow ? -0.62 : -0.78, 0.96, isLow ? 0.7 : 0.74], around: -10, above: 6, lens: 28 }
    default: return isTall
      ? { at: [x, 1.8, 0], width: 7.2, height: 4.5, part: [-0.96, -0.2, 0.96, 0.72], around: 0, above: 5, lens: 30 }
      : { at: [x, 1.8, 0], width: 7.4, height: 4.4, part: [-0.75, -0.42, 0.75, 0.8], around: 4, above: 5, lens: 30 }
  }
}
