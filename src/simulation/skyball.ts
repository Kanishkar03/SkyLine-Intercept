import type { Arena } from './arena'
import type { World } from './world'
import { angle, clamp, distance, wrap } from './physics'

export const goalX = 552,
  ballWall = 256,
  goalHalf = 106,
  targetGoals = 3
const fresh = () => ({ x: 2000, y: 2000, px: 2000, py: 2000, vx: 0, vy: 0, spin: 0, last: -1, hot: 0 })
const stats = () => ({ contacts: 0, saves: 0, strikes: 0, fastest: 0 })

export class Skyball {
  ball = fresh()
  time = 90
  extra = false
  stats = [stats(), stats()]
  private locks = [0, 0]
  private rallied = 0
  get opening() {
    return this.extra ? 180 : goalHalf
  }
  kickoff(wave: number) {
    this.ball = fresh()
    this.locks = [0, 0]
    this.rallied = 0
    // Alternate the direction of the toss, independent of the scoring side.
    this.ball.vy = [0, 83, -91, 55, -48, 74][wave] ?? -75
  }
  pilot(a: Arena, i: number, skilled: boolean) {
    const { p, roll } = a.seats[i],
      b = this.ball
    const side = i ? -1 : 1,
      d = distance(p, b),
      t = clamp(d / 490, 0.03, skilled ? 0.36 : 0.13)
    const predicted = b.y - 2000 + b.vy * t
    const x = clamp(b.x + b.vx * t, 1482, 2518)
    const y = 2000 + Math.sign(predicted) * (ballWall - Math.abs(ballWall - Math.abs(predicted)))
    const aim = Math.atan2(2000 - y, 2000 + side * goalX - x)
    // Get behind the ball for a shot, but meet an approaching ball early to clear it.
    const behind = (p.x - b.x) * side
    const save = (b.x - 2000) * side < -300 && b.vx * side < 0
    const offset = save || !skilled ? 0 : behind > -55 && d > 95 ? 115 : d > 155 ? 49 : 4
    const desired =
      skilled && d < 124 && behind < 0 && !roll.cooldown
        ? aim
        : angle(p, { x: x - Math.cos(aim) * offset, y: y - Math.sin(aim) * offset })
    const heading = desired + (skilled ? 0.04 : 0.67) * Math.sin(a.clock * 2.2 + i * 2)
    const aligned = Math.abs(wrap(angle(p, b) - p.a)) < 0.59
    return {
      heading,
      boost: p.fuel > 0.21 && aligned && (d > 135 || save) && (skilled || save),
      roll:
        !roll.cooldown &&
        d < 116 &&
        (skilled || save) &&
        (save || (behind < 0 && Math.abs(wrap(aim - p.a)) < 0.56)),
    }
  }
  private finish(w: World, a: Arena) {
    const [one, two] = a.seats.map((s) => s.wins)
    a.winner = one === two ? -1 : one > two ? 0 : 1
    w.outcome = a.winner === -1 ? 'timeout' : a.winner === 0 ? 'victory' : 'lost'
    if (a.winner === 0 && a.seats[0].engaged) {
      w.bonus = 500 + Math.floor(this.time) * 10
      w.score.total += w.bonus
    }
  }
  tick(w: World, a: Arena, dt: number) {
    const b = this.ball
    b.px = b.x
    b.py = b.y
    this.rallied += dt
    b.hot = Math.max(0, b.hot - dt)
    this.time = Math.max(0, this.time - dt)
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.vx *= Math.exp(-0.39 * dt)
    b.vy *= Math.exp(-0.39 * dt)
    b.spin += ((b.vx + 0.33 * b.vy) * dt) / 23
    // Gather both contacts from the same starting state. A contested strike
    // resolves as a single vector sum so neither seat gets priority.
    let ux = 0,
      uy = 0,
      count = 0,
      fast = 0,
      owner = -1
    for (let i = 0; i < 2; i++) {
      const { p, roll, engaged } = a.seats[i]
      this.locks[i] = Math.max(0, this.locks[i] - dt)
      const d = distance(p, b),
        strike = roll.active > 0.46 && d < 132
      if (!engaged || this.locks[i] || (d > 53 && !strike)) continue
      const contact = angle(p, b),
        delta = wrap(p.a - contact)
      const shot = strike ? p.a : contact + clamp(delta, -1.6, 1.6) * (p.boosting ? 0.64 : 0.43)
      const force = strike ? 790 : p.boosting ? 642 : 413
      const s = this.stats[i]
      s.contacts++
      s.strikes += Number(strike)
      s.fastest = Math.max(s.fastest, force)
      if (
        (i ? 1 : -1) * (b.x - 2000) > 365 &&
        (i ? 1 : -1) * b.vx > 65 &&
        Math.abs(b.y - 2000) < this.opening + 35
      ) {
        s.saves++
        if (!i) w.score.total += 200
      }
      if (!i) w.score.total += 25
      this.locks[i] = 0.26
      ux += force * Math.cos(shot)
      uy += force * Math.sin(shot)
      count++
      if (force > fast) {
        fast = force
        owner = i
      } else if (force === fast) owner = -1
      p.fuel = clamp(p.fuel + 0.14)
    }
    if (count) {
      b.vx = ux / count
      b.vy = uy / count
      if (Math.hypot(b.vx, b.vy) < 110) b.vy = b.y > 2000 ? -210 : 210
      b.last = owner
      b.hot = fast > 700 ? 0.75 : 0.35
      w.events.emit(fast > 700 ? 'rail' : 'arc', b)
      w.events.emit('hit', { x: b.x, y: b.y, friendly: true })
    }
    if (Math.abs(b.y - 2000) > ballWall) {
      b.y = 2000 + Math.sign(b.y - 2000) * ballWall
      b.vy *= -0.93
    }
    if (Math.abs(b.x - 2000) >= goalX) {
      const side = Math.sign(b.x - 2000)
      b.x = 2000 + side * goalX
      if (Math.abs(b.y - 2000) <= this.opening) {
        const id = side > 0 ? 0 : 1
        a.seats[id].wins++
        if (!id && a.seats[0].engaged) w.score.total += 1000
        a.winner = id
        w.events.emit('gate', b)
        w.events.emit('breach', b)
        w.events.emit('clear', w.wave)
        if (this.extra || a.seats[id].wins >= targetGoals) return this.finish(w, a)
        a.rest = 1.6
      } else b.vx *= -0.95
    }
    if (!this.time) {
      if (this.extra || a.seats[0].wins !== a.seats[1].wins) return this.finish(w, a)
      this.time = 25
      this.extra = true
      w.events.emit('special', b)
    }
    // A stationary puck in the corner drifts back into play.
    if (this.rallied > 4 && Math.hypot(b.vx, b.vy) < 66) {
      const heading = angle(b, { x: 2000, y: 2000 })
      b.vx = 155 * Math.cos(heading)
      b.vy = 155 * Math.sin(heading)
    }
  }
}
