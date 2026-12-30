import type { Camera } from './camera'
import type { World } from '../simulation/world'
import { disc, poly } from './aircraft'
import { glow } from './mission-layer'
import { mix, TAU } from '../simulation/physics'
import { goalX } from '../simulation/skyball'
import { siegeHP } from '../simulation/polar'
type G = CanvasRenderingContext2D
const sides = ['#43f4ff', '#ff70e6'],
  amber = '#ffc44c',
  red = '#ff4923',
  mint = '#60ffbf'
function line(g: G, x: number, y: number, u: number, v: number, color: string, width: number) {
  g.strokeStyle = color
  g.lineWidth = width
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(u, v)
  g.stroke()
}
function loop(g: G, x: number, y: number, r: number, color: string, width: number, f = 1) {
  g.strokeStyle = color
  g.lineWidth = width
  g.beginPath()
  g.arc(x, y, r, -TAU / 4, TAU * (f - 0.25))
  g.stroke()
}
// A prelit ice plate plus translucent flowing curtains, snow at two depths.
export class Ice {
  private plate?: HTMLCanvasElement
  private span = 0
  draw(g: G, map: HTMLImageElement, c: Camera, t: number, detail: boolean) {
    const w = c.width / c.zoom,
      h = c.height / c.zoom
    const x = (c.eyeX - 2000) * 0.68,
      y = (c.eyeY - 2000) * 0.68
    const span = Math.max(1480, w + 2 * Math.abs(x), h + 2 * Math.abs(y))
    const width = Math.round(c.width * c.dpr),
      height = Math.round(c.height * c.dpr)
    const fixed = c.lens !== 'Chase'
    if (!map?.complete || !map.naturalWidth) {
      g.fillStyle = '#08273a'
      g.fillRect(-w / 2, -h / 2, w, h)
      return
    }
    if (
      !fixed ||
      !this.plate ||
      this.plate.width !== width ||
      this.plate.height !== height ||
      span !== this.span
    ) {
      let p = g
      if (fixed) {
        this.plate = document.createElement('canvas')
        this.plate.width = width
        this.plate.height = height
        this.span = span
        p = this.plate.getContext('2d')!
        p.translate(width / 2, height / 2)
        p.scale(width / w, height / h)
      }
      p.drawImage(map, -span / 2 - x, -span / 2 - y, span, span)
      const shade = p.createRadialGradient(0, 0, 40, 0, 0, Math.hypot(w, h) * 0.53)
      shade.addColorStop(0, '#06142d29')
      shade.addColorStop(0.7, '#0913316a')
      shade.addColorStop(1, '#030b20da')
      p.fillStyle = shade
      p.fillRect(-w / 2, -h / 2, w, h)
    }
    if (fixed) {
      g.save()
      g.resetTransform()
      g.drawImage(this.plate!, 0, 0)
      g.restore()
    }
    if (!detail) return
    g.save()
    for (let k = 0; k < 2; k++) {
      g.save()
      g.scale(k ? -1 : 1, k ? -1 : 1)
      g.translate(-x * 0.45, -y * 0.45)
      // Build a soft ribbon out of nested contours. Keep the light under the HUD.
      const color = k ? '#9181ff' : '#26ffbf'
      for (let j = 0; j < 10; j++) {
        g.lineWidth = 10
        g.strokeStyle = color
        g.globalAlpha = (1 - j / 10) ** 2 * 0.158
        g.beginPath()
        for (let i = -900; i <= 900; i += 20) {
          const v = i - j * 5
          const h =
            -280 +
            59 * Math.sin(v * 0.006 + t * 0.35 + k * 3) +
            19 * Math.cos(v * 0.013 - t * 0.45) -
            0.00016 * v * v
          g.lineTo(i, h - j * (8 + 2 * Math.cos(v * 0.01 + t * 0.3)))
        }
        g.stroke()
      }
      g.restore()
    }
    for (let k = 0; k < 2; k++) {
      g.beginPath()
      for (let i = 0; i < 92; i++) {
        const d = k ? 1.6 : 0.63
        const u = ((i * 997 + 8000 + t * 65 * d - x * d) % 1800) - 900
        const v = ((i * 389 + 8200 + t * 38 * d - y * d) % 980) - 490
        g.moveTo(u, v)
        g.lineTo(u - 2 * d, v - 1.5 * d)
      }
      g.lineWidth = k ? 1.9 : 1.2
      g.strokeStyle = k ? '#d4fbff85' : '#eefeff73'
      g.stroke()
    }
    g.restore()
  }
}

