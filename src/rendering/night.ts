import type { World } from '../simulation/world'
import type { Camera } from './camera'
import { TAU, angle, distance, clamp, mix, wrap, type Point } from '../simulation/physics'
import { captureRadius, rollDuration, waveRange, waveSpeed } from '../simulation/blackout'
import { atTime, course, ring, bullseye, finish, type Ghost } from '../simulation/circuit'
import { glow } from './mission-layer'
import { poly, disc, paintAirframe } from './aircraft'
type G = CanvasRenderingContext2D
const mint = '#65ffeb',
  pink = '#ff3862',
  gold = '#ffbf51'
function arc(g: G, r: number, col: string, width: number, start = 0, length = TAU) {
  g.beginPath()
  g.arc(0, 0, r, start, start + length)
  g.strokeStyle = col
  g.lineWidth = width
  g.stroke()
}
function tag(g: G, x: number, y: number, words: string, color: string) {
  g.font = 'bold 16px "Barlow Condensed",sans-serif'
  g.textAlign = 'center'
  const w = g.measureText(words).width + 22
  g.fillStyle = '#031023e6'
  g.fillRect(x - w / 2, y - 16, w, 22)
  g.fillStyle = color
  g.fillText(words, x, y)
}
function electric(g: G, from: Point, to: Point, t: number, color: string, amp: number) {
  const steps = Math.ceil(distance(from, to) / 20)
  if (!steps) return
  g.beginPath()
  g.moveTo(from.x, from.y)
  for (let i = 1; i < steps; i++) {
    const k = i / steps,
      n = Math.floor(t * 21)
    g.lineTo(
      mix(from.x, to.x, k) + amp * Math.sin(i * 147 + n * 7),
      mix(from.y, to.y, k) + amp * Math.cos(i * 47 + n * 119),
    )
  }
  g.lineTo(to.x, to.y)
  g.lineWidth = 15
  g.strokeStyle = color + '38'
  g.stroke()
  g.lineWidth = 5
  g.strokeStyle = color
  g.stroke()
  g.lineWidth = 1.7
  g.strokeStyle = '#efffff'
  g.stroke()
}
function portal(g: G, p: Point, r: number, t: number, title: string, race = false) {
  g.save()
  g.translate(p.x, p.y)
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, r)
  halo.addColorStop(0, '#134a684a')
  halo.addColorStop(0.8, '#0af3ff31')
  halo.addColorStop(1, '#27f2ffa1')
  disc(g, 0, 0, r, '#04183552')
  g.fillStyle = halo
  g.fill()
  arc(g, r, '#031d37', 10)
  arc(g, r, mint, 3)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + t * 0.51
    arc(g, r + 7, '#28edff', 4, a, 0.35)
    arc(g, r - 6, '#d7fffe', 1.5, -a, 0.78)
    glow(g, (r + 7) * Math.cos(a), (r + 7) * Math.sin(a), 16, mint)
  }
  if (race) {
    arc(g, bullseye, '#2b1a19c4', 6)
    arc(g, bullseye, gold, 2.7)
    for (let i = 0; i < 4; i++) arc(g, bullseye + 4, '#ffe086', 2, (i * TAU) / 4 - t, 0.42)
  } else {
    arc(g, 41, '#4affd5', 2, t * 1.6, 4.8)
    arc(g, 34, '#4affd5', 2, -t * 1.6, 3.6)
    poly(g, '#cffef4', [4, -21, -14, 4, -1, 4, -4, 21, 15, -4, 1, -4])
  }
  tag(g, 0, -r - 15, title, mint)
  g.restore()
}
export function blackout(g: G, w: World, detail: boolean) {
  const b = w.grid!
  const c = b.core,
    t = w.time
  if (c.hp <= 0) return
  for (const relay of b.live) {
    electric(g, c, relay, t, '#00b0ec', 6)
    portal(g, relay, captureRadius, t, 'LINK ' + relay.name + '  /  FLY THROUGH')
  }
  g.save()
  g.translate(c.x, c.y)
  for (const pulse of b.rings) {
    g.globalAlpha = (pulse.spent ? 0.26 : 1) * clamp((waveRange - pulse.r) / 90)
    arc(g, pulse.r, pink + '27', 38)
    arc(g, pulse.r, pink + '82', 17)
    arc(g, pulse.r, pink, 7)
    arc(g, pulse.r + 1, '#ffdebe', 2)
    g.setLineDash([12, 11])
    arc(g, pulse.r - 12, '#ff6861', 2)
    g.setLineDash([])
  }
  g.globalAlpha = 1
  const color = c.protected ? '#42cbff' : b.rage ? '#ff325f' : '#ff732e'
  disc(g, -12, 24, 117, '#03071992')
  glow(g, 0, 0, 208, color)
  g.save()
  g.rotate(-c.a * 0.35)
  for (let i = 0; i < 6; i++) {
    g.rotate(TAU / 6)
    poly(g, '#0b1125', [32, -24, 86, -35, 121, -17, 121, 17, 86, 35, 32, 24], '#7894bb')
    poly(g, '#344364', [54, -22, 88, -29, 113, -12, 113, 11, 85, 23, 61, 17], '#9ab3ce')
    poly(g, '#10172f', [86, -23, 109, -10, 109, 9, 86, 18])
    g.fillStyle = color
    for (let j = 0; j < 3; j++) g.fillRect(90 + j * 6, -11 + j * 2, 3, 22 - j * 4)
    g.fillRect(119, -10, 4, 20)
    if (detail) glow(g, 116, 0, 25, color)
  }
  g.restore()
  disc(g, 0, 0, 81, '#060d1d')
  arc(g, 77, '#a4bad2', 3)
  arc(g, 62, color, 5)
  for (let i = 0; i < 12; i++) {
    const a = c.a + (i * TAU) / 12
    arc(g, 69, '#57678e', 11, a, 0.42)
    arc(g, 71, '#acbfdf', 3, a, 0.35)
    arc(g, 53, '#c3cde6', 7, -a, 0.31)
  }
  const rad = 30 + Math.sin(7 * t) * 3
  disc(g, 0, 0, 42, '#100d24')
  arc(g, 43, color, 3)
  glow(g, 0, 0, 74, color)
  disc(g, 0, 0, rad, color)
  disc(g, 0, 0, rad * 0.71, c.flash ? '#fff' : '#ffeff4')
  for (let i = 0; i < 3; i++) arc(g, rad + 6, '#fff', 3, c.a * 4 + (i * TAU) / 3, 1.4)
  if (c.protected) {
    disc(g, 0, 0, 136, '#26bcff32')
    arc(g, 136, '#82fcff', 3)
    for (let i = 0; i < 28; i++) arc(g, 130, '#4bdcff', 4, 0.23 * i + t, 0.17)
  }
  if (b.timer < 1.15 && !c.disabled) {
    arc(g, 142, pink, 5, -Math.PI / 2, TAU * (1 - b.timer / 1.15))
    tag(g, 0, 169, 'PULSE  /  ' + b.timer.toFixed(1) + 's', '#ff9189')
  }
  g.restore()
}
export function dodgeWarning(w: World) {
  const grid = w.grid
  if (!grid) return false
  const d = distance(grid.core, w.p)
  const closing =
    waveSpeed - (w.p.vx * (w.p.x - grid.core.x) + w.p.vy * (w.p.y - grid.core.y)) / Math.max(1, d)
  return d < waveRange && grid.rings.some((p) => !p.spent && d >= p.r && d - p.r < 0.62 * closing)
}
export function lightning(g: G, w: World) {
  const b = w.support.bolts
  if (w.support.arcTime > 0) {
    for (let i = 1; i < b.length; i++) {
      electric(g, b[i - 1], b[i], w.time, '#b455ff', 14)
      glow(g, b[i].x, b[i].y, 48, '#aa75ff')
    }
  }
  if (w.roll.active) {
    const p = w.p
    g.save()
    g.translate(p.x, p.y)
    g.rotate(p.a)
    const f = 1 - w.roll.active / rollDuration
    for (let side = -1; side <= 1; side += 2) {
      g.beginPath()
      for (let i = 0; i <= 32; i++) {
        const k = i / 32
        g.lineTo(-k * 142, side * Math.cos(f * TAU - k * 5) * (48 - k * 25))
      }
      g.lineWidth = 8
      g.strokeStyle = '#66ffff66'
      g.stroke()
      g.lineWidth = 2
      g.strokeStyle = '#cfffff'
      g.stroke()
      arc(g, 55, '#77faff', 3, f * TAU + side * 1.57, 1.7)
    }
    g.restore()
  }
}
export function raceway(g: G, w: World, alpha: number, ghost?: Ghost) {
  const r = w.race!,
    n = r.cleared,
    gate = r.gate,
    t = w.time
  g.save()
  if (gate) {
    for (let i = n; i < Math.min(n + 3, finish); i++) {
      const a = course[(i + course.length - 1) % course.length],
        b = course[i % course.length]
      const d = distance(a, b)
      g.save()
      g.translate(a.x, a.y)
      g.rotate(angle(a, b))
      g.globalAlpha = i === n ? 0.94 : 0.45
      for (const k of [-1, 1]) {
        g.fillStyle = '#1bebff32'
        g.fillRect(0, k * 89 - 5, d, 10)
        g.fillStyle = '#8be4ff9a'
        g.fillRect(0, k * 89 - 1, d, 2)
      }
      for (let j = 125 + ((t * 76) % 90); j < d - ring - 12; j += 90) {
        poly(
          g,
          i === n ? '#c5ffed' : '#60c4e1',
          [j + 12, 0, j - 4, -14, j - 13, -14, j + 1, 0, j - 13, 14, j - 4, 14],
          '#0a436f',
        )
      }
      g.restore()
    }
    portal(g, gate, ring, t, n === finish - 1 ? 'FINISH' : 'GATE 0' + ((n % course.length) + 1), true)
  }
  if (ghost) {
    const pose = atTime(ghost, t)
    if (pose) {
      g.save()
      g.translate(pose.x, pose.y)
      g.globalAlpha = 0.4
      g.rotate(pose.a + Math.PI / 2)
      paintAirframe(g, ghost.frame, 'player', 'azure')
      g.restore()
      if (distance(w.p, pose) > 100) tag(g, pose.x, pose.y + 61, 'BEST', '#9ee4ff')
    }
  }
  for (const [index, rival] of r.rivals.entries()) {
    if (rival.done) continue
    const j = rival.jet
    const col = index ? '#ff69ef' : '#ffac46'
    g.save()
    g.translate(mix(j.px, j.x, alpha), mix(j.py, j.y, alpha))
    if (distance(w.p, j) > 96) tag(g, 0, -48, rival.name.toUpperCase(), col)
    g.rotate(j.pa + wrap(j.a - j.pa) * alpha + Math.PI / 2)
    g.scale(0.78, 0.78)
    const plume = g.createLinearGradient(0, 29, 0, 156)
    plume.addColorStop(0, col)
    plume.addColorStop(1, col + '00')
    g.fillStyle = plume
    g.fillRect(-6, 34, 12, 122)
    glow(g, 0, 39, 32, col)
    paintAirframe(g, 'kestrel', 'player', index ? 'violet' : 'amber')
    g.restore()
  }
  g.restore()
}
export function trackMap(g: G, c: Camera, w: World) {
  if (c.width < 660 || c.height < 470) return
  const race = w.race!
  g.save()
  g.translate(111, c.height - 110)
  disc(g, 0, 0, 84, '#031222d9')
  arc(g, 84, '#aaf9ff66', 1.4)
  const x = (n: number) => (n - 2000) * 0.059
  g.beginPath()
  for (const p of course) g.lineTo(x(p.x), x(p.y))
  g.closePath()
  g.lineWidth = 3
  g.strokeStyle = '#8ca9bd'
  g.stroke()
  for (const p of course)
    disc(g, x(p.x), x(p.y), race.gate === p ? 7 : 3, race.gate === p ? mint : '#b7c7fc')
  race.rivals.forEach((r, i) => disc(g, x(r.jet.x), x(r.jet.y), 4.8, i ? '#ff69ef' : '#ffac46'))
  g.translate(x(w.p.x), x(w.p.y))
  g.rotate(w.p.a)
  poly(g, '#fff', [10, 0, -6, -6, -3, 0, -6, 6], '#00cee3')
  g.restore()
}
