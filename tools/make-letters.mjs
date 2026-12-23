// node tools/make-letters.mjs
//
// Turns the headlines that are made of fur into outlines for three.js, and finds out where on them a pet can stand.
// Run it again after changing the words below. Everything is measured in capital letters: 1 is as high as a "P".
import { readFileSync, writeFileSync } from 'node:fs'
import opentype from 'opentype.js'

const HEADLINES = {
  hero: ['Pets for', 'your PC'],
  home: ['Take us', 'home'],
}
/** From one line to the next. */
const LINE = 1.36
const TRACKING = -0.012

/** A ledge may go up and down so much, and it has to be so wide. */
const BUMPY = 0.05
const NARROWEST = 0.34
/** Pets step over gaps between letters up to this wide. */
const GAP = 0.17

const file = readFileSync(new URL('./fonts/Gabarito-Black.ttf', import.meta.url))
const font = opentype.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))
const capital = font.charToGlyph('P').getBoundingBox().y2
const round = value => Math.round(value * 1e4) / 1e4

function lineOf(text, number) {
  const glyphs = [...text].map(letter => font.charToGlyph(letter))
  let x = 0
  const letters = []
  glyphs.forEach((glyph, index) => {
    if (index) x += font.getKerningValue(glyphs[index - 1], glyph) / capital + TRACKING
    if (glyph.path.commands.length) {
      letters.push({
        letter: text[index], x: round(x), y: round(-number * LINE),
        path: glyph.path.commands.map(({ type, ...at }) => [type, ...['x1', 'y1', 'x2', 'y2', 'x', 'y']
          .filter(key => key in at).map(key => round(at[key] / capital))]),
      })
    }
    x += glyph.advanceWidth / capital
  })
  return { letters, width: round(x) }
}

/** The highest point of a letter over each hundredth of a capital. */
function skyline({ path, x, y }) {
  const points = []
  let [px, py, sx, sy] = [0, 0, 0, 0]
  const line = (toX, toY) => {
    const steps = Math.max(2, Math.ceil(Math.hypot(toX - px, toY - py) * 200))
    for (let i = 0; i <= steps; i++) points.push([px + (toX - px) * i / steps, py + (toY - py) * i / steps])
  }
  for (const [type, ...n] of path) {
    if (type === 'M') [sx, sy] = n
    else if (type === 'L') line(...n)
    else if (type === 'Q') for (let i = 0; i <= 60; i++) {
      const t = i / 60, u = 1 - t
      points.push([u * u * px + 2 * u * t * n[0] + t * t * n[2], u * u * py + 2 * u * t * n[1] + t * t * n[3]])
    }
    else if (type === 'C') for (let i = 0; i <= 60; i++) {
      const t = i / 60, u = 1 - t
      points.push([0, 1].map(k => u ** 3 * [px, py][k] + 3 * u * u * t * n[k] + 3 * u * t * t * n[2 + k] + t ** 3 * n[4 + k]))
    }
    else line(sx, sy)
    if (type === 'Z') [px, py] = [sx, sy]
    else [px, py] = n.slice(-2)
  }
  const tops = new Map()
  for (const [a, b] of points) {
    const column = Math.round((a + x) * 100)
    tops.set(column, Math.max(tops.get(column) ?? -9, b + y))
  }
  return tops
}

function ledgesOf(letters) {
  const tops = new Map(letters.flatMap(letter => [...skyline(letter)]))
  const columns = [...tops.keys()].sort((a, b) => a - b)
  const ledges = []
  let run = null
  const close = () => {
    if (run && (run.right - run.left) / 100 >= NARROWEST) ledges.push([run.left / 100, run.right / 100, round(run.top)])
    run = null
  }
  // The round tops of letters are a little lower at the sides. Only what is close to the top counts.
  for (const column of columns) {
    const top = tops.get(column)
    if (run && (column - run.right) / 100 <= GAP && Math.abs(top - run.top) <= BUMPY) {
      run.right = column
      run.top = Math.max(run.top, top)
    }
    else if (!run || (column - run.right) / 100 > GAP || top > run.top + BUMPY) {
      close()
      run = { left: column, right: column, top }
    }
  }
  close()
  return ledges
}

const made = Object.fromEntries(Object.entries(HEADLINES).map(([name, lines]) => {
  const parts = lines.map(lineOf)
  return [name, {
    text: lines.join(' '), width: Math.max(...parts.map(it => it.width)), line: LINE, lines: lines.length,
    letters: parts.flatMap(it => it.letters),
    // Pets stand on the first line. Above the others there isn't enough room.
    ledges: ledgesOf(parts[0].letters),
  }]
}))
writeFileSync(new URL('../src/world/letters.json', import.meta.url), JSON.stringify(made))
for (const [name, it] of Object.entries(made)) console.log(name, it.width, it.letters.length, JSON.stringify(it.ledges))
