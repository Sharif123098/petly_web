import type { Coat } from './kinds'

// The coats from the app's shop: PetDye.kt, for the pixels of a canvas. Dark fur becomes the first colour, most
// of it the second and white fur the third, so stripes, spots and bellies all stay.
const DYES: Record<Exclude<Coat, 'natural'>, [number, number, number]> = {
  rose: [0x8a4560, 0xe8a0b4, 0xfff0f1],
  gold: [0x7a4b0c, 0xf0b020, 0xffe68f],
  moon: [0x3e4f75, 0x9bb0d6, 0xf3f7ff],
  midnight: [0x1a1733, 0x4b4480, 0xb4aadf],
}

/** So bright is most of the fur, its darkest and its lightest parts, from 0 to 255. */
const USUAL = 155
const DARKEST = 30
const LIGHTEST = 240

const channels = (color: number) => [color >> 16 & 255, color >> 8 & 255, color & 255]

export function dye(pixels: Uint8ClampedArray, coat: Exclude<Coat, 'natural'>) {
  const [dark, usual, light] = DYES[coat].map(channels)
  const shades = Array.from({ length: 256 }, (_, bright) => {
    const [from, to, part] = bright < USUAL
      ? [dark, usual, (bright - DARKEST) / (USUAL - DARKEST)] as const
      : [usual, light, (bright - USUAL) / (LIGHTEST - USUAL)] as const
    const share = Math.min(1, Math.max(0, part))
    return from.map((value, i) => value + (to[i] - value) * share)
  })
  for (let i = 0; i < pixels.length; i += 4) {
    const shade = shades[(pixels[i] * 77 + pixels[i + 1] * 150 + pixels[i + 2] * 29) >> 8]
    // A little of the old colour stays, so that the fur looks alive.
    for (let c = 0; c < 3; c++) pixels[i + c] = (shade[c] * 7 + pixels[i + c]) / 8
  }
}