export function pitch(g: G, w: World, alpha: number, detail: boolean) {
  const a = w.arena!,
    sp = a.sport!,
    b = sp.ball
  g.save()
  g.translate(2000, 2000)
  g.lineCap = 'round'
  const t = w.time
  const net = sp.opening
  line(g, 0, -276, 0, 276, '#abfaff5a', 2)
  loop(g, 0, 0, 114, '#d8fdff82', 2)
  loop(g, 0, 0, 108, '#bceaff3d', 1.5)
  for (const i of [0, 1]) {
    g.save()
    g.scale(i ? 1 : -1, 1)
    const hue = sides[i]
    const gradient = g.createLinearGradient(0, 0, 560, 0)
    gradient.addColorStop(0, hue + '00')
    gradient.addColorStop(1, hue + '28')
    g.fillStyle = gradient
    g.fillRect(0, -276, 560, 552)
    g.strokeStyle = hue + '73'
    g.lineWidth = 2
    g.beginPath()
    g.arc(560, 0, net + 63, TAU * 0.25, TAU * 0.75)
    g.stroke()
    for (const sy of [-1, 1]) {
      line(g, 0, sy * 276, 552, sy * 276, hue + 'a9', 3)
      line(g, 552, sy * 276, 552, sy * net, hue + 'a9', 3)
      for (let j = 0; j < 11; j++) line(g, 24 + j * 48, sy * 281, 46 + j * 48, sy * 281, hue + '86', 2)
    }
    // The illuminated end line is also the collision plane.
    const x = goalX
    g.fillStyle = hue + '33'
    g.fillRect(x, -net, 28, net * 2)
    if (detail) {
      for (let j = -net; j < net - 12; j += 13) {
        line(g, x, j, x + 24, j + 12, hue + '90', 1)
        line(g, x, j + 12, x + 24, j, hue + '90', 1)
      }
    }
    line(g, x, -net, x, net, hue + '3f', 19)
    line(g, x, -net, x, net, hue, 4)
    for (const sy of [-1, 1]) {
      const h = sy * net
      glow(g, x, h, 54, hue)
      poly(g, '#021831', [x - 9, h, x, h - sy * 10, x + 31, h, x + 21, h + sy * 24, x, h + sy * 24], hue)
      disc(g, x, h, 5, '#fff')
    }
    for (let j = 0; j < 3; j++) {
      const u = 452 + j * 22
      const opacity = 0.15 + 0.42 * ((t - j * 0.22 + 4) % 1)
      g.globalAlpha = opacity
      poly(g, sides[1 - i], [u, -17, u + 13, 0, u, 17, u + 6, 0])
    }
    g.restore()
  }
  g.translate(-2000, -2000)
  const x = mix(b.px, b.x, alpha),
    y = mix(b.py, b.y, alpha),
    hue = sides[b.last] ?? amber
  const speed = Math.hypot(b.vx, b.vy)
  const dir = Math.atan2(b.vy, b.vx)
  g.save()
  g.translate(x, y)
  g.rotate(dir)
  const length = Math.min(210, speed * 0.24)
  if (length > 10) {
    const trail = g.createLinearGradient(-length, 0, 0, 0)
    trail.addColorStop(0, hue + '00')
    trail.addColorStop(1, hue + 'ea')
    g.fillStyle = trail
    g.beginPath()
    g.moveTo(-length, 0)
    g.lineTo(0, -15)
    g.lineTo(0, 15)
    g.fill()
    if (b.hot) line(g, -length * 0.52, 0, -18, 0, '#fcffff8a', 2.7)
  }
  g.restore()
  for (const s of a.seats)
    if (s.roll.active > 0.23) {
      const r = 32 + (105 * (0.62 - s.roll.active)) / 0.39
      loop(g, s.p.x, s.p.y, r, sides[s.p.id] + '99', 3)
    }
  glow(g, x, y, 69 + 24 * b.hot, hue)
  disc(g, x, y, 26, '#001127')
  loop(g, x, y, 25, hue, 3)
  const sphere = g.createRadialGradient(x - 7, y - 10, 1, x, y, 23)
  sphere.addColorStop(0, '#ffffff')
  sphere.addColorStop(0.45, '#fff8bd')
  sphere.addColorStop(0.73, amber)
  sphere.addColorStop(1, '#ed4704')
  g.fillStyle = sphere
  g.beginPath()
  g.arc(x, y, 21, 0, TAU)
  g.fill()
  g.save()
  g.translate(x, y)
  g.rotate(b.spin)
  for (let j = 0; j < 3; j++) {
    g.rotate(TAU / 3)
    poly(g, '#391924b8', [0, -6, 7, -15, 2, -20, 0, -13, -5, -11])
  }
  g.restore()
  g.restore()
}

