// The windows of a small desktop. Their contents are painted once, and then they are solid things in the world.
import { CanvasTexture, SRGBColorSpace } from 'three'

export type App = 'notes' | 'photos' | 'music' | 'chat' | 'calendar' | 'mail'

const INK = '#1a1733'
const FONT = '"Gabarito Variable", system-ui, sans-serif'
export const BAR = 46

type Brush = CanvasRenderingContext2D

const COLORS: Record<App, { bar: string, page: string, name: string }> = {
  notes: { bar: '#f0b020', page: '#fff6dd', name: 'Notes' },
  photos: { bar: '#9bb0d6', page: '#f3f7ff', name: 'Photos' },
  music: { bar: '#e8a0b4', page: '#fff0f1', name: 'Music' },
  chat: { bar: '#4b4480', page: '#f1eefc', name: 'Chat' },
  calendar: { bar: '#e98b62', page: '#fff3ec', name: 'Calendar' },
  mail: { bar: '#7f9be0', page: '#f3f7ff', name: 'Mail' },
}
export const colorOf = (app: App) => COLORS[app].bar

function round(g: Brush, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) {
  g.fillStyle = fill
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fill()
}

function words(g: Brush, text: string, x: number, y: number, size: number, weight = 500, fill = INK) {
  g.fillStyle = fill
  g.font = `${weight} ${size}px ${FONT}`
  g.fillText(text, x, y)
}

function hills(g: Brush, x: number, y: number, w: number, h: number, sky: [string, string], land: [string, string], sun: string) {
  g.save()
  g.beginPath()
  g.roundRect(x, y, w, h, 14)
  g.clip()
  const air = g.createLinearGradient(0, y, 0, y + h)
  air.addColorStop(0, sky[0])
  air.addColorStop(1, sky[1])
  g.fillStyle = air
  g.fillRect(x, y, w, h)
  g.fillStyle = sun
  g.beginPath()
  g.arc(x + w * 0.68, y + h * 0.4, h * 0.15, 0, 7)
  g.fill()
  land.forEach((color, index) => {
    g.fillStyle = color
    g.beginPath()
    g.ellipse(x + w * (index ? 0.8 : 0.25), y + h * (1.12 + index * 0.06), w * 0.62, h * 0.5, 0, 0, 7)
    g.fill()
  })
  g.restore()
}

const PAGES: Record<App, (g: Brush, w: number, h: number) => void> = {
  notes(g, w) {
    words(g, 'Today', 30, 104, 40, 700)
    const tasks: [string, boolean][] = [['Answer the emails', true], ['Water the plants', true], ['Pet the cat', false], ['Pet the cat again', false]]
    tasks.forEach(([task, done], i) => {
      const y = 158 + i * 50
      round(g, 30, y - 22, 28, 28, 9, done ? '#f0b020' : '#f3dfae')
      if (done) {
        g.strokeStyle = '#fff'
        g.lineWidth = 4.5
        g.lineCap = 'round'
        g.beginPath()
        g.moveTo(37, y - 8)
        g.lineTo(43, y - 2)
        g.lineTo(52, y - 14)
        g.stroke()
      }
      words(g, task, 74, y, 26, 500, done ? '#1a173377' : INK)
      if (done) {
        g.fillStyle = '#1a173355'
        g.fillRect(74, y - 9, Math.min(g.measureText(task).width, w - 100), 2.5)
      }
    })
  },
  photos(g, w, h) {
    const [wide, high] = [(w - 76) / 2, (h - BAR - 72) / 2]
    hills(g, 24, BAR + 24, wide, high, ['#8e9fe0', '#ffc9bd'], ['#7d6bb0', '#5b4c8f'], '#fff0d8')
    hills(g, 48 + wide, BAR + 24, wide, high, ['#5f93f0', '#dfeaff'], ['#74b58a', '#4d9470'], '#fffbe8')
    hills(g, 24, BAR + 48 + high, wide, high, ['#f08c4e', '#ffd98a'], ['#b2583f', '#7f3a3d'], '#fff0c8')
    hills(g, 48 + wide, BAR + 48 + high, wide, high, ['#0c0a26', '#40357c'], ['#262055', '#1a1642'], '#e9ecff')
  },
  music(g, w, h) {
    const side = h - BAR - 56
    hills(g, 28, BAR + 28, side, side, ['#8a4560', '#f7b7c4'], ['#5b2c48', '#40203a'], '#ffe68f')
    const x = side + 56
    words(g, 'Purr', x, BAR + 66, 38, 700)
    if (h > 240) words(g, 'Milo and the Paws', x, BAR + 100, 22, 500, '#1a1733aa')
    const room = w - x - 30
    for (let i = 0; i < 26; i++) {
      const tall = 12 + Math.abs(Math.sin(i * 1.7) * 30 + Math.sin(i * 0.6) * 22)
      round(g, x + i * room / 26, h - 62 - tall / 2, room / 26 - 5, tall, 4, i < 11 ? '#8a4560' : '#e8a0b4aa')
    }
  },
  chat(g, w, h) {
    round(g, 26, BAR + 26, w * 0.6, 50, 22, '#dcd5f6')
    words(g, 'Are you still working?', 46, BAR + 59, 23)
    round(g, w * 0.4 - 26, BAR + 92, w * 0.6, 50, 22, '#4b4480')
    words(g, 'A dog sits on my chat', w * 0.4 - 6, BAR + 125, 23, 500, '#fff')
    if (h > 250) {
      round(g, 26, BAR + 158, w * 0.34, 50, 22, '#dcd5f6')
      words(g, 'Send a photo', 46, BAR + 191, 23)
    }
  },
  calendar(g, w, h) {
    words(g, 'This week', 30, BAR + 54, 34, 700)
    const [wide, high] = [(w - 60) / 7, (h - BAR - 96) / 3]
    for (let i = 0; i < 21; i++) {
      const [x, y] = [30 + i % 7 * wide, BAR + 76 + Math.floor(i / 7) * high]
      round(g, x + 3, y + 3, wide - 6, high - 6, 9, [2, 9, 10, 17].includes(i) ? '#e98b62' : '#f8dccd')
    }
  },
  mail(g, w, h) {
    for (let i = 0; BAR + 24 + i * 58 < h - 44; i++) {
      const y = BAR + 24 + i * 58
      g.fillStyle = ['#e8a0b4', '#f0b020', '#7f9be0', '#4b4480'][i % 4]
      g.beginPath()
      g.arc(50, y + 20, 18, 0, 7)
      g.fill()
      round(g, 84, y + 4, w * (0.34 + i % 3 * 0.08), 13, 6, '#1a1733')
      round(g, 84, y + 25, w * (0.62 - i % 2 * 0.12), 11, 5, '#1a173333')
    }
  },
}

