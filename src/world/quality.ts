// How much this computer can draw. It begins with a guess, and goes down when frames take too long.

export type Quality = {
  level: 0 | 1 | 2
  /** Layers of fur. */
  shells: number
  /** The most pixels of the world for each pixel of the page. */
  pixels: number
  shadow: number
  /** Whether every layer of fur gets shadows, or only the skin. */
  deepShadows: boolean
  effects: boolean
}

export const QUALITIES: Quality[] = [
  { level: 0, shells: 7, pixels: 0.8, shadow: 1024, deepShadows: false, effects: false },
  { level: 1, shells: 11, pixels: 1, shadow: 1024, deepShadows: false, effects: false },
  { level: 2, shells: 22, pixels: 1.75, shadow: 2048, deepShadows: true, effects: true },
]

/** Read by every piece of fur on every frame, so a change reaches all of it at once. */
export const drawing = { shells: QUALITIES[1].shells, deepShadows: false }

const asked = () => new URLSearchParams(location.search).get('quality')
export const isFixed = () => !!asked()

/** What draws the world: graphics chips that are part of the processor share its memory and get less to do. */
function chip() {
  const gl = document.createElement('canvas').getContext('webgl2')
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  const name = String(info ? gl!.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER) ?? '')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return name
}

export function guessQuality(): Quality {
  const wanted = asked()
  if (wanted && wanted in QUALITIES) return QUALITIES[Number(wanted)]
  const name = chip()
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return QUALITIES[0]
  const isStrong = /nvidia|geforce|rtx|radeon (rx|pro)|arc|apple (m\d|gpu)/i.test(name)
  const isPhone = matchMedia('(pointer: coarse)').matches
  return QUALITIES[isStrong && !isPhone ? 2 : 1]
}
