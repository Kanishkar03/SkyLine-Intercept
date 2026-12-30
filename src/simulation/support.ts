import { systems, EMP_RADIUS, type System } from '../data/operations'
import { angle, distance, lead, mix, steer } from './physics'
import { type Enemy, type Player, type Shot, type Jet } from './entities'
import type { Pool } from '../core/object-pool'

export type Drone = Jet & { timer: number }
export class Support {
  remaining = 0
  cooldown = 0
  drones: Drone[] = []
  uses = 0
  bolts: Jet[] = []
  private burst = 0
  arcTime = 0
  discharge(p: Player, enemies: Enemy[], dt: number, hit: (j: Enemy) => void) {
    this.arcTime = Math.max(0, this.arcTime - dt)
    if (
      this.id !== 'arc' ||
      this.remaining <= 0 ||
      this.burst >= 3 ||
      this.remaining > 2.4 - this.burst * 0.8
    )
      return false
    this.burst++
    this.bolts = [p]
    for (let i = 0; i < 4; i++) {
      const origin = this.bolts[i]
      let best = i ? 480 : 650,
        next: Enemy | undefined
      for (const j of enemies) {
        if (j.protected || j.hp <= 0 || this.bolts.includes(j)) continue
        const d = distance(origin, j)
        if (d <= best) {
          best = d
          next = j
        }
      }
      if (!next) break
      this.bolts.push(next)
      hit(next)
    }
    this.arcTime = 0.33
    return this.bolts.length > 1
  }
  origin = { x: 0, y: 0 }
  private held = false
  constructor(readonly id: System) {}
  get shield() {
    return this.id === 'aegis' && this.remaining > 0
  }
  tick(dt: number, activate: boolean, p: Player, enemies: Enemy[], shots: Pool<Shot>, rapid: boolean) {
    this.remaining = Math.max(0, this.remaining - dt)
    this.cooldown = Math.max(0, this.cooldown - dt)
    if (!this.remaining) this.drones.length = 0
    for (const e of enemies) if (e.disabled) e.disabled = Math.max(0, e.disabled - dt)
    const trigger = activate && !this.held && this.cooldown === 0
    this.held = activate
    if (!trigger) return false
    this.burst = 0
    this.uses++
    this.remaining = systems[this.id].duration
    this.cooldown = systems[this.id].cooldown * (rapid ? 0.6 : 1)
    if (this.id === 'pulse') {
      this.origin = { x: p.x, y: p.y }
      for (const e of enemies) if (distance(p, e) <= EMP_RADIUS) e.disabled = this.remaining
      for (let i = shots.count - 1; i >= 0; i--) {
        const s = shots.items[i]
        if (!s.friendly && distance(p, s) <= EMP_RADIUS) shots.release(i)
      }
    }
    if (this.id === 'wing') {
      for (const sign of [-1, 1]) this.drones.push({ ...p, radius: 10, timer: sign === 1 ? 0.32 : 0.08 })
    }
    return true
  }
  formation(p: Player, enemies: Enemy[], dt: number, fire: (drone: Drone, heading: number) => void) {
    for (let i = 0; i < this.drones.length; i++) {
      const d = this.drones[i],
        side = i === 0 ? -1 : 1
      d.px = d.x
      d.py = d.y
      d.pa = d.a
      const back = 85,
        span = 78
      d.x = mix(d.x, p.x - back * Math.cos(p.a) - side * span * Math.sin(p.a), 1 - Math.exp(-dt * 8))
      d.y = mix(d.y, p.y - back * Math.sin(p.a) + side * span * Math.cos(p.a), 1 - Math.exp(-dt * 8))
      d.vx = (d.x - d.px) / dt
      d.vy = (d.y - d.py) / dt
      let best = 690,
        target: Enemy | undefined
      for (const e of enemies) {
        const r = distance(d, e)
        if (!e.protected && r < best && e.hp > 0) {
          best = r
          target = e
        }
      }
      const wanted = target ? angle(d, lead(d, target, 820, 0.36)) : p.a
      d.a = steer(d.a, wanted, dt * 9)
      d.timer = Math.max(0, d.timer - dt)
      if (target && !d.timer && Math.cos(wanted - d.a) > 0.996) {
        fire(d, d.a)
        d.timer = 0.37
      }
    }
  }
}
