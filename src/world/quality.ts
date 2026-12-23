// How much this computer can draw. It begins with a guess, and goes down when pictures take too long.

export type Quality = {
  /** Layers of fur for each pixel that a hair is long, and the most of them. */
  fur: number
  most: number
  /** The most pixels of the world for each pixel of the page, and the most millions of them altogether. */
  sharp: number
  millions: number
  /** How many pixels wide the picture is that knows where shadows fall. */
  shadow: number
}

/** Each step looks like the one above it, only a little coarser. None of them needs other shaders, so changing is quick. */
export const QUALITIES: Quality[] = [
  { fur: 0.4, most: 6, sharp: 1, millions: 0.55, shadow: 1024 },
  { fur: 0.55, most: 10, sharp: 1.6, millions: 1.1, shadow: 1024 },
  { fur: 0.7, most: 16, sharp: 1.6, millions: 1.7, shadow: 1024 },
  { fur: 1, most: 22, sharp: 2, millions: 3.7, shadow: 2048 },
]

/** Read by every piece of fur on every picture, so a change reaches all of it at once. */
export const drawing = {
  level: 2, quality: QUALITIES[2],
  /** Who smooths the edges: the graphics chip while it draws, one look over the finished picture, or nobody. */
  smooths: 'chip' as 'chip' | 'after' | 'nobody',
  /** Weaker chips get simpler shadows on the fur, and simpler pets as long as these are small in the picture. */
  isSimple: false,
}

export function draw(level: number) {
  drawing.level = level
  drawing.quality = QUALITIES[level]
}

/** "?quality=0" to "?quality=3" and "?edges=chip", "after" or "nobody" fix both, for tests. */
const asked = (name = 'quality') => new URLSearchParams(location.search).get(name)
export const isFixed = () => !!asked()

/** Pixels of the world for each pixel of a page of this size. */
export function sharpness(width: number, height: number) {
  const { sharp, millions } = drawing.quality
  return Math.min(window.devicePixelRatio, sharp, Math.sqrt(millions * 1e6 / Math.max(1, width * height)))
}

/** What draws the world: graphics chips that are part of the processor share its memory and get less to do. */
function chip() {
  const gl = document.createElement('canvas').getContext('webgl2')
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  const name = String(info ? gl!.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER) ?? '')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return name
}

export function guess() {
  const name = chip()
  const isStrong = /nvidia|geforce|rtx|radeon (rx|pro)|\barc\b|apple (m\d|gpu)/i.test(name)
  const isPhone = matchMedia('(pointer: coarse)').matches
  const isNone = /swiftshader|llvmpipe|software|basic render/i.test(name)
  drawing.smooths = isNone ? 'nobody' : isStrong || isPhone ? 'chip' : 'after'
  drawing.isSimple = !isStrong
  const edges = asked('edges')
  if (edges === 'chip' || edges === 'after' || edges === 'nobody') drawing.smooths = edges
  const wanted = asked()
  draw(wanted && wanted in QUALITIES ? Number(wanted) : isNone ? 0 : isPhone ? 1 : isStrong ? 3 : 2)
}
