import { type Paint, FORTRESS_HP } from '../data/operations'
import { drawFortress, glow, objectiveArrow, objectives, supportFX } from './mission-layer'
import { surface } from './maritime'
import { carrierHull, escortHull, focusDuration } from '../data/strike'
import type { Ghost } from '../simulation/circuit'
import { blackout, raceway, trackMap, lightning } from './night'
import { integrity } from '../simulation/blackout'
import { arenaView } from './arena-view'
import { Camera } from './camera'
import { Sky } from './sky'
import { Effects } from './effects'
import { FleetRenderer } from './fleet'
import { scope, supplyMarkers } from './tactical'
import { ACE_HEALTH } from '../data/flight'
import { disc, poly } from './aircraft'
import type { World } from '../simulation/world'
import { clamp, mix, wrap, TAU, edgeDistance } from '../simulation/physics'
import data from '../data/balance.json'

export class Renderer {
  ghost?: Ghost
  readonly camera = new Camera()
  private fleet = new FleetRenderer()
  private readonly g: CanvasRenderingContext2D
  private sky?: Sky
  private fx: Effects
  constructor(
    private canvas: HTMLCanvasElement,
    private w: World,
  ) {
    this.g = canvas.getContext('2d', { alpha: false })!
    this.fx = new Effects(w)
    w.events.on('hit', (e) => {
      if (!e.friendly) this.camera.trauma = 0.8
    })
    w.events.on('down', (e) => {
      this.camera.trauma = e.kind === 'ace' || e.fortress ? 1 : 0.53
    })
    window.addEventListener('resize', this.resize)
    this.resize()
  }
  private slowWindows = 0
  private fastWindows = 0
  private economy = false
  adapt(fps: number) {
    // Use hysteresis so that changing detail doesn't continually alternate between tiers.
    // Only the Canvas changes resolution. Controls and collision coordinates stay in world units.
    this.slowWindows = fps < 47 ? this.slowWindows + 1 : 0
    this.fastWindows = fps >= 59 ? this.fastWindows + 1 : 0
    if (this.slowWindows >= 2 || this.fastWindows >= 16) {
      const down = this.slowWindows >= 2
      if (down && fps < 28 && this.camera.dpr <= 1) this.economy = true
      if (!down && this.camera.dpr >= 0.75) this.economy = false
      const change = down ? (fps < 28 ? -0.5 : -0.25) : 0.25
      const dpr = clamp(this.camera.dpr + change, this.economy ? 0.57 : 0.75, this.maxDpr())
      if (dpr !== this.camera.dpr) this.fit(dpr)
      this.fastWindows = this.slowWindows = 0
    }
  }
  private maxDpr() {
    return clamp(
      Math.min(window.devicePixelRatio, Math.sqrt(4000000 / (innerWidth * innerHeight))),
      0.75,
      2,
    )
  }
  private resize = () => this.fit(this.maxDpr())
  private fit(dpr: number) {
    const c = this.camera
    c.dpr = dpr
    c.width = innerWidth
    c.height = innerHeight
    this.canvas.width = Math.round(c.width * c.dpr)
    this.canvas.height = Math.round(c.height * c.dpr)
    c.zoom = c.base * c.factor
  }
  reset() {
    this.sky ??= new Sky()
    this.camera.reset(this.w.p)
    this.fx.reset()
  }
  tick(dt: number) {
    this.fx.tick(this.w, dt)
  }
  render(dt: number, alpha: number, shake: boolean, detail: boolean, paint: Paint) {
    const w = this.w,
      g = this.g,
      c = this.camera
    detail = detail && !this.economy
    c.update(w.p, dt, shake)
    g.setTransform(c.dpr, 0, 0, c.dpr, 0, 0)
    if (w.arena) {
      arenaView(g, w, this.sky!, this.fleet, this.fx, c, alpha, detail)
      return
    }
    if (c.lens !== 'Flight') {
      g.fillStyle = '#051327'
      g.fillRect(0, 0, c.width, c.height)
    }
    g.save()
    g.translate(c.width / 2, c.height / 2)
    g.scale(c.zoom, c.zoom)
    if (c.lens === 'Chase') {
      g.rotate(-(w.p.pa + wrap(w.p.a - w.p.pa) * alpha) - Math.PI / 2)
      c.eyeX = w.p.x + w.p.vx * 0.23
      c.eyeY = w.p.y + w.p.vy * 0.23
    }
    this.sky?.draw(g, c, w.time, w.op.region, w.p, detail)
    g.translate(-c.eyeX, -c.eyeY)
    if (edgeDistance(w.p) < 900) {
      const s = data.world.size
      g.save()
      g.strokeStyle = '#ffc660d0'
      g.lineWidth = 4
      g.setLineDash([18, 18])
      g.strokeRect(0, 0, s, s)
      g.restore()
    }
    surface(g, w, alpha, detail)
    if (w.grid) blackout(g, w, detail)
    if (w.race) raceway(g, w, alpha, this.ghost)
    objectives(g, w, alpha)
    supplyMarkers(g, w)
    this.fx.draw(g, detail)
    for (const j of w.enemies) {
      if (j.ship || j.reactor) continue
      if (j.fortress) {
        drawFortress(g, j, w, alpha)
        continue
      }
      if (
        Math.abs(j.x - c.eyeX) > c.extentX / (2 * c.zoom) + 85 ||
        Math.abs(j.y - c.eyeY) > c.extentY / (2 * c.zoom) + 85
      )
        continue
      this.fleet.draw(g, j, j.kind, false, alpha, w.time, w.p.frame, paint, detail)
    }
    g.lineCap = 'round'
    for (let i = 0; i < w.shots.count; i++) {
      const s = w.shots.items[i]
      const x = mix(s.px, s.x, alpha),
        y = mix(s.py, s.y, alpha)
      if (
        Math.abs(x - c.eyeX) > c.extentX / (2 * c.zoom) + 55 ||
        Math.abs(y - c.eyeY) > c.extentY / (2 * c.zoom) + 55
      )
        continue
      const rail = s.friendly && s.vx * s.vx + s.vy * s.vy > 1290 ** 2
      if (rail) {
        g.lineWidth = 16
        g.strokeStyle = '#ac7aff65'
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x - s.vx * 0.07, y - s.vy * 0.07)
        g.stroke()
        g.lineWidth = 6
        g.strokeStyle = '#d4b1ff'
        g.stroke()
        if (detail) glow(g, x, y, 29, '#a364ff')
      }
      const length = s.homing ? 0.051 : s.friendly ? 0.029 : 0.036
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x - s.vx * length, y - s.vy * length)
      g.strokeStyle = s.friendly ? '#2ac6ff62' : '#ff4b3575'
      g.lineWidth = s.homing ? 15 : 10
      g.stroke()
      g.strokeStyle = s.friendly ? '#0696e0' : '#bc1b38'
      g.lineWidth = s.homing ? 10 : 7
      g.stroke()
      g.strokeStyle = s.friendly ? '#72ffff' : '#ff9834'
      g.lineWidth = s.homing ? 7 : 5
      g.stroke()
      g.strokeStyle = s.friendly ? 'white' : '#fff6ae'
      g.lineWidth = 2.5
      g.stroke()
      if (s.homing) {
        if (detail) glow(g, x, y, 21, s.friendly ? '#00caff' : '#ff3208')
        g.save()
        g.translate(x, y)
        g.rotate(Math.atan2(s.vy, s.vx))
        poly(
          g,
          '#fffddd',
          [12, 0, 4, -3, -5, -3, -10, -6, -8, 0, -10, 6, -5, 3, 4, 3],
          s.friendly ? '#117cca' : '#f44a24',
        )
        g.restore()
      }
    }
    supportFX(g, w, alpha)
    lightning(g, w)
    if (!w.dead)
      this.fleet.draw(
        g,
        w.p,
        'player',
        w.p.boosting,
        alpha,
        w.time,
        w.p.frame,
        paint,
        detail,
        w.roll.active,
      )
    g.restore()
    if (c.lens !== 'Flight') return
    if (!w.dead && !w.finished) {
      objectiveArrow(g, w, c)
      if (w.race) trackMap(g, c, w)
      else {
        this.indicators()
        scope(g, c, w)
      }
    }
    if (w.focus.active > 0) {
      g.save()
      const f = Math.min(1, w.focus.active * 6, (focusDuration - w.focus.active) * 10)
      const radius = Math.hypot(c.width, c.height) / 2
      const tint = g.createRadialGradient(
        c.width / 2,
        c.height / 2,
        0,
        c.width / 2,
        c.height / 2,
        radius,
      )
      tint.addColorStop(0, '#18274600')
      tint.addColorStop(0.57, '#28389b26')
      tint.addColorStop(1, '#00d9ff85')
      g.fillStyle = tint
      g.globalAlpha = f
      g.fillRect(0, 0, c.width, c.height)
      g.translate(c.screenX(w.p.x), c.screenY(w.p.y))
      g.strokeStyle = '#78edffba'
      g.lineWidth = 2.4
      const arc = w.focus.active / focusDuration
      for (const side of [-1, 1]) {
        g.beginPath()
        g.arc(0, 0, 67 * c.zoom, (side * Math.PI) / 2 - 0.86 * arc, (side * Math.PI) / 2 + 0.86 * arc)
        g.stroke()
      }
      g.restore()
    }
    if (w.p.flash > 0 || w.p.hp <= 25) {
      const f = Math.min(c.width, c.height)
      const grad = g.createRadialGradient(
        c.width / 2,
        c.height / 2,
        f * 0.36,
        c.width / 2,
        c.height / 2,
        Math.max(c.width, c.height) * 0.58,
      )
      grad.addColorStop(0, '#e0263700')
      grad.addColorStop(1, '#e02637')
      g.globalAlpha = clamp(w.p.flash * 3 + (w.p.hp <= 25 ? 0.31 + Math.sin(w.time * 5) * 0.14 : 0))
      g.fillStyle = grad
      g.fillRect(0, 0, c.width, c.height)
      g.globalAlpha = 1
    }
  }
  private indicators() {
    const g = this.g,
      w = this.w,
      c = this.camera,
      p = w.p
    const px = c.screenX(p.x),
      py = c.screenY(p.y)
    const hw = c.width / 2,
      hh = c.height / 2
    g.save()
    g.translate(px, py)
    g.rotate(p.a)
    g.strokeStyle = '#f4ffffa0'
    g.lineWidth = 1.6
    g.beginPath()
    const offset = Math.max(61, c.zoom * 66)
    g.moveTo(offset - 8, 0)
    g.lineTo(offset + 8, 0)
    g.moveTo(offset, -6)
    g.lineTo(offset, 6)
    g.stroke()
    if (p.flare > data.flares.cooldown - data.flares.duration) {
      g.strokeStyle = '#ffe46b'
      g.beginPath()
      g.arc(0, 0, 45, 0, TAU)
      g.stroke()
    }
    g.restore()
    for (const e of w.enemies) {
      const x = c.screenX(e.x),
        y = c.screenY(e.y)
      const color = e.protected
        ? '#68eaff'
        : e.ship
          ? '#ff9c4d'
          : e.fortress
            ? '#ff3853'
            : e.kind === 'ace'
              ? '#ffca3b'
              : '#ff6247'
      const slope = (x - hw) / Math.max(1, Math.abs(y - hh))
      const underConsole = Math.abs(slope * (hh - 75)) < 360
      const padTop = c.width < 700 ? 90 : Math.min(160, hh * 0.35)
      const padBottom = underConsole ? Math.min(c.width < 700 ? 128 : 157, hh * 0.4) : 40
      if (x < 0 || y < 0 || x > c.width || y > c.height) {
        const a = Math.atan2(y - hh, x - hw)
        const k = Math.min(
          (hw - 24) / Math.max(1, Math.abs(x - hw)),
          Math.max(32, hh - (y < hh ? padTop : padBottom)) / Math.max(1, Math.abs(y - hh)),
        )
        const ex = hw + (x - hw) * k,
          ey = hh + (y - hh) * k
        g.save()
        g.translate(ex, ey)
        g.rotate(a)
        disc(g, 0, 0, 14, '#0a193ca6')
        poly(g, color, [11, 0, -6, -7, -3, 0, -6, 7], '#fff2db')
        g.restore()
        continue
      }
      const r = Math.max(17, (e.radius + 6) * c.zoom) + 5
      g.save()
      g.translate(x, y)
      const tracked = e.id === p.target
      if (tracked) {
        const locked = p.lock === 1 && p.ammo > 0 && p.rocket <= 0
        const d = r + 7 + (1 - p.lock) * 6
        g.strokeStyle = locked ? '#92ffae' : '#fffbd1'
        g.lineWidth = 2
        for (let k = 0; k < 4; k++) {
          g.rotate(Math.PI / 2)
          g.beginPath()
          g.moveTo(d - 10, d)
          g.lineTo(d, d)
          g.lineTo(d, d - 10)
          g.stroke()
        }
        if (locked) {
          g.fillStyle = '#112e3a'
          g.fillRect(-24, -d - 25, 48, 17)
          g.font = 'bold 12px Barlow, sans-serif'
          g.textAlign = 'center'
          g.fillStyle = '#a0ffbb'
          g.fillText('LOCK', 0, -d - 12)
        }
      }
      if (e.reactor && e.protected) continue
      if (e.ship && !tracked) {
        g.fillStyle = '#03182bed'
        g.fillRect(-45, -r - 32, 90, 19)
        g.fillStyle = color
        g.textAlign = 'center'
        g.font = 'bold 14px "Barlow Condensed", sans-serif'
        g.fillText(e.protected ? 'SHIELDED' : e.ship === 'carrier' ? 'CARRIER' : 'DESTROYER', 0, -r - 18)
      }
      g.fillStyle = '#162748'
      g.fillRect(-19, -r - 9, 38, 5)
      g.fillStyle = color
      g.fillRect(
        -18,
        -r - 8,
        (36 * e.hp) /
          (e.reactor
            ? integrity
            : e.ship
              ? e.ship === 'carrier'
                ? carrierHull
                : escortHull
              : e.fortress
                ? FORTRESS_HP
                : w.mission === 'hunt' && e.kind === 'ace'
                  ? ACE_HEALTH
                  : data.enemies[e.kind].hp),
        3,
      )
      if (e.kind === 'ace' && !tracked) {
        g.font = 'bold 13px Barlow, sans-serif'
        g.textAlign = 'center'
        g.lineWidth = 3
        g.strokeStyle = '#102243'
        g.strokeText('ACE', 0, -r - 14)
        g.fillStyle = '#ffdd78'
        g.fillText('ACE', 0, -r - 14)
      }
      g.restore()
      if (tracked && w.aim) {
        const tx = c.screenX(w.aim.x),
          ty = c.screenY(w.aim.y)
        g.save()
        g.setLineDash([3, 5])
        g.strokeStyle = '#aff7ffbd'
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(tx, ty)
        g.stroke()
        g.restore()
        g.beginPath()
        g.arc(tx, ty, 10, 0, TAU)
        g.strokeStyle = '#14304f'
        g.lineWidth = 3.5
        g.stroke()
        g.strokeStyle = '#85ffff'
        g.lineWidth = 2
        g.stroke()
        disc(g, tx, ty, 2.25, 'white')
      }
    }
  }
}
