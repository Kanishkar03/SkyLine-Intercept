// Pre-render streets and light spill. Tall buildings are rendered in perspective during flight.
import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { blocks, tile, inclination, river, widthAt, bridge, dry, lamp } from '../src/rendering/district'
const size = 2880,
  c = createCanvas(size, size),
  g = c.getContext('2d'),
  T = Math.PI * 2
g.translate(size / 2, size / 2)
g.scale(size / 3584, size / 3584)
g.rotate(inclination)
let seed = 202612
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
function rect(x, y, w, h, color) {
  g.fillStyle = color
  g.fillRect(x, y, w, h)
}
function beam(x, y, x2, y2, r, color) {
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(x2, y2)
  g.strokeStyle = color
  g.lineWidth = r
  g.stroke()
}
const cache = new Map()
function light(x, y, r, color, a = 1) {
  if (!cache.has(color)) {
    const l = createCanvas(96, 96),
      q = l.getContext('2d'),
      gr = q.createRadialGradient(48, 48, 0, 48, 48, 48)
    gr.addColorStop(0, color)
    gr.addColorStop(0.12, color + '98')
    gr.addColorStop(0.45, color + '32')
    gr.addColorStop(1, color + '00')
    q.fillStyle = gr
    q.fillRect(0, 0, 96, 96)
    cache.set(color, l)
  }
  g.globalAlpha = a
  g.drawImage(cache.get(color), x - r, y - r, r * 2, r * 2)
  g.globalAlpha = 1
}
rect(-2500, -2500, 5000, 5000, '#0d1931')
for (let i = -20; i < 20; i++)
  for (let j = -20; j < 20; j++) {
    const x = tile * i,
      y = tile * j
    const tint = lamp[Math.floor(rnd() * 5)]
    const zone = rnd()
    rect(x + 5, y + 5, 106, 106, '#1e2e43')
    const nx = rnd() < 0.67 ? 4 : 3,
      ny = zone > 0.4 ? 4 : 2
    for (let k = 0; k < nx; k++)
      for (let m = 0; m < ny; m++) {
        const w = 101 / nx - 2 - rnd() * 5,
          h = 101 / ny - 2 - rnd() * 4,
          a = x + 8 + (k * 101) / nx,
          b = y + 8 + (m * 101) / ny
        rect(a - 2, b + 2, w + 3, h + 3, '#060e20')
        rect(a, b, w, h, ['#203154', '#151d37', '#142343', '#1b2642', '#0d1528'][Math.floor(rnd() * 5)])
        rect(a, b, w, 1, '#637798')
        for (let n = 0; n < 5; n++) {
          const u = a + 2 + rnd() * (w - 8),
            v = b + 2 + rnd() * (h - 9)
          rect(u - 1, v + 1, 5, 6, '#071125')
          rect(u, v, 5, 5, '#32405d')
          rect(u + 1, v + 1, 3, 3, '#1a2a41')
        }
        for (let v = 1; v < h - 1; v += 3)
          if (rnd() > 0.58) rect(a - 1, b + v, 1.5, 1.5, rnd() > 0.5 ? tint : '#a3c9f9')
        if (rnd() > 0.7) {
          rect(a, b + h, w, 1, tint)
          light(a + w / 2, b + h, w, tint, 0.36)
        }
      }
    for (let k = 0; k < tile; k += 17) {
      for (const [a, b] of [
        [x + 4, y + k],
        [x + k, y + 4],
      ]) {
        const l = i % 3 === 0 ? '#ffad63' : j % 3 === 0 ? '#67cfff' : '#ffc073'
        light(a, b, 14, l, 0.61)
        rect(a - 0.75, b - 0.75, 1.6, 1.6, '#fff3bd')
      }
      rect(x + k, y, 4, 0.6, '#ffefd895')
      rect(x, y + k, 0.6, 4, '#ffefd880')
    }
    if (zone < 0.025) {
      const a = x + 58,
        b = y + 58
      light(a, b, 120, tint, 0.25)
      for (const r of [39, 35, 31, 28, 15]) {
        g.beginPath()
        g.arc(a, b, r, 0, T)
        g.lineWidth = 2
        g.strokeStyle = tint + 'a8'
        g.stroke()
      }
    }
  }
// River, flood walls, reflected lights
for (let y = -2420; y <= 2420; y++) {
  const x = river(y),
    w = widthAt(y)
  rect(x - w - 14, y, w * 2 + 28, 1.7, '#203451')
  rect(x - w, y, w * 2, 1.5, '#071933')
  for (const d of [-1, 1]) {
    rect(x + d * w, y, 2, 1.5, '#3b92d9')
    rect(x + d * (w + 7), y, 1.6, 1.5, '#ffc382')
    if (y % 24 === 0) {
      light(x + d * w, y, 28, '#00beff', 0.65)
      light(x + d * (w + 8), y, 12, '#ffb337', 0.84)
    }
    for (let k = 0; k < 9; k++) {
      const z = rnd()
      rect(x + d * w * (1 - z * z), y, rnd() * 4, 0.84, rnd() > 0.84 ? '#d0b2df30' : '#43a6d62b')
    }
  }
}
for (let b = -21; b < 22; b++)
  if (bridge(b)) {
    const y = b * tile,
      x = river(y)
    rect(x - 217, y - 11, 434, 30, '#000819a0')
    rect(x - 207, y - 10, 414, 20, '#31496b')
    for (const d of [-1, 1]) {
      rect(x - 210, y + d * 8, 420, 1.4, '#8cdffa')
      for (let a = -205; a < 206; a += 11) {
        light(x + a, y + d * 8, 13, '#21dbff', 0.7)
        rect(x + a, y + d * 8, 2, 1, '#cdfff9')
      }
    }
  }
for (let j = -21; j <= 21; j++) {
  for (let i = 0; i < 630; i++) {
    const d = rnd() > 0.5 ? 1 : -1
    const x = rnd() * 4100 - 2050,
      y = j * tile
    const color = d > 0 ? '#ff5424' : '#bae5ff'
    if (dry(y, x)) {
      rect(y + d * 1.9, x, 1.35, 3, color)
      light(y + d * 2, x, 6, color, 0.39)
    }
    if (bridge(j) || dry(x, y)) {
      rect(x, y + d * 2, 3, 1.35, color)
      light(x, y + d * 2, 6, color, 0.46)
    }
  }
}
for (const { x, y, color, w, d } of blocks()) {
  rect(x - w - 7, y - d - 7, 2 * w + 14, 2 * d + 14, '#08132d')
  light(x, y, 89, color, 0.6)
}
for (let i = 0; i < 360; i++)
  light(
    rnd() * 4200 - 2100,
    rnd() * 4200 - 2100,
    rnd() * 230 + 30,
    ['#224fe0', '#a538ce', '#177abe', '#06091d'][i % 4],
    0.15,
  )
writeFileSync('public/city.webp', c.toBuffer('image/webp', 78))
