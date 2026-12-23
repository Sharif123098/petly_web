// The light at any hour of the day.
import { Color, Vector3 } from 'three'

type Light = {
  hour: number, top: string, horizon: string, ground: string, sun: string, power: number, sky: number, stars: number,
  /** Where the sun or the moon stands, measured from the middle of the scene in half windows, and its size in degrees. */
  disc: [x: number, y: number, size: number],
}

const LIGHTS: Light[] = [
  { hour: 0, top: '#0d0b2c', horizon: '#352f78', ground: '#1d1a49', sun: '#b7c4ff', power: 1.9, sky: 0.85, stars: 1, disc: [-0.44, 0.52, 3.2] },
  { hour: 4.6, top: '#191648', horizon: '#6a4d92', ground: '#352c63', sun: '#c2bfff', power: 1.6, sky: 0.85, stars: 0.75, disc: [-0.44, 0.1, 3.2] },
  { hour: 6.7, top: '#5a6fd6', horizon: '#ffab8c', ground: '#f0928d', sun: '#ffdcb8', power: 2.9, sky: 0.95, stars: 0, disc: [-0.86, 0.3, 6.5] },
  { hour: 10.2, top: '#4c84f0', horizon: '#c9deff', ground: '#a4c2f7', sun: '#fff0d8', power: 2.6, sky: 1, stars: 0, disc: [0.3, 0.42, 5.2] },
  { hour: 13.4, top: '#3f7deb', horizon: '#aecfff', ground: '#8db4f5', sun: '#fff7ea', power: 2.5, sky: 1, stars: 0, disc: [0, 0.2, 7.6] },
  { hour: 17.9, top: '#e8743f', horizon: '#ffb95a', ground: '#f0a044', sun: '#ffdf9e', power: 2.8, sky: 0.85, stars: 0, disc: [0, 0.16, 8.2] },
  { hour: 19.8, top: '#3f2f80', horizon: '#ef7466', ground: '#8d4374', sun: '#ff9a72', power: 1.9, sky: 0.75, stars: 0.15, disc: [0.1, -0.2, 7.5] },
  { hour: 21.4, top: '#15123f', horizon: '#4b3f90', ground: '#2a2463', sun: '#b7c4ff', power: 1.8, sky: 0.85, stars: 0.85, disc: [-0.44, 0.1, 3.2] },
  { hour: 24, top: '#0d0b2c', horizon: '#352f78', ground: '#1d1a49', sun: '#b7c4ff', power: 1.9, sky: 0.85, stars: 1, disc: [-0.44, 0.52, 3.2] },
]

const ready = LIGHTS.map(it => ({
  ...it, top: new Color(it.top), horizon: new Color(it.horizon), ground: new Color(it.ground), sun: new Color(it.sun),
}))

export const daylight = {
  top: new Color(), horizon: new Color(), ground: new Color(), sun: new Color(),
  power: 1, sky: 1, stars: 0,
  disc: new Vector3(), seen: 1,
  /** Where the light comes from: the sun, or the moon at night. */
  from: new Vector3(0, 1, 0),
}

const NEXT = new Vector3()
const smooth = (t: number) => t * t * (3 - 2 * t)

export function shineAt(time: number) {
  const hour = (time % 24 + 24) % 24
  const next = Math.max(1, ready.findIndex(it => it.hour > hour))
  const [a, b] = [ready[next - 1], ready[next]]
  const t = smooth((hour - a.hour) / (b.hour - a.hour))
  for (const color of ['top', 'horizon', 'ground', 'sun'] as const) daylight[color].lerpColors(a[color], b[color], t)
  for (const number of ['power', 'sky', 'stars'] as const) daylight[number] = a[number] + (b[number] - a[number]) * t

  daylight.disc.set(...a.disc).lerp(NEXT.set(...b.disc), t)

  // The sun goes over the page from the left to the right between 5 and 20 o'clock, and then the moon does.
  const isDay = hour > 5 && hour < 20.4
  const way = isDay ? (hour - 5) / 15.4 : ((hour + 24 - 20.4) % 24) / 8.6
  const angle = Math.PI * (0.13 + 0.74 * way)
  daylight.from.set(-Math.cos(angle), 0.3 + Math.sin(angle) * 0.85, 0.62).normalize()
  // Around the change nobody should see the light jump.
  const change = Math.min(Math.abs(hour - 5), Math.abs(hour - 20.4))
  daylight.power *= smooth(Math.min(1, change / 0.7))
  daylight.seen = smooth(Math.min(1, change / 0.6))
}
