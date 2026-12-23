// Remembers for a while where a hand has gone over the furry letters, and in which direction.
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RGFormat, Vector2 } from 'three'

const WIDE = 112
const HIGH = 48
/** Seconds after which two thirds of a stroke are gone. */
const LASTS = 1.6

export class StrokeField {
  private readonly numbers = new Float32Array(WIDE * HIGH * 2)
  /** The same numbers in half the size, because many phones can't smooth bigger ones. */
  private readonly halves = new Uint16Array(WIDE * HIGH * 2)
  readonly texture = new DataTexture(this.halves, WIDE, HIGH, RGFormat, HalfFloatType)
  readonly from: Vector2
  readonly size: Vector2
  private last: { x: number, y: number } | null = null
  private isStill = true

  constructor(left: number, bottom: number, width: number, height: number) {
    this.from = new Vector2(left, bottom)
    this.size = new Vector2(width, height)
    this.texture.minFilter = this.texture.magFilter = LinearFilter
  }

  /** The hand is at this place of the world now. */
  stroke(x: number, y: number, reach: number) {
    const last = this.last
    this.last = { x, y }
    if (!last) return
    const [dx, dy] = [x - last.x, y - last.y]
    const far = Math.hypot(dx, dy)
    if (far < 0.002 || far > 3) return
    const push = Math.min(1, far * 5)
    const steps = Math.min(8, Math.ceil(far / (reach * 0.4)))
    for (let step = 1; step <= steps; step++) this.press(last.x + dx * step / steps, last.y + dy * step / steps, dx / far, dy / far, push, reach)
    this.isStill = false
  }

  leave() {
    this.last = null
  }

  private press(x: number, y: number, dx: number, dy: number, push: number, reach: number) {
    const [cellX, cellY] = [this.size.x / WIDE, this.size.y / HIGH]
    const [middleX, middleY] = [(x - this.from.x) / cellX, (y - this.from.y) / cellY]
    const [farX, farY] = [reach / cellX, reach / cellY]
    for (let j = Math.max(1, Math.floor(middleY - farY)); j <= Math.min(HIGH - 2, middleY + farY); j++) {
      for (let i = Math.max(1, Math.floor(middleX - farX)); i <= Math.min(WIDE - 2, middleX + farX); i++) {
        const far = Math.hypot((i - middleX) / farX, (j - middleY) / farY)
        if (far >= 1) continue
        const share = (1 - far * far) ** 2 * push * 0.6
        const at = (j * WIDE + i) * 2
        this.numbers[at] += (dx - this.numbers[at]) * share
        this.numbers[at + 1] += (dy - this.numbers[at + 1]) * share
      }
    }
  }

  fade(seconds: number) {
    if (this.isStill) return
    const keep = Math.exp(-seconds / LASTS)
    let most = 0
    for (let at = 0; at < this.numbers.length; at += 2) {
      this.numbers[at] *= keep
      this.numbers[at + 1] *= keep
      most = Math.max(most, Math.abs(this.numbers[at]), Math.abs(this.numbers[at + 1]))
    }
    this.isStill = most < 0.004
    for (let at = 0; at < this.numbers.length; at++) this.halves[at] = DataUtils.toHalfFloat(this.numbers[at])
    this.texture.needsUpdate = true
  }
}
