// Fabricate a height field and shade basalt, snow, lava and fumaroles under grazing light.
// This is run by the developer. The browser loads the finished WebP like other zones.
import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
const size = 2048,
  N = size * size
const c = createCanvas(size, size),
  g = c.getContext('2d'),
  im = g.createImageData(size, size)
let seed = 91723
const white = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const table = Float32Array.from({ length: 512 * 512 }, () => white() * 2 - 1)
const S = (x) => x * x * (3 - 2 * x),
  cl = (x) => Math.min(1, Math.max(0, x)),
  lerp = (a, b, t) => a + (b - a) * t
function n(x, y) {
  const u = Math.floor(x),
    v = Math.floor(y),
    dx = S(x - u),
    dy = S(y - v)
  const a = u & 511,
    b = (u + 1) & 511,
    c = (v & 511) << 9,
    d = ((v + 1) & 511) << 9
  return lerp(lerp(table[a + c], table[b + c], dx), lerp(table[a + d], table[b + d], dx), dy)
}
function fractal(x, y, count, gain = 0.52) {
  let sum = 0,
    w = 1
  for (let i = 0; i < count; i++) {
    sum += w * n(x, y)
    const u = x * 1.69 + y * 1.115 + 8.6
    y = y * 1.69 - x * 1.115 - 2.1
    x = u
    w *= gain
  }
  return sum
}
const heights = new Float32Array(N),
  molten = new Float32Array(N),
  heat = new Float32Array(N)
for (let i = 0; i < N; i++) {
  const x = (i % size) / size - 0.5,
    y = ((i / size) | 0) / size - 0.5
  const u = x + fractal(x * 10 - 25, y * 10, 8) * 0.027
  const v = y + fractal(x * 9 + 49, y * 9, 8) * 0.025
  const r = Math.hypot(u + 0.1, v + 0.026)
  const aa = Math.atan2(v + 0.026, u + 0.1)
  const f = fractal(u * 6, v * 6 + 91, 9, 0.565)
  const ridge = 1 - Math.abs(fractal(u * 8, v * 8 + 18, 8, 0.54))
  const slope = cl(1 - r * 3.2 + f * 0.07)
  const rim = cl((r - 0.049) * 24)
  const k = 0.56 + 0.14 * f + 0.14 * ridge + 0.055 * fractal(Math.sin(aa) * 31, Math.cos(aa) * 31, 4)
  const valley = Math.abs(v + 0.045 - Math.sin(u * 15) * 0.075)
  const streams =
    Math.min(
      r - 0.051 + 0.01 * ridge,
      Math.abs(v + 0.021 + 0.062 * Math.sin(u * 11 + 0.87)) - 0.011,
      Math.abs(u - 0.141 - 0.18 * Math.sin(v * 8)) + Math.max(0, -v - 0.23) - 0.006,
      Math.abs(v - u * 0.6 + 0.025 + 0.042 * Math.cos(u * 12)) - 0.003,
      Math.abs(v + u * 1.13 + 0.11) + Math.max(0, u + 0.025) - 0.004,
      Math.abs(v - 0.29 + 0.066 * Math.sin(u * 17)) - 0.002,
    ) +
    0.0021 * fractal(x * 131, y * 131, 5)
  const lava = cl(0.52 - streams * 440)
  const h = rim * k * slope + 0.17 * (1 - slope) * (1 + f) + 0.083 * (ridge + 0.15) + 0.05 * f
  heights[i] =
    (0.25 * cl((streams + 0.006) * 26) + 0.75) * h +
    0.045 * cl(valley * 10) +
    0.003 * fractal(u * 280, v * 280, 3)
  molten[i] = lava
  heat[i] = Math.exp(-Math.max(0, streams) * 80)
}
function get(x, y) {
  return heights[Math.min(size - 1, Math.max(0, x)) + size * Math.min(size - 1, Math.max(0, y))]
}
for (let i = 0; i < N; i++) {
  const x = i % size,
    y = (i / size) | 0,
    h = heights[i]
  let occl = 0,
    shade = 0
  for (let step = 4; step < 165; step *= 2) {
    const slope = (get(x + step, y - step) - h) / step
    shade = Math.max(shade, slope)
    occl += Math.max(
      0,
      (get(x - step, y) + get(x + step, y) + get(x, y - step) + get(x, y + step) - 4 * h) / step,
    )
  }
  const dx = (get(x + 1, y) - get(x - 1, y)) * 211,
    dy = (get(x, y + 1) - get(x, y - 1)) * 211
  const light = (0.51 - dx * 0.68 + dy * 0.62) / Math.sqrt(1 + dx * dx + dy * dy)
  const direct = cl(light) * cl(1.28 - shade * 400)
  const snow = cl(9 * (h - 0.439) + 0.31 * light + fractal(x * 0.03, y * 0.03, 3) * 0.25)
  const ambient = (0.98 - cl(occl * 15) * 0.63) * (0.8 + 0.2 * light) * (0.87 + white() * 0.25)
  const e = heat[i],
    m = molten[i]
  const ember = cl(0.5 + fractal(x * 0.056, y * 0.056, 6) * 0.43 + white() * 0.12)
  const grain = fractal(x * 0.13, y * 0.13, 4) * 7
  im.data[4 * i] = lerp(
    (34 + snow * 56 + grain) * ambient + (108 + snow * 42) * direct + e * 136,
    232 + 53 * ember,
    m,
  )
  im.data[4 * i + 1] = lerp(
    (44 + snow * 64 + grain) * ambient + (71 + snow * 54) * direct + e * 24,
    32 + 164 * ember,
    m,
  )
  im.data[4 * i + 2] = lerp(
    (68 + snow * 62 + grain) * ambient + (53 + snow * 49) * direct,
    6 + 78 * ember ** 2,
    m,
  )
  im.data[4 * i + 3] = 255
}
g.putImageData(im, 0, 0)
writeFileSync('public/caldera.webp', c.toBuffer('image/webp', 87))
