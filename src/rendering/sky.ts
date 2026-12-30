import { Ice } from './aurora'
import { Volcano } from './volcano'
import { metropolis } from './city'
import type { Region } from '../data/operations'
import type { Player } from '../simulation/entities'
import type { Camera } from './camera'
import { clamp, mix } from '../simulation/physics'
import data from '../data/balance.json'

// Seeded value noise gives each vapor bank an irregular feathered silhouette.
// Cache small alpha textures so flight frames need only a few image blits.
function cloud(seed: number) {
  const size = 208,
    canvas = document.createElement('canvas')
  canvas.height = canvas.width = size
  const g = canvas.getContext('2d')!
  const image = g.createImageData(size, size),
    px = image.data
  const field = new Float32Array(128 * 128)
  for (let i = 0; i < field.length; i++) field[i] = (seed = (seed * 16807) % 2147483647) / 2147483647
  const smooth = (k: number) => k * k * (3 - 2 * k)
  function noise(x: number, y: number) {
    const ix = x | 0,
      iy = y | 0,
      off = iy * 128 + ix
    const tx = smooth(x - ix)
    return mix(
      mix(field[off], field[off + 1], tx),
      mix(field[off + 128], field[off + 129], tx),
      smooth(y - iy),
    )
  }
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) / size,
      y = Math.floor(i / size) / size
    let n = 0
    for (let oct = 4, amp = 0.55; oct <= 64; oct *= 2, amp *= 0.57) n += noise(x * oct, y * oct) * amp
    const f = clamp(2.6 * (n - 0.31 - (x - 0.5) ** 2 * 2.1 - (y - 0.5) ** 2 * 3.5))
    px[i * 4] = 175 + f * 80
    px[i * 4 + 1] = 195 + f * 58
    px[i * 4 + 2] = 214 + f * 39
    px[i * 4 + 3] = 218 * f * f
  }
  g.putImageData(image, 0, 0)
  return canvas
}
export class Sky {
  private ice = new Ice()
  private volcano = new Volcano()
  arena(g: CanvasRenderingContext2D, c: Camera, time: number, detail: boolean, polar = false) {
    if (polar) return this.ice.draw(g, this.terrain.polar, c, time, detail)
    this.volcano.draw(g, this.terrain.caldera, c, time, detail, true)
    if (detail) {
      g.save()
      for (let i = 0; i < 5; i++) {
        g.globalAlpha = 0.115
        const x = ((time * 15 + i * 470) % 2400) - 1500,
          y = i % 2 ? -610 : 56
        g.drawImage(this.clouds[i % 3], x, y + 40 * Math.sin(i + time * 0.22), 690, 580)
      }
      g.restore()
    }
  }
  private terrain = {
    polar: document.getElementById('polar') as HTMLImageElement,
    caldera: document.getElementById('caldera') as HTMLImageElement,
    city: document.getElementById('city') as HTMLImageElement,
    lagoon: document.getElementById('lagoon') as HTMLImageElement,
    harbor: document.getElementById('harbor') as HTMLImageElement,
    rift: document.getElementById('rift') as HTMLImageElement,
    fjord: document.getElementById('fjord') as HTMLImageElement,
  }
  // The grade and vignette change only when the player changes zones.
  // Bake them once to avoid two full-resolution gradients on each frame.
  private grades: Partial<Record<Region, HTMLCanvasElement>> = {}
  private grade(zone: Region) {
    const stored = this.grades[zone]
    if (stored) return stored
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 320
    const g = canvas.getContext('2d')!
    const warm = g.createLinearGradient(0, 0, 512, 320)
    warm.addColorStop(
      0,
      zone === 'city'
        ? '#513bc937'
        : zone === 'harbor'
          ? '#486ab837'
          : zone === 'rift'
            ? '#9992fe1b'
            : zone === 'fjord'
              ? '#ff823b69'
              : '#ffdc9040',
    )
    warm.addColorStop(0.53, '#17254200')
    warm.addColorStop(1, '#020c2f60')
    g.fillStyle = warm
    g.fillRect(0, 0, 512, 320)
    const v = g.createRadialGradient(256, 160, 99, 256, 160, 302)
    v.addColorStop(0, '#020b1600')
    v.addColorStop(1, '#000c2079')
    g.fillStyle = v
    g.fillRect(0, 0, 512, 320)
    this.grades[zone] = canvas
    return canvas
  }
  private clouds = [cloud(1947), cloud(8142), cloud(9286)]
  private mist = [
    // Break up the open water along the first approach.
    { x: 1190, y: 1330, size: 680, depth: 0.84, shape: 1 },
    { x: 1500, y: 1150, size: 520, depth: 0.54, shape: 2 },
    { x: 1950, y: 1980, size: 660, depth: 0.84, shape: 0 },
    ...Array.from({ length: 86 }, (_, i) => ({
      x: (i * 919 + 111) % 4600,
      y: (i * 1379 + 693) % 4600,
      size: 350 + ((i * 193) % 580),
      depth: i % 2 ? 0.54 : 0.84,
      shape: i % 3,
    })),
  ]
  draw(g: CanvasRenderingContext2D, c: Camera, time: number, zone: Region, p: Player, detail: boolean) {
    if (zone === 'caldera') {
      this.volcano.draw(g, this.terrain.caldera, c, time, detail, false)
      return
    }
    const halfW = c.extentX / c.zoom / 2,
      halfH = c.extentY / c.zoom / 2
    const center = data.world.size / 2
    const city = zone === 'city'
    const dx = (c.eyeX - center) * (city ? 0.52 : 0.34),
      dy = (c.eyeY - center) * (city ? 0.52 : 0.34)
    // Draw the visible source rectangle only, leaving enough map for ultrawide monitors.
    const span = city
      ? Math.max(3584, 2 * (Math.max(c.width, c.height) / (1.72 * c.base) + 1190))
      : Math.max(3260, 2 * (Math.max(c.width, c.height) / (1.72 * c.base) + 880))
    const image = this.terrain[zone]
    if (image.complete && image.naturalWidth) {
      const k = image.naturalWidth / span
      g.drawImage(
        image,
        (span / 2 + dx - halfW) * k,
        (span / 2 + dy - halfH) * k,
        2 * halfW * k,
        2 * halfH * k,
        -halfW,
        -halfH,
        halfW * 2,
        halfH * 2,
      )
    } else {
      g.fillStyle = '#123c58'
      g.fillRect(-halfW, -halfH, halfW * 2, halfH * 2)
    }
    if (city && detail) metropolis(g, c, time, (0.52 * 3584) / span, detail)
    g.fillStyle = city
      ? '#030b26' + (detail ? '53' : '73')
      : zone === 'harbor'
        ? '#030a21a0'
        : zone === 'rift'
          ? '#05223c27'
          : zone === 'lagoon'
            ? '#04233754'
            : '#1d25443d'
    g.fillRect(-halfW, -halfH, halfW * 2, halfH * 2)

    if (!detail) return
    for (const bank of this.mist) {
      const x = ((bank.x + time * bank.depth * 8 - c.eyeX * bank.depth + 6900) % 4600) - 2300
      const y = ((bank.y - c.eyeY * bank.depth + 6900) % 4600) - 2300
      const r = bank.size / 2
      if (Math.abs(x) > halfW + r || Math.abs(y) > halfH + r) continue

      g.globalAlpha =
        (bank.depth < 0.6 ? 0.34 : 0.64) *
        (city ? 0.27 : zone === 'harbor' ? 0.29 : zone === 'fjord' ? 1 : 0.78)
      g.drawImage(this.clouds[bank.shape], x - r, y - r, bank.size, bank.size)
    }
    g.globalAlpha = 1
    // Short specular highlights follow the same parallax as the water.
    if (zone === 'rift') {
      const gold = g.createLinearGradient(-halfW, 0, halfW, 0)
      gold.addColorStop(0, '#001f3b4a')
      gold.addColorStop(0.5, '#dc954300')
      gold.addColorStop(1, '#ff9b465a')
      g.fillStyle = gold
      g.fillRect(-halfW, -halfH, halfW * 2, halfH * 2)
      // Glints gather where the sun reflects from the wind-blown surface.
      const axis = halfW * 0.68
      const patch = g.createRadialGradient(axis, -halfH * 0.17, 1, axis, -halfH * 0.17, halfH)
      patch.addColorStop(0, '#ffbc5e45')
      patch.addColorStop(1, '#ffac6100')
      g.fillStyle = patch
      g.fillRect(-halfW, -halfH, halfW * 2, halfH * 2)
      g.save()
      g.strokeStyle = '#ffe5a4'
      g.lineWidth = 1.5
      for (let i = 0; i < 200; i++) {
        const a = (i * 0.317 + time * 0.029) % 1
        const y = halfH * (a * 2 - 1)
        const x = axis + Math.sin(28.3 * i + time * 0.36) * halfW * 0.19 * Math.sin(i * 3.2) - y * 0.25
        const flicker = 0.5 + 0.5 * Math.sin(i * 2.9 + time * 3.5)
        g.globalAlpha = (1 - Math.abs(y / halfH)) * 0.68 * flicker
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + flicker * (i % 11), y - flicker * 1.8)
        g.stroke()
      }
      g.restore()
      g.lineWidth = 1.5
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = ['#e8f7ff42', '#ffeeaf88', '#ffdc8c50'][k]
        g.beginPath()
        for (let i = k; i < 470; i += 3) {
          const x = ((i * 1769 + 5400 - dx + time * 12) % 2200) - 1100
          const y = ((i * 1399 + 4400 - dy + time * 3) % 1900) - 950
          if ((x < 0 && k !== 0) || Math.abs(x) > halfW || Math.abs(y) > halfH) continue
          const w =
            (2 + Math.sin(i * 0.51) * 2 + Math.sin(i + time * 1.9) * 2) *
            Math.max(0.08, Math.sin(i + time * 2.1))
          if (w < 0.35) continue
          g.moveTo(x - w, y)
          g.lineTo(x + w, y - w * 0.49)
        }
        g.stroke()
      }
    }
    const rain = zone === 'harbor'
    // Streaks are parallel to the relative wind and stay behind all combat markers.
    if (rain || p.boosting) {
      g.save()
      g.lineWidth = rain ? 1 : 1.6
      const n = rain ? 205 : 82
      for (let layer = 1; layer <= 2; layer++) {
        g.strokeStyle = rain ? (layer === 1 ? '#bfd6ff38' : '#a0caff1c') : '#ddfeff70'
        g.beginPath()
        for (let i = layer - 1; i < n; i += 2) {
          const x =
            ((((i * 1327 + 3200 + time * layer * (rain ? -161 : 0) - c.eyeX * layer) % (2 * halfW)) +
              2 * halfW) %
              (2 * halfW)) -
            halfW
          const y =
            ((((i * 1511 + 3800 + time * layer * (rain ? 582 : 0) - c.eyeY * layer) % (2 * halfH)) +
              2 * halfH) %
              (2 * halfH)) -
            halfH
          if (!rain && Math.abs(x) < halfW * 0.62 && Math.abs(y) < halfH * 0.6) continue
          const k = layer * (rain ? 0.018 : 0.063)
          g.moveTo(x, y)
          g.lineTo(x - k * (p.vx + (rain ? 161 : 0)), y + k * ((rain ? 582 : 0) - p.vy))
        }
        g.stroke()
      }
      g.restore()
    }
    g.drawImage(this.grade(zone), -halfW, -halfH, halfW * 2, halfH * 2)
  }
}
