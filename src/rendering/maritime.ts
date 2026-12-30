import { disc, poly } from './aircraft'
import { glow } from './mission-layer'
import { flakDelay, flakRadius, carrierHull, escortHull } from '../data/strike'
import type { World } from '../simulation/world'
import type { Enemy } from '../simulation/entities'
import { angle, TAU, mix } from '../simulation/physics'

type G = CanvasRenderingContext2D
const dark = '#071824'
function stripe(g: G, x: number, y: number, x1: number, y1: number, color: string, width = 1) {
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(x1, y1)
  g.strokeStyle = color
  g.lineWidth = width
  g.stroke()
}
function turret(g: G, x: number, y: number, bearing: number) {
  g.save()
  g.translate(x, y)
  disc(g, -3, 3, 10, '#000a19a8')
  disc(g, 0, 0, 10, dark)
  disc(g, 0, 0, 8.5, '#a1a7a4')
  g.rotate(bearing)
  for (const d of [-3, 3]) {
    g.fillStyle = dark
    g.fillRect(2, d - 2, 19, 4)
    g.fillStyle = '#cdd2cb'
    g.fillRect(4, d - 1.2, 16, 1.3)
  }
  poly(g, '#627280', [-8, -6, 5, -6, 9, -3, 9, 4, 4, 6, -8, 6], dark)
  stripe(g, -6, -4, 4, -4, '#fff0ce', 2)
  disc(g, 0, 0, 2.6, '#ff6037')
  g.restore()
}
function bridge(g: G, x: number, y: number, t: number) {
  g.save()
  g.translate(x, y)
  g.fillStyle = '#041322ac'
  g.fillRect(-27, -7, 40, 19)
  g.fillStyle = dark
  g.fillRect(-20, -10, 40, 19)
  g.fillStyle = '#9ba9b8'
  g.fillRect(-18, -9, 36, 14)
  g.fillStyle = '#485666'
  g.fillRect(-17, -8, 28, 12)
  for (let k = 0; k < 4; k++) stripe(g, 13, -7 + k * 3, 17, -7 + k * 3, '#0c1b2c', 1.9)
  for (let i = 0; i < 5; i++) stripe(g, -15 + i * 3, -5, -15 + i * 3, 1, '#1b2833', 1.5)
  disc(g, 5, -2, 5.5, dark)
  disc(g, 5, -3, 4, '#d2dcd4')
  g.translate(5, -3)
  g.rotate(t * 2.4)
  stripe(g, -8, 0, 8, 0, dark, 3)
  stripe(g, -8, -1, 8, -1, '#dce8f5', 1.3)
  g.restore()
}
function wake(g: G, time: number, L: number, b: number, detail: boolean) {
  // Feathered prop wash: three streams that widen, undulate and disperse astern.
  for (const side of [-1, 1]) {
    g.save()
    g.scale(1, side)
    const fade = g.createLinearGradient(-L - 195, 0, L, 0)
    fade.addColorStop(0, '#92edff00')
    fade.addColorStop(0.37, '#a0ffff55')
    fade.addColorStop(1, '#ffffffa0')
    g.strokeStyle = fade
    g.lineCap = 'round'
    for (let band = 0; band < (detail ? 4 : 1); band++) {
      g.globalAlpha = band === 0 ? 0.62 : 0.29
      const screw = band === 3
      g.lineWidth = band === 0 ? 3 : band * 3 + 4
      g.beginPath()
      const start = screw ? -L : L
      for (let i = 0; i <= 28; i++) {
        const k = i / 28
        const x = start - (start + L + 194) * k
        const y =
          (screw ? b * 0.38 : Math.min(1, Math.sqrt(k * 5)) * b) +
          k * k * (screw ? 14 : 44) +
          Math.sin(3.6 * i + time * 3 + side * 2 + band) * k * 6 +
          Math.cos(k * 17 + time) * k * 4
        g.lineTo(x, y)
      }
      g.stroke()
    }
    if (detail)
      for (let i = 0; i < 92; i++) {
        const k = (time * 0.15 + i * 0.613) % 1
        const screw = i % 3 === 0
        const x = screw ? -L + 12 - 202 * k : L - (L * 2 + 198) * k
        const y =
          (screw ? b * 0.38 : Math.min(1, Math.sqrt(k * 5)) * b) +
          k * k * (screw ? 17 : 46) +
          (3 + 20 * k) * Math.sin(4.1 * i + time * 1.8)
        g.globalAlpha = (1 - k) * 0.83
        stripe(g, x, y, x - 1.5 - (i % 6), y + 1.3, '#d8ffff', 1 + (i % 3))
      }
    g.restore()
  }
}
function deck(g: G, bearing: number, time: number) {
  poly(
    g,
    '#162736',
    [
      -132, -28, -117, -39, -75, -39, -42, -55, 29, -55, 46, -36, 116, -36, 136, -25, 136, 25, 117, 35,
      68, 35, 53, 47, -105, 47, -132, 29,
    ],
    dark,
  )
  poly(
    g,
    '#53606d',
    [
      -128, -27, -115, -35, -74, -35, -41, -50, 26, -50, 43, -32, 115, -32, 132, -24, 132, 23, 115, 31,
      66, 31, 52, 41, -104, 41, -128, 27,
    ],
    '#d8d7c3',
  )
  for (let x = -111; x < 124; x += 14) stripe(g, x, -30, x, 28, '#283744a0')
  g.fillStyle = '#37434f'
  g.fillRect(-81, -26, 212, 23)
  stripe(g, -77, -26, 128, -26, '#fff4d0')
  stripe(g, -77, -2, 129, -2, '#fff4d0')
  stripe(g, -66, -14, 130, -14, '#fec35d', 1.5)
  g.save()
  g.rotate(-0.205)
  g.fillStyle = '#293845'
  g.fillRect(-124, -8, 167, 24)
  for (const y of [-9, 17]) stripe(g, -125, y, 45, y, '#fff3cb', 1.4)
  g.setLineDash([8, 5])
  stripe(g, -123, 4, 42, 4, '#ffbc68', 2)
  g.restore()
  for (let i = 0; i < 6; i++) stripe(g, -116 + i * 3, -3, -111 + i * 3, 14, '#fff4d3', 1.4)
  for (let i = 0; i < 3; i++) stripe(g, 104 + i * 7, -29, 111 + i * 7, 25, '#f36c40', 3)
  for (let x = -111; x < 120; x += 17) {
    disc(g, x, 29, 1.6, '#fdb749')
    if (x > -70) disc(g, x, -29, 1.2, '#fff0b3')
  }
  bridge(g, 3, 29, time)
  for (const x of [-77, -54, -31, 34, 55, 76]) {
    g.save()
    g.translate(x, x < 0 ? 31 : 15)
    g.rotate(-0.8)
    poly(g, '#081928', [-9, -6, 0, -4, 11, 1, -9, 8])
    poly(g, '#cddce2', [11, 0, 1, -3, -5, -9, -6, -3, -10, -4, -8, 0, -10, 4, -6, 3, -5, 9, 1, 3])
    stripe(g, -9, 0, -4, 0, '#e74e27', 3)
    g.restore()
  }
  g.fillStyle = '#efe6c6'
  g.font = '800 20px "Barlow Condensed",sans-serif'
  g.textAlign = 'center'
  g.fillText('08', 78, -6)
  turret(g, -92, -20, bearing)
  turret(g, 1, -39, bearing)
}
function frigate(g: G, bearing: number, time: number) {
  poly(
    g,
    '#192e41',
    [-85, -14, -74, -22, 39, -22, 75, -12, 94, 0, 75, 12, 39, 22, -74, 22, -85, 14],
    dark,
  )
  poly(
    g,
    '#697888',
    [-82, -12, -72, -19, 40, -19, 83, -5, 90, 0, 83, 5, 40, 19, -72, 19, -82, 12],
    '#e7ddc6',
  )
  for (let i = 0; i < 2; i++) stripe(g, 59 + i * 7, -12 + i * 2, 59 + i * 7, 12 - i * 2, '#ff5b29', 4.4)
  g.fillStyle = '#2c4050'
  g.fillRect(-75, -15, 33, 30)
  g.beginPath()
  g.arc(-60, 0, 12, 0, TAU)
  g.strokeStyle = '#c1d6da'
  g.lineWidth = 1
  g.stroke()
  g.fillStyle = '#e0e4e6'
  g.font = 'bold 13px sans-serif'
  g.textAlign = 'center'
  g.fillText('H', -60, 5)
  bridge(g, 5, 1, time)
  turret(g, 43, 0, bearing)
  turret(g, -30, 0, bearing)
  for (const side of [-1, 1]) {
    stripe(g, -46, side * 16, 31, side * 16, dark, 4)
    for (let k = -40; k < 28; k += 8) stripe(g, k, side * 16, k + 3, side * 16, '#e3b370', 2)
  }
}
function hull(g: G, j: Enemy, w: World, alpha: number, detail: boolean) {
  const t = w.time,
    big = j.ship === 'carrier'
  const L = big ? 134 : 90,
    b = big ? 44 : 21
  g.save()
  g.translate(mix(j.px, j.x, alpha), mix(j.py, j.y, alpha))
  g.rotate(mix(j.pa, j.a, alpha))
  wake(g, t, L, b, detail)
  if (j.flash) glow(g, 0, 0, L * 1.3, '#ffa632')
  g.fillStyle = '#001320bf'
  g.fillRect(-L, -b + 6, L * 1.83, b * 2)
  const bearing = angle(j, w.p) - j.a
  if (big) deck(g, bearing, t)
  else frigate(g, bearing, t)
  if (j.flash) {
    g.globalAlpha = Math.min(0.55, 4 * j.flash)
    g.fillStyle = '#ffd196'
    g.fillRect(-L + 10, -b + 5, (L - 10) * 2, b * 2 - 10)
    g.globalAlpha = 1
  }
  if (j.protected) {
    const dome = g.createRadialGradient(0, 0, 28, 0, 0, 151)
    dome.addColorStop(0, '#159dff13')
    dome.addColorStop(0.89, '#299bff40')
    dome.addColorStop(1, '#74eaff98')
    g.scale(1, 0.62)
    g.fillStyle = dome
    g.beginPath()
    g.arc(0, 0, 151, 0, TAU)
    g.fill()
    g.strokeStyle = '#77ecff'
    g.lineWidth = 2.6
    g.setLineDash([17, 8])
    g.lineDashOffset = -t * 39
    g.stroke()
  } else if (j.hp < (big ? carrierHull : escortHull) * 0.52) {
    for (let i = 0; i < 3; i++) {
      const x = -24 + i * 28
      glow(g, x, -8, 25 + 4 * Math.sin(t * 9 + i), '#ff5012')
      disc(g, x, -8, 4 + Math.sin(t * 13 + i), '#ffdc69')
      for (let k = 0; k < 6; k++) {
        const p = (t * 0.69 + k / 6) % 1
        g.globalAlpha = 0.8 * (1 - p)
        disc(g, x - p * 67, -8 - p * 31 + 4 * Math.sin(k + 2 * t), 4 + p * 12, '#192433')
      }
    }
  }
  g.restore()
}
export function surface(g: G, w: World, alpha: number, detail: boolean) {
  const c = w.convoy
  if (!c) return
  if (c.carrier.protected) {
    g.save()
    g.setLineDash([12, 10])
    g.lineDashOffset = -w.time * 39
    for (const e of c.escorts)
      if (e.hp > 0) stripe(g, e.x, e.y, c.carrier.x, c.carrier.y, '#77e6ffb0', 2)
    g.restore()
  }
  for (const j of w.enemies) if (j.ship) hull(g, j, w, alpha, detail)
  for (const f of c.flak) {
    const t = f.ttl / flakDelay
    g.save()
    g.translate(f.x, f.y)
    disc(g, 0, 0, flakRadius, '#ff413038')
    g.strokeStyle = '#ff5441'
    g.lineWidth = 3
    g.beginPath()
    g.arc(0, 0, flakRadius, 0, TAU)
    g.stroke()
    g.strokeStyle = '#ffe49e'
    g.beginPath()
    g.arc(0, 0, t * flakRadius, 0, TAU)
    g.stroke()
    g.fillStyle = '#410d15de'
    g.fillRect(-35, -12, 70, 25)
    g.fillStyle = '#fff3bc'
    g.font = 'bold 16px "Barlow Condensed", sans-serif'
    g.textAlign = 'center'
    g.fillText('FLAK ' + f.ttl.toFixed(1), 0, 5)
    g.restore()
  }
}
