import { idle } from '../config/controls'
import { player, type Player } from './entities'
import { angle, clamp, distance, fly, mix, wrap } from './physics'
import type { Airframe } from '../data/flight'

export const course = [
  [990, 2020],
  [1210, 1190],
  [2050, 820],
  [2810, 1070],
  [3090, 1750],
  [2550, 2140],
  [2610, 2840],
  [1690, 3150],
  [990, 2700],
].map(([x, y]) => ({ x, y }))
export const laps = 2
export const finish = course.length * laps
export const ring = 146
export const bullseye = 64
export const raceLimit = 150
export const timecode = (s: number) => {
  const ms = Math.round(s * 1000)
  return (
    Math.floor(ms / 60000) +
    ':' +
    String(Math.floor(ms / 1000) % 60).padStart(2, '0') +
    '.' +
    String(ms % 1000).padStart(3, '0')
  )
}
export type Ghost = { frame: Airframe; splits: number[]; trace: number[] }
export function atTime(ghost: Ghost, t: number) {
  const { trace, splits } = ghost
  if (t > splits[finish - 1] || !trace.length) return
  const frame = t * 10,
    i = Math.min(trace.length - 3, Math.floor(frame) * 3),
    j = Math.min(trace.length - 3, i + 3)
  const f = frame % 1
  return {
    x: mix(trace[i], trace[j], f),
    y: mix(trace[i + 1], trace[j + 1], f),
    a: (trace[i + 2] + wrap((trace[j + 2] - trace[i + 2]) / 1000) * 1000 * f) / 1000,
  }
}
class Racer {
  cleared = 0
  done = 0
  constructor(
    readonly name: string,
    readonly jet: Player,
    readonly offset: number,
    readonly power: number,
  ) {}
  next() {
    const t = course[this.cleared % course.length]
    return { x: t.x + this.offset, y: t.y + this.offset * 0.41 }
  }
  advance(dt: number, time: number) {
    if (this.done) return
    const j = this.jet,
      gate = this.next()
    const heading = angle(j, gate)
    // Slow down before tight corners. Both rivals fly the same model as the player.
    const error = Math.abs(wrap(heading - j.a))
    const throttle = this.power + Math.sin(time * 0.8 + this.offset) * 0.047 - (error > 0.52 ? 0.28 : 0)
    fly(j, { ...idle, heading, throttle: clamp((throttle - j.throttle) * 9, -1, 1) }, dt)
    if (distance(j, course[this.cleared % course.length]) < ring) {
      this.cleared++
      if (this.cleared === finish) this.done = time
    }
  }
}
export class Circuit {
  readonly rivals = [new Racer('Vega', player(), -100, 0.685), new Racer('Nova', player(), 100, 0.54)]
  readonly splits: number[] = []
  readonly trace: number[] = []
  perfect = 0
  lastPerfect = false
  place = 1
  private frame = 0
  get cleared() {
    return this.splits.length
  }
  get gate() {
    return this.cleared < finish ? course[this.cleared % course.length] : undefined
  }
  get complete() {
    return this.cleared === finish
  }
  deploy(p: Player) {
    for (const { jet, offset } of [...this.rivals, { jet: p, offset: 0 }]) {
      jet.x = jet.px = course[8].x + offset
      jet.y = jet.py = course[8].y
      jet.throttle = 0.82
    }
    this.sample(p)
    return []
  }
  private sample(p: Player) {
    this.trace.push(Math.round(p.x), Math.round(p.y), Math.round(p.a * 1000))
  }
  tick(dt: number, p: Player, time: number) {
    this.frame++
    if (this.frame % 6 === 0) this.sample(p)
    for (const r of this.rivals) r.advance(dt, time)
    const gate = this.gate
    if (!gate) return 0
    const d = distance(p, gate)
    let gain = 0
    if (d <= ring) {
      // Judge the entry line before advancing the target. No waiting inside a gate.
      const dx = gate.x - p.x,
        dy = gate.y - p.y
      this.lastPerfect = Math.abs(dx * p.vy - dy * p.vx) < bullseye * Math.hypot(p.vx, p.vy)
      if (this.lastPerfect) this.perfect++
      this.splits.push(time)
      p.fuel = clamp(p.fuel + (this.lastPerfect ? 0.52 : 0.14))
      gain = this.lastPerfect ? 300 : 150
    }
    this.place = 1
    for (const r of this.rivals) {
      if (
        r.cleared > this.cleared ||
        (r.cleared === this.cleared && this.gate && distance(r.jet, this.gate) < distance(p, this.gate))
      )
        this.place++
    }
    return gain
  }
  get bonus() {
    return Math.max(0, Math.round((raceLimit - this.splits[finish - 1]) * 20)) + 1800
  }
}
