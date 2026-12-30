// Static map baker and real-time building projection share these coordinates.
export const tile = 116,
  inclination = -0.287
export const river = (y: number) => 170 * Math.sin(y * 0.0038) + 85 * Math.sin(y * 0.006) + y * 0.08 - 55
export const widthAt = (y: number) => 80 + 23 * Math.cos(y * 0.0067)
export const bridge = (b: number) => b % 4 === 0
export const dry = (x: number, y: number) => Math.abs(river(y) - x) > widthAt(y) + 17
export const lamp = ['#ff8e46', '#66dfff', '#ff5285', '#847aff', '#ffdb86']
export const blocks = () => {
  const out = []
  for (let i = -16; i < 16; i++)
    for (let j = -16; j < 16; j++) {
      const x = tile * (i + 0.5),
        y = tile * (j + 0.5)
      const n = Math.abs(Math.sin(i * 918.25 + j * 379.6) * 44333) % 1
      if (!dry(x, y) || Math.abs(x - river(y)) < widthAt(y) + 62 || n < 0.51) continue
      out.push({
        x,
        y,
        h: 0.05 + 0.25 * ((n - 0.51) / 0.49) ** 2,
        w: 14 + ((i * j) % 4) + n * 6,
        d: 13 + n * 6,
        color: lamp[Math.abs(i * 3 + j * 7) % 5],
      })
    }
  return out.sort((a, b) => a.h - b.h)
}