// Concentric, counter-rotating armor, heat vents and translucent shield panels.
function turbine(g: G, t: number, hue: string, live: boolean, detail: boolean) {
  g.save()
  disc(g, -7, 14, 98, '#02081aaa')
  disc(g, 0, 0, 96, '#040c1a')
  loop(g, 0, 0, 95, '#758ba9', 3)
  loop(g, 0, 0, 87, hue, 3)
  g.rotate(t * 0.36)
  for (let j = 0; j < 12; j++) {
    g.rotate(TAU / 12)
    poly(g, '#1f2b45', [-21, -85, -23, -99, -15, -108, 16, -108, 22, -92, 16, -60, -9, -64], '#778da9')
    poly(g, j % 2 ? '#8795ad' : '#bdd5e4', [-22, -94, -14, -104, 15, -104, 5, -97, -14, -96, -11, -73])
    poly(g, '#071729', [-7, -92, 16, -94, 9, -72, -9, -68])
    poly(g, hue, [-7, -91, 16, -94, 14, -89, -6, -86])
    if (detail) for (let i = 0; i < 3; i++) line(g, -4, -83 + i * 4, 10 - i, -85 + i * 4, '#8294af', 1.5)
  }
  g.rotate(-t * 1.27)
  disc(g, 0, 0, 65, '#2a3850')
  loop(g, 0, 0, 64, '#899fae', 2)
  for (let i = 0; i < 8; i++) {
    g.rotate(TAU / 8)
    poly(g, '#0a1220', [-4, -58, 31, -50, 32, -40, 3, -22, -10, -28, 9, -45], '#455977')
    poly(g, hue, [1, -56, 23, -51, 24, -48, 6, -51])
    poly(g, '#859fc2', [10, -44, 29, -42, 18, -30, 6, -28, 19, -38])
  }
  disc(g, 0, 0, 35, '#000b1a')
  loop(g, 0, 0, 32, hue, 2)
  glow(g, 0, 0, live ? 85 : 59, hue)
  disc(g, 0, 0, 17 + 3 * Math.cos(t * 8), '#fff8cb')
  disc(g, -2, -4, 11, '#ffffff')
  g.restore()
}
export function citadel(g: G, w: World, detail: boolean) {
  const a = w.arena!,
    s = a.siege!,
    t = w.time,
    k = w.wave
  const hue = k === 3 ? red : k === 2 ? '#ffac39' : '#897aff'
  g.save()
  g.translate(2000, 2000)
  if (k !== 3) {
    g.save()
    g.scale(1, k === 1 ? 180 / 315 : 144 / 236)
    g.setLineDash([12, 10])
    g.lineDashOffset = -25 * t
    loop(g, 0, 0, k === 1 ? 315 : 236, '#9dceff84', 2)
    g.restore()
    for (const node of a.drones) {
      const x = node.x - 2000,
        y = node.y - 2000
      line(g, 0, 0, x, y, hue + '44', 11)
      line(g, 0, 0, x, y, hue + 'bf', 2.2)
      for (let j = 0; j < 3; j++) {
        const f = (t * 0.52 + j / 3) % 1
        disc(g, x * f, y * f, 3, hue)
      }
    }
  }
  if (w.outcome !== 'victory') turbine(g, t, hue, k === 3, detail)
  if (k < 3 || s.locked) {
    const shell = g.createRadialGradient(0, 0, 31, 0, 0, 136)
    shell.addColorStop(0, '#5662fd20')
    shell.addColorStop(0.77, '#3588ff66')
    shell.addColorStop(1, '#79bfffaa')
    g.fillStyle = shell
    g.beginPath()
    g.arc(0, 0, 136, 0, TAU)
    g.fill()
    loop(g, 0, 0, 136, '#c3eaff', 1.7)
    g.save()
    g.rotate(-t * 0.4)
    for (let i = 0; i < 6; i++) {
      g.rotate(TAU / 6)
      g.beginPath()
      g.arc(0, 0, 141, 0, 0.75)
      g.lineWidth = 4
      g.strokeStyle = '#aeddffb3'
      g.stroke()
    }
    g.restore()
  }
  g.restore()
  if (k === 3) {
    for (const [i, p] of s.keys.entries()) {
      if (p.taken) continue
      const color = sides[i]
      glow(g, p.x, p.y, 99, color)
      loop(g, p.x, p.y, 61, color, 4)
      loop(g, p.x, p.y, 52 + Math.cos(t * 4) * 5, '#ffffffaa', 1.5)
      disc(g, p.x, p.y, 33, '#03102b')
      g.save()
      g.font = '800 23px "Barlow Condensed",sans-serif'
      g.fillStyle = color
      g.textAlign = 'center'
      g.fillText(i ? (a.crew === 'local' ? 'P2' : 'CPU') : 'P1', p.x, p.y + 8)
      g.restore()
      g.save()
      g.setLineDash([5, 8])
      g.lineDashOffset = -t * 38
      line(g, a.seats[i].p.x, a.seats[i].p.y, p.x, p.y, color + 'c5', 2.5)
      g.restore()
    }
  }
  for (const e of a.drones) {
    if (k === 3 && s.locked) continue
    const x = e.x,
      y = e.y,
      r = k === 1 ? 37 : k === 2 ? 49 : 114
    g.save()
    g.translate(x, y)
    if (k < 3) {
      g.save()
      g.rotate(e.a + Math.PI / 2)
      disc(g, 0, 7, r, '#03091ca1')
      if (k === 2)
        for (const m of [-1, 1]) {
          poly(g, '#121d38', [m * 23, -18, m * 15, -74, m * 28, -60, m * 34, -22], '#9ba5c2')
          line(g, m * 21, -54, m * 26, -34, amber, 4)
        }
      for (let j = 0; j < 6; j++) {
        g.rotate(TAU / 6)
        poly(
          g,
          '#394963',
          [-r * 0.47, -r * 0.82, r * 0.47, -r * 0.82, r * 0.28, -r * 0.38, 0, 0, -r * 0.25, -r * 0.38],
          '#adbed5',
        )
        line(g, -r * 0.27, -r * 0.71, r * 0.27, -r * 0.71, red, 4)
      }
      disc(g, 0, 0, r * 0.56, '#030d21')
      loop(g, 0, 0, r * 0.52, hue, 2)
      glow(g, 0, 0, r * 0.94, e.flash ? '#ffffff' : red)
      disc(g, 0, 0, 9, '#fff8cb')
      g.restore()
    }
    loop(g, 0, 0, r + 5, '#041020', 6)
    loop(g, 0, 0, r + 5, '#ff623a', 3.5, e.hp / siegeHP[k])
    g.restore()
  }
  if (s.sweep && !a.rest && !w.finished) {
    g.save()
    g.translate(2000, 2000)
    g.rotate(s.beam)
    if (s.warning) {
      const danger = s.sweep > 1.05
      line(g, -700, 0, 700, 0, danger ? '#ff162c70' : '#ffb52f38', 30)
      g.setLineDash([16, 8])
      for (const side of [-1, 1])
        line(g, -700, side * 15, 700, side * 15, danger ? '#ff9c93' : '#ffdd79', 2.4)
    } else {
      if (detail) {
        const light = g.createLinearGradient(0, -75, 0, 75)
        for (const [v, c] of [
          [0, '#ed000000'],
          [0.35, '#ff1d0e7a'],
          [0.5, '#ff2900'],
          [0.65, '#ff1d0e7a'],
          [1, '#ed000000'],
        ] as const)
          light.addColorStop(v, c)
        g.fillStyle = light
        g.fillRect(-700, -75, 1400, 150)
      }
      line(g, -700, 0, 700, 0, '#ff0c294a', 45)
      line(g, -700, 0, 700, 0, '#ff2c19', 28)
      line(g, -700, 0, 700, 0, '#ffbd65', 15)
      line(g, -700, 0, 700, 0, '#fffdee', 6)
    }
    g.restore()
  }
  if (s.linked) {
    const p = a.seats[0].p,
      q = a.seats[1].p
    line(g, p.x, p.y, q.x, q.y, mint + '4d', 10)
    line(g, p.x, p.y, q.x, q.y, mint, 2.5)
    for (let i = 0; i < 3; i++) {
      const f = (t * 1.3 + i / 3) % 1
      disc(g, mix(p.x, q.x, f), mix(p.y, q.y, f), 4, '#fff')
    }
  }
}
