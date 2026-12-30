import { Pool } from '../core/object-pool'
import type { World } from '../simulation/world'
import type { Jet } from '../simulation/entities'
import { TAU, type Point } from '../simulation/physics'
import { disc, plans, sizes, models, type Side } from './aircraft'
import { bankScale } from './fleet'
import type { Airframe } from '../data/flight'

const particle = () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0, r: 0, color: '', trail: false })
export class Effects {
  readonly particles = new Pool(2304, particle)
  private detonations: (Point & { delay: number })[] = []
  private points: { x: number; y: number; life: number; gain: number }[] = []
  reset() {
    this.particles.reset()
    this.points = []
    this.detonations = []
  }
  constructor(w: World) {
    w.events.on('hit', (p) => this.burst(p, 8, 165, 0.31, 4))
    w.events.on('flak', (p) => {
      this.burst(p, 36, 329, 0.46, 7)
      this.points.push({ ...p, life: 0.94, gain: 0 })
    })
    w.events.on('breach', (p) => {
      for (let i = 0; i < 74; i++) {
        const a = (TAU * i) / 74
        this.add(
          { x: p.x + 138 * Math.cos(a), y: p.y + 138 * Math.sin(a) },
          176 * Math.cos(a),
          176 * Math.sin(a),
          0.65,
          3,
          '#8be9ff',
          true,
        )
      }
    })
    w.events.on('down', (p) => {
      this.burst(p, 64, 253, 0.84, 12)
      this.add(p, 0, 0, 0.23, 36, '#fff6cb')
      this.points.push({ ...p, life: 1 })
      if (p.fortress) {
        // Secondary detonations ripple out from the fuselage to the wingtips.
        const heading = w.convoy ? w.convoy.carrier.a + Math.PI / 2 : (w.op.boss?.a ?? 0)
        for (let i = 0; i < 6; i++) {
          const offset = (i % 2 ? 1 : -1) * (30 + Math.floor(i / 2) * 34)
          this.detonations.push({
            x: p.x - Math.sin(heading) * offset - 12 * Math.cos(heading),
            y: p.y + Math.cos(heading) * offset - 12 * Math.sin(heading),
            delay: 0.08 + 0.093 * i,
          })
        }
      }
    })
    w.events.on('gate', (p) => {
      for (let i = 0; i < 36; i++) {
        const a = (TAU * i) / 36
        this.add(p, Math.cos(a) * 285, Math.sin(a) * 285, 0.58, 3.1, i % 2 ? '#54ffed' : '#ebffff', true)
      }
    })
    w.events.on('supply', (p) => {
      const color =
        w.supplies.banner === 'Hull repair'
          ? '#68ffbf'
          : w.supplies.banner === 'Rearmed'
            ? '#61eaff'
            : '#d895ff'
      for (let i = 0; i < 24; i++) {
        const a = (i * TAU) / 24
        this.add(p, Math.cos(a) * 180, Math.sin(a) * 180, 0.47, 3, color)
      }
    })
    w.events.on('flare', (p) => {
      for (let i = 0; i < 25; i++) {
        const a = w.p.a + Math.PI + Math.sin(i) * 1.25
        const v = 120 + Math.random() * 170
        this.add(p, Math.cos(a) * v, Math.sin(a) * v, 1.2, 5, '#fff278')
      }
    })
  }
  private add(p: Point, vx: number, vy: number, life: number, r: number, color: string, trail = false) {
    const s = this.particles.take()
    if (!s) return
    s.x = p.x
    s.y = p.y
    s.vx = vx
    s.vy = vy
    s.max = s.life = life
    s.r = r
    s.color = color
    s.trail = trail
  }
  private burst(p: Point, n: number, velocity: number, duration: number, r: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        v = velocity * Math.random()
      this.add(
        p,
        v * Math.cos(a),
        v * Math.sin(a),
        duration * (0.4 + Math.random() * 0.6),
        1 + r * Math.random(),
        ['#ff5425', '#ffb525', '#ffda69', '#fffbd2', '#374366'][i % 5],
      )
    }
  }
  private trail(j: Jet, side: Side, frame: Airframe, boost = false) {
    const own = side === 'player'
    const fx = Math.cos(j.a),
      fy = Math.sin(j.a)
    if (j.hp < 30) this.add(j, 0, 0, 0.8, 5 + Math.random() * 5, '#263a55')
    if (!own && Math.abs(j.bank) < 0.42) return
    const { wing, tip } = plans[frame]
    const offset = tip * sizes[side]
    const span = wing * sizes[side] * bankScale(j)
    for (const sign of [-1, 1]) {
      const d = sign * span
      const p = { x: j.x - fx * offset - fy * d, y: j.y - fy * offset + fx * d }
      this.add(
        p,
        -fx * 13,
        -fy * 13,
        (boost ? 1 : own ? 0.55 : 0.25) + Math.abs(j.bank) * 0.25,
        boost ? 3 : 1.8,
        '#efffff',
        true,
      )
    }
  }
  tick(w: World, dt: number) {
    for (let i = this.particles.count - 1; i >= 0; i--) {
      const s = this.particles.items[i]
      s.life -= dt
      if (s.life <= 0) {
        this.particles.release(i)
        continue
      }
      s.x += s.vx * dt
      s.y += s.vy * dt
    }
    for (let i = this.points.length - 1; i >= 0; i--) {
      const p = this.points[i]
      p.life -= dt

      if (p.life <= 0) this.points.splice(i, 1)
    }
    for (let i = this.detonations.length - 1; i >= 0; i--) {
      const d = this.detonations[i]
      d.delay -= dt
      if (d.delay > 0) continue
      this.burst(d, 34, 305, 0.72, 9)
      this.points.push({ ...d, life: 1, gain: 0 })
      this.detonations.splice(i, 1)
    }
    if (w.finished) return
    if (w.arena) {
      if (!w.arena.ready && !w.arena.rest)
        for (const { p } of w.arena.seats) if (p.hp) this.trail(p, 'player', p.frame, p.boosting)
      return
    }
    this.trail(w.p, 'player', w.p.frame, w.p.boosting)
    for (const e of w.enemies) if (!e.ship) this.trail(e, e.kind, models[e.kind])
    for (let i = 0; i < w.shots.count; i++) {
      const b = w.shots.items[i]
      if (b.homing) this.add(b, 0, 0, 0.48, 4.3, b.friendly ? '#d4ffff' : '#ffd697')
    }
  }
  draw(g: CanvasRenderingContext2D, detail = true) {
    for (let i = 0; i < this.particles.count; i++) {
      const s = this.particles.items[i]
      const f = s.life / s.max
      g.globalAlpha = f * (s.trail ? 0.63 : 1)
      if (s.trail || s.color === '#fff278') {
        g.beginPath()
        g.moveTo(s.x, s.y)
        g.lineTo(s.x - s.vx * (s.trail ? 0.48 : 0.073), s.y - s.vy * (s.trail ? 0.48 : 0.073))
        g.strokeStyle = s.color
        g.lineWidth = s.r * (2 - f)
        g.lineCap = 'round'
        g.stroke()
      } else if (detail && s.color === '#374366' && s.max > 0.31) {
        // Smoke grows and loses opacity while the embers cool.
        const radius = 5 + s.r * (3.5 - 2.1 * f)
        g.globalAlpha = 0.78 * f
        const smoke = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, radius)
        smoke.addColorStop(0, '#263041')
        smoke.addColorStop(0.5, '#384455af')
        smoke.addColorStop(1, '#303e5400')
        g.fillStyle = smoke
        g.fillRect(s.x - radius, s.y - radius, 2 * radius, 2 * radius)
      } else if (detail && s.max > 0.31 && s.r < 6) {
        g.beginPath()
        g.moveTo(s.x, s.y)
        g.lineTo(s.x - s.vx * 0.063 * f, s.y - s.vy * 0.063 * f)
        g.strokeStyle = s.color
        g.lineWidth = 0.8 + s.r * f * 0.55
        g.stroke()
      } else disc(g, s.x, s.y, s.r * (0.35 + f), s.color)
    }
    g.font = 'italic 900 23px Barlow, sans-serif'
    g.textAlign = 'center'
    for (const p of this.points) {
      const elapsed = 1 - p.life
      if (elapsed < 0.64) {
        const radius = 30 + 114 * Math.sqrt(elapsed)
        g.globalAlpha = 1 - elapsed / 0.64
        const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius)
        grad.addColorStop(0, '#fffedd')
        grad.addColorStop(0.17, '#ffb84e')
        grad.addColorStop(0.41, '#ff602a84')
        grad.addColorStop(1, '#ff562000')
        g.fillStyle = grad
        g.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2)
        g.beginPath()
        g.arc(p.x, p.y, radius * 1.05, 0, TAU)
        g.lineWidth = 1.8
        g.strokeStyle = '#ffe6ad99'
        g.stroke()
      }
      if (detail && elapsed < 0.49) {
        // Thin streaks of hot fragments rotate and cool as the blast expands.
        g.save()
        g.translate(p.x, p.y)
        g.globalAlpha = (1 - elapsed / 0.49) * 0.88
        for (let j = 0; j < 13; j++) {
          g.rotate(2.39996)
          const x = 12 + (180 + Math.sin(j * 8.3) * 97) * Math.sqrt(elapsed)
          const r = (1 - elapsed / 0.49) * (3 + (j % 4))
          g.fillStyle = j % 2 ? '#ffe6ae' : '#ff7943'
          g.beginPath()
          g.moveTo(x - r * 3, 1)
          g.lineTo(x + r, 0)
          g.lineTo(x + 1, r * 0.7)
          g.fill()
        }
        g.restore()
      }
      if (!p.gain) continue
      g.globalAlpha = Math.min(1, p.life * 3)
      g.lineWidth = 4
      g.strokeStyle = '#142a51'
      g.strokeText('+' + p.gain, p.x, p.y - 12 - elapsed * 64)
      g.fillStyle = '#ffdf63'
      g.fillText('+' + p.gain, p.x, p.y - 12 - elapsed * 64)
    }
    g.globalAlpha = 1
  }
}
