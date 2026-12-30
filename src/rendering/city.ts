import type { Camera } from './camera'
import { blocks, dry, tile, bridge, inclination } from './district'
import { glow } from './mission-layer'
import { disc } from './aircraft'
type G = CanvasRenderingContext2D
const towers = blocks()

const sides = new Map<string, HTMLCanvasElement>()
// Reuse a lit facade texture. The screen-relative projection changes on every bank.
function facade(color: string) {
  if (sides.has(color)) return sides.get(color)!
  const wall = document.createElement('canvas')
  wall.width = 64
  wall.height = 96
  const g = wall.getContext('2d')!
  const gr = g.createLinearGradient(0, 0, 0, 96)
  gr.addColorStop(0, '#060c22')
  gr.addColorStop(1, '#294363')
  g.fillStyle = gr
  g.fillRect(0, 0, 64, 96)
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 16; j++) {
      g.fillStyle = Math.sin(i * 18 + j * 6.3 + i * j) > 0.36 ? (j % 4 ? color : '#ffecc2') : '#07152d'
      g.fillRect(i * 5 + 2, j * 6 + 1, 3, 3)
    }
  g.fillStyle = color
  g.fillRect(0, 0, 2, 96)
  g.fillRect(0, 94, 64, 2)
  sides.set(color, wall)
  return wall
}
export function metropolis(g: G, c: Camera, t: number, k: number, detail: boolean) {
  const a = inclination,
    cx = (c.eyeX - 2000) * k,
    cy = (c.eyeY - 2000) * k
  const hw = c.extentX / c.zoom / 2,
    hh = c.extentY / c.zoom / 2
  const x0 = cx * Math.cos(a) + cy * Math.sin(a),
    y0 = -cx * Math.sin(a) + cy * Math.cos(a)
  g.save()
  g.scale(0.52 / k, 0.52 / k)
  g.rotate(a)
  // Mirror the horizontal and vertical traffic on the baked road grid.
  for (let row = -15; row <= 15; row++) {
    const y = row * tile - y0
    if (Math.abs(y) > Math.max(hw, hh) + 410) continue
    for (let i = 0; i < 14; i++) {
      const dir = i % 2 ? 1 : -1,
        velocity = (i % 3) * 8 + 34
      const x = ((((row * 371 + i * 295 + 43100 + t * dir * velocity) % 3200) + 3200) % 3200) - 1600
      if (Math.abs(x - x0) > Math.max(hw, hh) + 340) continue
      g.fillStyle = dir > 0 ? '#ff6e3a' : '#b5faff'
      if (bridge(row) || dry(x, row * tile)) g.fillRect(x - x0, y + dir * 2, 6, 1.8)
      if (dry(row * tile, x)) g.fillRect(y + dir * 2, x - x0, 1.8, 6)
    }
  }
  for (const b of towers) {
    const x = b.x - x0,
      y = b.y - y0
    const u = x * Math.cos(a) - y * Math.sin(a),
      v = x * Math.sin(a) + y * Math.cos(a)
    if (Math.abs(u) > hw + 55 || Math.abs(v) > hh + 55) continue
    const { w, d, color, h } = b
    const dx = x * h,
      dy = y * h
    g.save()
    g.translate(x, y)
    if (detail) {
      const wall = facade(color)
      for (const side of [0, 1]) {
        g.save()
        if (side) {
          const sign = dx > 0 ? -1 : 1
          g.transform(0, (d * 2) / 64, dx / 96, dy / 96, w * sign, -d)
        } else {
          const sign = dy > 0 ? -1 : 1
          g.transform((2 * w) / 64, 0, dx / 96, dy / 96, -w, d * sign)
        }
        g.drawImage(wall, 0, 0)
        g.restore()
      }
    }
    g.translate(dx, dy)
    g.fillStyle = '#13203a'
    g.fillRect(-w, -d, w * 2, d * 2)
    g.strokeStyle = color
    g.lineWidth = 1.2
    g.strokeRect(-w, -d, w * 2, d * 2)
    g.fillStyle = '#050e25'
    g.fillRect(-w + 3, -d + 5, w * 2 - 8, d * 2 - 8)
    g.fillStyle = '#26385a'
    g.fillRect(-w + 4, -d + 3, w * 2 - 8, d * 2 - 8)
    if (h > 0.2) {
      g.strokeStyle = '#8eafd8'
      g.lineWidth = 1.5
      g.beginPath()
      g.arc(0, 0, 10, 0, Math.PI * 2)
      g.stroke()
      g.fillStyle = '#93bcea'
      g.fillRect(-4, -5, 2, 10)
      g.fillRect(2, -5, 2, 10)
      g.fillRect(-3, -1, 6, 2)
      if (detail && Math.sin(t * 4 + b.y) > 0.12) {
        glow(g, w, -d, 13, '#ff2964')
        disc(g, w, -d, 1.8, '#fff3ed')
      }
    } else {
      g.fillStyle = '#0a1938'
      for (let i = 0; i < 3; i++) g.fillRect(-12 + i * 9, -6, 6, 12)
    }
    g.restore()
  }
  g.restore()
  if (detail) {
    g.save()
    g.globalAlpha = 0.33
    for (let i = 0; i < 5; i++) {
      const x = ((i % 3) - 1) * 540 - cx * 0.13
      const y = Math.sin(i * 73) * 380 - cy * 0.13
      glow(g, x, y, 480, i % 2 ? '#7524bf' : '#0379ff')
    }
    g.restore()
  }
}
