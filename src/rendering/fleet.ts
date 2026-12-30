import type { Paint } from '../data/operations'
import { rollDuration } from '../simulation/blackout'
import { glow } from './mission-layer'
import type { Airframe } from '../data/flight'
import type { Jet } from '../simulation/entities'
import { mix, wrap, TAU } from '../simulation/physics'
import { models, plans, sizes, airframeShadow, paintAirframe, type Side } from './aircraft'
type G = CanvasRenderingContext2D

export const bankScale = (j: Jet) => 1 - 0.16 * Math.min(1, Math.abs(j.bank))

export class FleetRenderer {
  // Cache the detailed panel work once per model and paint. Bank, exhaust,
  // hull flashes, roll and canopy glints stay animated above the texture.
  private readonly sprites = new Map<string, HTMLCanvasElement>()
  private cached(g: G, model: Airframe, kind: Side, paint: Paint) {
    if (typeof document === 'undefined') return paintAirframe(g, model, kind, paint)
    const key = model + kind + paint
    let canvas = this.sprites.get(key)
    if (!canvas) {
      canvas = document.createElement('canvas')
      canvas.width = canvas.height = 360
      const ctx = canvas.getContext('2d')!
      ctx.setTransform(3, 0, 0, 3, 180, 180)
      paintAirframe(ctx, model, kind, paint)
      this.sprites.set(key, canvas)
    }
    g.drawImage(canvas, -60, -60, 120, 120)
  }
  draw(
    g: G,
    j: Jet,
    kind: Side,
    boost: boolean,
    alpha: number,
    time: number,
    frame: Airframe,
    paint: Paint = 'amber',
    detail = true,
    roll = 0,
  ) {
    const own = kind === 'player'
    const model = own ? frame : models[kind]
    const { engine, tail } = plans[model]
    const size = sizes[kind]
    g.save()
    g.translate(mix(j.px, j.x, alpha), mix(j.py, j.y, alpha))
    if (detail) {
      g.save()
      g.translate(-19, 26)
      g.rotate(j.pa + wrap(j.a - j.pa) * alpha + Math.PI / 2)
      g.scale(size * 0.91 * bankScale(j), size * 0.91)
      airframeShadow(g, model)
      g.restore()
    }
    g.rotate(j.pa + wrap(j.a - j.pa) * alpha + Math.PI / 2)
    if (roll > 0) {
      const f = TAU * (1 - roll / rollDuration)
      g.transform(0.52 + 0.48 * Math.abs(Math.cos(f)), Math.sin(f) * 0.26, 0, 1, 0, 0)
    }
    g.scale(size * bankScale(j), size)
    // Draw feedback behind the aircraft, including on the frame that takes damage.
    if (j.flash > 0) {
      const light = g.createRadialGradient(0, 0, 12, 0, 0, 55)
      light.addColorStop(0, '#fffbe8')
      light.addColorStop(0.32, own ? '#5ffaffad' : '#ff9a389d')
      light.addColorStop(1, '#ffffff00')
      g.fillStyle = light
      g.globalAlpha = Math.min(1, j.flash * 12)
      g.fillRect(-55, -55, 110, 110)
    }
    g.globalAlpha = 1
    const flame = (boost ? 59 : 24) * (0.93 + 0.07 * Math.sin(time * 63))
    const color = own ? (paint === 'violet' ? '#f580ff' : '#4eeaff') : '#ff6b3b'
    const r = engine ? 4.4 : 5.6
    const grad = g.createLinearGradient(0, tail, 0, tail + flame)
    grad.addColorStop(0, '#fff6db')
    grad.addColorStop(0.32, color)
    grad.addColorStop(1, color + '00')
    for (let i = 0; i < (engine ? 2 : 1); i++) {
      const ex = i ? engine : -engine
      if (detail) glow(g, ex, tail + 4, boost ? 31 : 14, color)
      g.fillStyle = grad
      g.beginPath()
      g.moveTo(ex - r, tail - 1)
      g.lineTo(ex + r, tail - 1)
      g.quadraticCurveTo(ex + r * 0.75, tail + flame * 0.6, ex, tail + flame)
      g.quadraticCurveTo(ex - r * 0.75, tail + flame * 0.6, ex - r, tail - 1)
      g.fill()
      if (boost) {
        g.fillStyle = '#e1ffffce'
        g.beginPath()
        g.ellipse(ex, tail + 6, r * 0.58, 10, 0, 0, TAU)
        g.fill()
      }
    }
    if (detail && Math.abs(j.bank) > 0.37) {
      const side = Math.sign(j.bank)
      const { wing, tip } = plans[model]
      for (const k of [1, -1]) {
        const radius = (Math.abs(j.bank) - 0.36) * (k === side ? 27 : 19)
        glow(g, k * wing, tip, radius, '#c1f5ff')
      }
    }
    if (detail && own && boost) {
      // Condensation expands off the leading edges at high throttle.
      g.save()
      g.scale(1, 0.68)
      const vapor = g.createRadialGradient(0, 24, 10, 0, 24, 59)
      vapor.addColorStop(0, '#e4ffff00')
      vapor.addColorStop(0.59, '#dbffff13')
      vapor.addColorStop(0.82, '#cefcff4a')
      vapor.addColorStop(1, '#cefcff00')
      g.fillStyle = vapor
      g.beginPath()
      g.moveTo(0, -32)
      g.lineTo(61, 46)
      g.quadraticCurveTo(0, 17, -61, 46)
      g.fill()
      g.restore()
      for (const side of engine ? [-1, 1] : [0]) {
        for (let k = 0; k < 3; k++) {
          const d = tail + 13 + k * 11 + 1.5 * Math.cos(time * 35 + k)
          g.fillStyle = ['#ffffffce', '#fff8fca0', '#deffff70'][k]
          g.beginPath()
          g.ellipse(engine * side, d, 3 - k * 0.55, 4.9 - k * 0.55, 0, 0, TAU)
          g.fill()
        }
      }
    }
    this.cached(g, model, kind, paint)
    if (own && detail) {
      const a = Math.cos(j.a + 0.64)
      g.globalAlpha = 0.76 * Math.pow(Math.abs(a), 5)
      glow(g, -1 + a * 2, -24, 6, '#fff4be')
    }
    g.restore()
  }
}
