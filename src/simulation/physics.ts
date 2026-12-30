import { fleet } from '../data/flight'
import data from '../data/balance.json'
import type { Commands } from '../config/controls'
import type { Jet, Player } from './entities'

export type Point = { x: number; y: number }
export const TAU = Math.PI * 2
export const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(v, max))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const wrap = (r: number) => r - TAU * Math.floor((r + Math.PI) / TAU)
export const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
export const speed = (a: Jet) => Math.hypot(a.vx, a.vy)
export const steer = (heading: number, target: number, limit: number) =>
  wrap(heading + clamp(wrap(target - heading), -limit, limit))

const { player: cfg, world } = data
export function authority(v: number) {
  const delta = (v - cfg.corner) / cfg.corner
  return cfg.turn * clamp(1 - Math.abs(delta) * (delta < 0 ? 0.82 : 0.54), 0.32, 1)
}
export function edgeDistance(p: Point) {
  return Math.min(p.x, p.y, world.size - p.x, world.size - p.y)
}
// Return authority rises continuously. Flight remains unconstrained in position.
export function turnBack(j: Jet, wanted: number, dt: number) {
  const strength = clamp((world.margin - 80 - edgeDistance(j)) / 250)
  const inward = Math.atan2(world.size / 2 - j.y, world.size / 2 - j.x)
  const error = wrap(inward - j.a)
  return mix(wanted, clamp(error * 3.5, -4.5, 4.5), strength) * dt
}
export function remember(j: Jet) {
  j.px = j.x
  j.py = j.y
  j.pa = j.a
}
export function fly(p: Player, c: Commands, dt: number) {
  remember(p)
  const spec = fleet[p.frame]
  p.throttle = clamp(p.throttle + c.throttle * dt * 0.72, 0, 1)
  if (!c.boost || p.fuel > 0.34) p.exhausted = false
  p.boosting = c.boost && p.fuel > 0 && !p.exhausted
  p.fuel = clamp(p.fuel + dt * (p.boosting ? -1 / cfg.boostTime : 1 / cfg.recharge))
  if (p.fuel <= 0) p.exhausted = true
  const v = speed(p)
  const turn = c.heading === null ? c.turn : clamp(wrap(c.heading - p.a) * 2.55, -1, 1)
  p.bank = mix(p.bank, turn, 1 - Math.exp(-dt * (c.heading === null ? 13 : 22)))
  p.a = wrap(p.a + turnBack(p, p.bank * authority(v) * spec.turn, dt))
  const fx = Math.cos(p.a),
    fy = Math.sin(p.a)
  const desired = p.boosting ? spec.boost : mix(76, spec.top, p.throttle)
  const thrust = cfg.drag * desired * desired
  const drag = cfg.drag * v
  const lateral = p.vy * fx - p.vx * fy
  const brake = c.throttle < 0 ? 0.38 : 0
  p.vx += dt * (fx * thrust + fy * lateral * 5.6 - (drag + brake) * p.vx)
  p.vy += dt * (fy * thrust - fx * lateral * 5.6 - (drag + brake) * p.vy)
  p.x += p.vx * dt
  p.y += p.vy * dt
}

// Solve |relative position + relative velocity * t| = muzzle speed * t.
export function lead(shooter: Jet, target: Jet, muzzle: number, inherit = 0): Point {
  const x = target.x - shooter.x,
    y = target.y - shooter.y
  const vx = target.vx - shooter.vx * inherit,
    vy = target.vy - shooter.vy * inherit
  const a = vx * vx + vy * vy - muzzle * muzzle,
    b = 2 * (x * vx + y * vy),
    c = x * x + y * y
  const d = b * b - 4 * a * c
  let t = 0
  if (Math.abs(a) < 1e-6) t = b < 0 ? -c / b : 0
  else if (d >= 0) {
    const t1 = (-b - Math.sqrt(d)) / (2 * a),
      t2 = (-b + Math.sqrt(d)) / (2 * a)
    t = t1 > 0 ? t1 : Math.max(0, t2)
  }
  return { x: target.x + vx * t, y: target.y + vy * t }
}