/** A picture of a window that is [width] and [height] in the world. */
export function paintWindow(app: App, width: number, height: number) {
  const [w, h] = [Math.round(width * 220), Math.round(height * 220)]
  const canvas = document.createElement('canvas')
  canvas.width = w * 1.5
  canvas.height = h * 1.5
  const g = canvas.getContext('2d')!
  g.scale(1.5, 1.5)
  const { bar, page, name } = COLORS[app]
  g.fillStyle = page
  g.fillRect(0, 0, w, h)
  g.fillStyle = bar
  g.fillRect(0, 0, w, BAR)
  const light = ['chat'].includes(app) ? '#ffffff' : INK
  words(g, name, 24, 31, 23, 700, light)
  // The three buttons of every window, and the last one closes it.
  g.strokeStyle = light
  g.lineWidth = 3
  g.lineCap = 'round'
  const y = BAR / 2
  g.beginPath()
  g.moveTo(w - 122, y)
  g.lineTo(w - 108, y)
  g.moveTo(w - 41, y - 7)
  g.lineTo(w - 27, y + 7)
  g.moveTo(w - 27, y - 7)
  g.lineTo(w - 41, y + 7)
  g.stroke()
  g.beginPath()
  g.roundRect(w - 81, y - 7, 14, 14, 3)
  g.stroke()
  PAGES[app](g, w, h)
  return asTexture(canvas)
}

/** The bar at the bottom of the screen, seen from the front. */
export function paintTaskbar(width: number, height: number) {
  const [w, h] = [Math.round(width * 130), Math.round(height * 130)]
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')!
  g.fillStyle = '#2a2453'
  g.fillRect(0, 0, w, h)
  const icons = ['#9bb0d6', '#f0b020', '#e8a0b4', '#7f9be0', '#e98b62', '#b4aadf', '#74b58a']
  const size = h * 0.52
  icons.forEach((color, i) => {
    const x = w / 2 + (i - (icons.length - 1) / 2) * size * 1.55 - size / 2
    if (i === 0) for (let k = 0; k < 4; k++) round(g, x + k % 2 * size * 0.53, h * 0.24 + Math.floor(k / 2) * size * 0.53, size * 0.46, size * 0.46, 4, color)
    else round(g, x, h * 0.24, size, size, size * 0.28, color)
    if (i === 1 || i === 3) round(g, x + size * 0.3, h * 0.87, size * 0.4, 5, 2, '#fff')
  })
  return asTexture(canvas)
}

function asTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}
