import type { Arena } from './arena'
import { enemy, type Enemy, type Jet } from './entities'
import { angle, distance, remember, TAU } from './physics'
import type { World } from './world'

export const linkRange = 248
export const siegeHP = [0, 205, 440, 1560]
export const stages = ['', 'Shield array', 'Ion cannons', 'Borealis']
const origin = { x: 2000, y: 2000 }

type Fire = (w: World, source: Jet, heading: number, speed: number, damage: number) => void
export class PolarSiege {
  readonly keys = [
    { x: 1650, y: 1827, taken: false },
    { x: 2350, y: 2173, taken: false },
  ]
  locked = false
  time = 80
  link = 0
  linked = false
  pulses = 0
  surge = 0
  beam = 0
  sweep = 0
  delay = 3.3
  rotation = 0.28
  private fired = false
  private grazed = [false, false]
  private count = 0
  get warning() {
    return this.sweep > 0 && this.sweep <= 1.55
  }
  get firing() {
    return this.sweep > 1.55
  }
  deploy(w: World, a: Arena) {
    const k = w.wave
    this.locked = k === 3
    const n = k === 1 ? 4 : k === 2 ? 2 : 1
    for (let j = 0; j < n; j++) {
      const node = enemy(100 + k * 10 + j, k === 3 ? 'ace' : 'heavy', 2000, 2000, 0)
      Object.assign(node, {
        hp: siegeHP[k],
        fortress: k === 3,
        vx: 0,
        vy: 0,
        radius: [0, 33, 46, 78][k],
        timer: (j * TAU) / n,
        gun: 0.9 + 0.36 * j,
      })
      this.place(node, k, 0)
      a.drones.push(node)
    }
    this.sweep = 0
    this.delay = k === 1 ? 3.6 : 2.1
    this.linked = false
  }
  private place(node: Enemy, k: number, dt: number) {
    const a = this.rotation + node.timer
    remember(node)
    node.flash = Math.max(0, node.flash - dt)
    node.x = 2000 + [0, 315, 236, 0][k] * Math.cos(a)
    node.y = 2000 + [0, 180, 144, 0][k] * Math.sin(a)
    node.vx = dt ? (node.x - node.px) / dt : 0
    node.vy = dt ? (node.y - node.py) / dt : 0
    if (!dt) remember(node)
    node.a = a
  }
  danger(p: Jet) {
    const x = p.x - 2000,
      y = p.y - 2000
    return Math.abs(x * Math.sin(this.beam) - y * Math.cos(this.beam)) < p.radius + 14
  }
  // Proximity charges a shared capacitor. Charge survives separation and stage changes.
  private formation(w: World, a: Arena, dt: number) {
    const [one, two] = a.seats
    this.surge = Math.max(0, this.surge - dt)
    this.linked =
      one.engaged && two.engaged && !!one.p.hp && !!two.p.hp && distance(one.p, two.p) < linkRange
    if (!this.linked || this.surge) return
    this.link = Math.min(1, this.link + dt / 2.6)
    if (this.link < 1) return
    this.link = 0
    this.surge = 4
    this.pulses++
    for (const { p } of a.seats) {
      p.overdrive = Math.max(4, p.overdrive)
      p.fuel = 1
      w.events.emit('supply', p)
    }
    for (let j = w.shots.count - 1; j >= 0; j--) if (!w.shots.items[j].friendly) w.shots.release(j)
    w.events.emit('special', one.p)
    w.score.total += 150
  }
  tick(w: World, a: Arena, dt: number, fire: Fire) {
    this.time = Math.max(0, this.time - dt)
    const k = w.wave
    this.rotation += dt * (k === 2 ? -0.69 : k === 1 ? 0.46 : 0.8)
    this.formation(w, a, dt)
    if (this.locked) {
      for (const [i, key] of this.keys.entries()) {
        const { p } = a.seats[i]
        if (key.taken || !p.hp || distance(p, key) > 66) continue
        key.taken = true
        p.fuel = 1
        w.events.emit('gate', key)
        w.score.total += 300
      }
      if (this.keys.every((key) => key.taken)) {
        this.locked = false
        w.events.emit('breach', origin)
      }
    }
    for (const e of a.drones) {
      this.place(e, k, dt)
      e.gun -= dt
      if (e.gun > 0) continue
      const target = a.seats[(this.count++ + e.id) % 2].p
      const aim = angle(e, target)
      if (k === 3) {
        for (let j = 0; j < 12; j++) fire(w, e, this.rotation + (j * TAU) / 12, 211, 9)
        fire(w, e, aim, 346, 13)
      } else {
        for (let j = 1 - k; j < k; j++) fire(w, e, aim + j * 0.21, 267, 11)
      }
      e.gun = [0, 2.15, 1.52, 1.22][k]
      w.events.emit('cannon', { x: e.x, y: e.y, friendly: false })
    }
    this.delay -= dt
    if (this.delay > 0) return
    if (!this.sweep) {
      this.beam = angle(origin, a.seats[this.count % 2].p)
      this.grazed = [false, false]
      this.fired = false
      w.events.emit('lock', origin)
    }
    this.sweep += dt
    if (this.firing) {
      if (!this.fired) {
        this.fired = true
        w.events.emit('rail', origin)
      }
      // At most one hit per pilot per sweep, including perfect dodges.
      this.beam += dt * (k === 2 ? -1 : 1) * (0.38 + k * 0.35)
      for (const { p, immune, roll } of a.seats) {
        if (!p.hp || this.grazed[p.id] || !this.danger(p)) continue
        this.grazed[p.id] = true
        if (immune || roll.evade(p)) continue
        p.hp = Math.max(0, p.hp - 34)
        p.flash = 0.12
        w.events.emit('hit', { x: p.x, y: p.y, friendly: false })
      }
      if (this.sweep >= 2.35) {
        this.sweep = 0
        this.delay = 4.3 - 0.71 * k
      }
    }
  }
  snapshot(a: Arena, k: number) {
    return {
      locked: this.locked,
      time: this.time,
      linked: this.linked,
      link: this.link,
      surge: this.surge,
      pulses: this.pulses,
      warning: this.warning,
      firing: this.firing,
      hp: Math.ceil((100 * a.drones.reduce((v, e) => v + e.hp, 0)) / (siegeHP[k] * [0, 4, 2, 1][k])),
    }
  }
}
