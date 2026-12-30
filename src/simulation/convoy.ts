import { carrierHull, escortHull, flakDelay, flakRadius } from '../data/strike'
import { enemy, type Enemy, type Player } from './entities'
import { angle, clamp, distance, remember } from './physics'
type Flak = { x: number; y: number; ttl: number }
export class Convoy {
  carrier: Enemy
  escorts: Enemy[]
  breachTime = -10
  flak: Flak[] = []
  private nextLaunch = 6
  private serial = 500
  private nextBomb = 2.35
  constructor() {
    const make = (id: number, x: number, y: number, ship: 'carrier' | 'escort') => {
      const e = enemy(id, 'heavy', x, y, -0.24)
      const big = ship === 'carrier'
      return Object.assign(e, {
        ship,
        hp: big ? carrierHull : escortHull,
        radius: big ? 80 : 49,
        vx: 27,
        vy: -6,
        gun: big ? 2.8 : 1.8 + (id % 2) * 0.8,
        rocket: 4.2,
      })
    }
    this.carrier = make(400, 2110, 1650, 'carrier')
    this.escorts = [make(401, 1790, 1920, 'escort'), make(402, 2430, 1790, 'escort')]
    this.carrier.protected = true
  }
  deploy(p: Player) {
    p.x = p.px = 1900
    p.y = p.py = 2200
    return [this.carrier, ...this.escorts]
  }
  get remaining() {
    return this.escorts.filter((e) => e.hp > 0).length
  }
  updateShield() {
    if (!this.remaining && this.carrier.protected) {
      this.carrier.protected = false
      this.carrier.rocket = 1.75
      return true
    }
    return false
  }
  tick(dt: number, p: Player, wing: Enemy[], blast: (f: Flak, hit: boolean) => void) {
    const c = this.carrier
    for (let i = this.flak.length - 1; i >= 0; i--) {
      const f = this.flak[i]
      f.ttl -= dt
      if (f.ttl <= 0) {
        blast(f, distance(f, p) < flakRadius + p.radius * 0.5)
        this.flak.splice(i, 1)
      }
    }
    if (c.disabled) return
    this.nextLaunch -= dt
    this.nextBomb -= dt
    const enraged = c.hp < carrierHull * 0.5
    if (this.nextLaunch <= 0) {
      this.nextLaunch = enraged ? 6.3 : 9
      if (wing.filter((j) => !j.ship).length < 3) {
        const scout = enemy(
          this.serial++,
          'scout',
          c.x + 48 * Math.cos(c.a),
          c.y + 48 * Math.sin(c.a),
          c.a,
        )
        scout.timer = 0.52
        wing.push(scout)
      }
    }
    if (this.nextBomb <= 0 && distance(p, c) < 1510) {
      this.nextBomb = c.protected ? 4.7 : enraged ? 2.8 : 3.6
      const mark = (ahead: number) =>
        this.flak.push({ x: p.x + p.vx * ahead, y: p.y + p.vy * ahead, ttl: flakDelay })
      mark(flakDelay)
      if (enraged) mark(0.19)
    }
  }
  // The three surface units move in a wide circle under the aircraft.
  advance(e: Enemy, p: Player, dt: number, fire: (bearing: number, rocket: boolean) => void) {
    remember(e)
    e.flash = Math.max(0, e.flash - dt)
    e.a += dt * 0.041
    e.vx = 27 * Math.cos(e.a)
    e.vy = 27 * Math.sin(e.a)
    e.x += e.vx * dt
    e.y += e.vy * dt
    if (e.disabled) return
    const d = distance(p, e)
    const big = e === this.carrier
    e.gun -= dt
    if (!e.protected) e.rocket -= dt
    if (d > 1130 || d < 75) return
    const k = clamp(d / 560, 0.12, 0.7)
    const bearing = angle(e, { x: p.x + k * p.vx, y: p.y + k * p.vy })
    if (e.gun <= 0) {
      const n = big ? 2 : 1
      for (let i = -n; i <= n; i++) fire(bearing + i * 0.17, false)
      e.gun = big && e.hp < carrierHull / 2 ? 1.85 : big ? 2.7 : 2.5
    }
    if (big && e.rocket <= 0) {
      fire(angle(e, p), true)
      e.rocket = e.hp < carrierHull / 2 ? 4.8 : 6.8
    }
  }
}
