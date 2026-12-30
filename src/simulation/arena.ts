import { Skyball } from './skyball'
import { PolarSiege } from './polar'
import { idle, type Commands } from '../config/controls'
import { fleet, type Crew, type Airframe } from '../data/flight'
import { Roll } from './blackout'
import { impact } from './collision'
import { enemy, player, type Jet, type Enemy, type Player } from './entities'
import { angle, clamp, distance, lead, mix, remember, TAU, wrap } from './physics'
import type { World } from './world'

export const center = { x: 2000, y: 2000 },
  halfX = 538,
  halfY = 254
export const coreHP = 320,
  wardenHP = 840
const muzzle = 810
const seat = (p: Player) => ({
  p,
  roll: new Roll(),
  engaged: false,
  wins: 0,
  hits: 0,
  shots: 0,
  kills: 0,
  damage: 0,
  revives: 0,
  respawn: 0,
  immune: 0,
  dodges: 0,
})
type Seat = ReturnType<typeof seat>

// A fixed, shared playfield keeps the same flight envelope on every display.
// Both players move before either gun aims. Resolve simultaneous hits as one tick.
export class Arena {
  readonly sport?: Skyball
  readonly siege?: PolarSiege
  private stage = 1
  readonly seats: [Seat, Seat]
  readonly core = { ...enemy(400, 'heavy', 2000, 2000, 0), hp: coreHP, radius: 42, vx: 0, vy: 0 }
  readonly drones: Enemy[] = []
  clock = 0
  ready = 2.2
  rest = 0
  winner = -1
  ring = Infinity
  crate?: { x: number; y: number; repair: boolean }
  private drop = 5
  private serial = 0
  private sudden = false
  constructor(
    w: World,
    readonly coop: boolean,
    readonly crew: Crew,
    second: Airframe,
  ) {
    if (w.mission === 'ball') this.sport = new Skyball()
    if (w.mission === 'polar') this.siege = new PolarSiege()
    this.seats = [seat(w.p), seat(player(second))]
    this.begin(w)
  }
  snapshot() {
    return {
      sport: this.sport && {
        time: this.sport.time,
        extra: this.sport.extra,
        stats: this.sport.stats.map((s) => ({ ...s })),
      },
      siege: this.siege?.snapshot(this, this.stage),
      tiebreak: this.tiebreak,
      engaged: this.seats.map((s) => s.engaged),
      coop: this.coop,
      crew: this.crew,
      core: this.core.hp,
      ring: this.ring,
      ready: this.ready,
      clock: this.clock,
      rest: this.rest,
      winner: this.winner,
      left: this.drones.length,
      pilots: this.seats.map(
        ({ p, roll, wins, hits, shots, kills, damage, revives, respawn, immune, dodges }) => ({
          frame: p.frame,
          hp: p.hp,
          fuel: p.fuel,
          boost: p.boosting,
          roll: roll.cooldown,
          twin: p.overdrive,
          wins,
          hits,
          shots,
          kills,
          damage,
          revives,
          respawn,
          immune,
          dodges: dodges + roll.count,
        }),
      ),
    }
  }
  private begin(w: World) {
    this.stage = w.wave
    this.sport?.kickoff(w.wave)
    this.clock = w.waveTime = this.rest = 0
    this.ready = w.wave === 1 ? 2.2 : 1.25
    this.winner = -1
    this.crate = undefined
    this.drop = 5
    this.ring = Infinity
    this.sudden = false
    this.serial = 0
    w.shots.reset()
    for (const [i, s] of this.seats.entries()) {
      const side = i ? 1 : -1,
        p = s.p
      const x = 2000 + side * (this.siege ? 411 : this.coop ? 148 : 396),
        y = 2000 + side * (this.sport ? 0 : this.coop ? 22 : [0, 85, -136, 174][w.wave])
      const a =
        this.sport || this.siege
          ? i
            ? Math.PI
            : 0
          : this.coop
            ? i
              ? 0
              : Math.PI
            : (i ? -Math.PI : 0.0) + [0, 0.08, -0.33, 0.55][w.wave]
      Object.assign(p, player(p.frame), {
        id: i,
        x,
        y,
        px: x,
        py: y,
        a,
        pa: a,
        vx: 0,
        vy: 0,
        radius: 26,
        shield: 0,
      })
      s.dodges += s.roll.count
      s.roll = new Roll()
      s.respawn = s.immune = 0
    }
    if (this.siege) this.siege.deploy(w, this)
    else if (this.coop) {
      const n = [0, 4, 6, 5][w.wave]
      for (let j = 0; j < n; j++) {
        const a = (j / n + 0.12 * w.wave) * TAU
        const boss = w.wave === 3 && j === 0
        const e = enemy(
          10 + j,
          boss ? 'ace' : w.wave === 2 && j % 3 === 0 ? 'heavy' : 'scout',
          2000 + 510 * Math.cos(a),
          2000 + 238 * Math.sin(a),
          a + Math.PI,
        )
        e.fortress = boss
        e.hp = boss ? wardenHP : e.kind === 'heavy' ? 115 : 56
        e.radius = boss ? 64 : e.kind === 'heavy' ? 34 : 26
        e.timer = a
        e.gun = 0.9 + j * 0.24
        this.drones.push(e)
      }
    }
    w.events.emit('wave', w.wave)
  }
  private target(i: number) {
    const p = this.seats[i].p
    if (!this.coop) return this.seats[1 - i].p
    let best = Infinity,
      goal: Jet = this.core
    for (const e of this.drones) {
      const d = distance(e, p) + Math.abs(wrap(angle(p, e) - p.a)) * 69
      if (d < best) {
        best = d
        goal = e
      }
    }
    return goal
  }
  pilot(i: number, w: World, skilled = this.crew === 'veteran') {
    if (this.sport) return this.sport.pilot(this, i, skilled)
    const { p, roll } = this.seats[i],
      other = this.seats[1 - i]
    const goal = this.target(i),
      d = distance(goal, p)
    let heading = angle(p, lead(p, goal, muzzle))
    const t = this.clock + i * 2.45
    if (!skilled) heading += (this.coop ? 0.4 : 0.67) * Math.sin(1.9 * t) + 0.22 * Math.cos(2.8 * t)
    else heading += 0.09 * Math.cos(2.6 * t)
    if (this.coop && other.respawn > 1.3 && distance(p, other.p) < 380) heading = angle(p, other.p)
    else if (this.crate && distance(p, this.crate) < 205 && d > 160) heading = angle(p, this.crate)
    else if (distance(p, center) > this.ring - 55) heading = angle(p, center)
    else if (d < 112 && Math.cos(t * 1.3) > 0.15) heading += Math.sign(Math.sin(t)) * 1.1
    if (this.siege?.locked && !this.siege.keys[i].taken) heading = angle(p, this.siege.keys[i])
    let danger = false
    if (!roll.cooldown && (skilled || Math.cos(t) > 0.45)) {
      for (let n = 0; n < w.shots.count; n++) {
        const s = w.shots.items[n]
        if (this.coop ? s.friendly : s.target === i) continue
        const x = p.x - s.x,
          y = p.y - s.y,
          vx = s.vx - p.vx,
          vy = s.vy - p.vy
        const when = clamp((x * vx + y * vy) / (vx * vx + vy * vy + 1), 0, 0.17)
        if (Math.hypot(x - when * vx, y - when * vy) < 32) {
          danger = true
          break
        }
      }
    }
    return {
      heading,
      roll: danger || !!(this.siege && this.siege.sweep > 1.36 && this.siege.danger(p)),
      boost: d > 480 && Math.abs(wrap(heading - p.a)) < 0.36 && p.fuel > 0.44,
    }
  }
  private move(s: Seat, c: Pick<Commands, 'turn' | 'heading' | 'roll' | 'boost'>, dt: number, w: World) {
    const p = s.p
    if (c.heading !== null || c.turn || c.boost || c.roll) s.engaged = true
    remember(p)
    p.flash = Math.max(0, p.flash - dt)
    if (s.respawn) {
      s.respawn = Math.max(0, s.respawn - dt)
      const ally = this.seats[1 - p.id]
      if (!s.respawn || (ally.p.hp > 0 && distance(ally.p, p) < 76)) {
        if (s.respawn) ally.revives++
        s.respawn = 0
        s.immune = 2
        p.hp = fleet[p.frame].hull
        p.fuel = 1
        w.events.emit('supply', p)
      }
      return
    }
    s.immune = Math.max(0, s.immune - dt)
    if (s.roll.tick(dt, !!c.roll)) w.events.emit('roll', p)
    p.overdrive = Math.max(0, p.overdrive - dt)
    p.gun = Math.max(0, p.gun - dt)
    if (!c.boost || p.fuel > 0.36) p.exhausted = false
    p.boosting = c.boost && p.fuel > 0 && !p.exhausted
    p.fuel = clamp(p.fuel + dt * (p.boosting ? -0.54 : 0.225))
    if (!p.fuel) p.exhausted = true
    const spec = fleet[p.frame]
    const turn = c.heading === null ? c.turn : clamp(wrap(c.heading - p.a) * 2.5, -1, 1)
    p.bank = mix(p.bank, turn, 1 - Math.exp(-dt * 14))
    p.a = wrap(p.a + p.bank * (p.boosting ? 2.6 : 3.88) * Math.sqrt(spec.turn) * dt)
    const v = (p.boosting ? 335 : 174) * Math.sqrt(spec.top / 326)
    p.vx = mix(p.vx, Math.cos(p.a) * v, 1 - Math.exp(-dt * 12))
    p.vy = mix(p.vy, Math.sin(p.a) * v, 1 - Math.exp(-dt * 12))
    p.x += p.vx * dt
    p.y += p.vy * dt
    // Bank inward at the perimeter. Reflect both velocity and nose.
    for (const axis of ['x', 'y'] as const) {
      const limit = axis === 'x' ? halfX : halfY
      if (Math.abs(p[axis] - 2000) > limit) {
        p[axis] = 2000 + Math.sign(p[axis] - 2000) * limit
        if (axis === 'x') {
          p.vx *= -1
          p.a = wrap(Math.PI - p.a)
        } else {
          p.vy *= -1
          p.a = -p.a
        }
        p.pa = p.a
      }
    }
  }
  private bullet(w: World, p: Jet, a: number, v: number, damage: number) {
    const s = w.shots.take()
    if (!s) return
    const x = Math.cos(a),
      y = Math.sin(a)
    s.x = s.px = p.x + x * 18
    s.y = s.py = p.y + y * 18
    s.vx = x * v
    s.vy = y * v
    s.damage = damage
    s.target = p.id
    s.friendly = p.id < 2
    s.homing = false
    s.life = s.friendly ? 0.95 : 2.35
    if (s.friendly) {
      this.seats[p.id].shots++
      if (p.id === 0 || this.coop) w.score.shots++
    }
  }
  private fireFromNode = this.bullet.bind(this)
  private fire(w: World, s: Seat) {
    const p = s.p
    if (this.siege?.locked || !s.engaged || !p.hp || p.gun > 0 || s.roll.active > 0.12) return
    let best = Infinity,
      dir = 0
    for (const goal of this.coop ? this.drones : [this.seats[1 - p.id].p]) {
      const d = distance(p, goal)
      if (d > 635 || !goal.hp) continue
      const a = angle(p, lead(p, goal, muzzle)),
        err = Math.abs(wrap(a - p.a))
      if (err > (p.id === 1 && this.crew !== 'local' ? 0.22 : 0.3) + Math.atan2(goal.radius, d)) continue
      const cost = err + d / 1250
      if (cost < best) {
        best = cost
        dir = a
      }
    }
    if (!Number.isFinite(best)) return
    const heavy = p.frame === 'atlas'
    p.gun = (heavy ? 0.235 : 0.168) * (p.id && this.crew === 'rookie' && !this.coop ? 1.48 : 1)
    const damage = this.coop ? (heavy ? 21 : 15) : heavy ? 11 : 8
    this.bullet(w, p, dir, muzzle, damage)
    if (p.overdrive) this.bullet(w, p, dir + 0.045, muzzle, damage)
    w.events.emit('cannon', { x: p.x, y: p.y, friendly: true })
  }
  private swarm(dt: number, w: World) {
    for (const e of this.drones) {
      remember(e)
      const boss = e.fortress,
        heavy = e.kind === 'heavy'
      e.flash = Math.max(0, e.flash - dt)
      e.timer += dt * (boss ? 0.38 : heavy ? 0.42 : 0.68) * e.side
      const t = e.timer
      const x = 2000 + Math.cos(t) * (boss ? 355 : heavy ? 275 : 365 + 58 * Math.cos(2 * t))
      const y = 2000 + Math.sin(t) * (boss ? 177 : heavy ? 145 : 205)
      e.vx = clamp((x - e.x) * 3, -210, 210)
      e.vy = clamp((y - e.y) * 3, -166, 166)
      e.x += e.vx * dt
      e.y += e.vy * dt
      e.a = angle(e, this.core)
      e.gun -= dt
      if (e.gun <= 0) {
        e.gun = boss ? 1.25 : heavy ? 1.8 : 2.4
        this.bullet(w, e, e.a, boss ? 290 : 235, boss ? 13 : heavy ? 8 : 5)
        if (boss) {
          for (let i = 0; i < 12; i++) this.bullet(w, e, this.clock * 0.61 + (i * TAU) / 12, 195, 7)
          w.events.emit('flak', e)
        } else if (heavy || w.wave > 1) {
          const p = this.seats[(e.id + Math.floor(this.clock)) % 2].p
          this.bullet(w, e, angle(e, lead(e, p, 345)), 345, 12)
        }
        w.events.emit('cannon', { x: e.x, y: e.y, friendly: false })
      }
    }
  }
  private resolve(dt: number, w: World) {
    const pool = w.shots
    this.core.flash = Math.max(0, this.core.flash - dt)
    for (let n = pool.count - 1; n >= 0; n--) {
      const s = pool.items[n]
      s.life -= dt
      s.px = s.x
      s.py = s.y
      s.x += dt * s.vx
      s.y += dt * s.vy
      let hit: Jet | undefined,
        first = Infinity
      const check = (j: Jet) => {
        if (!j.hp) return
        const f = impact(s, j, 3)
        if (f < first) {
          first = f
          hit = j
        }
      }
      if (!this.coop) check(this.seats[1 - s.target].p)
      else if (s.friendly) {
        for (const d of this.drones) check(d)
      } else {
        if (!this.siege) check(this.core)
        for (const seat of this.seats) check(seat.p)
      }
      if (hit) {
        const j: Jet = hit
        pool.release(n)
        const victim = this.seats[j.id]
        if (victim && (victim.immune || victim.roll.evade(victim.p))) continue
        const damage = Math.min(j.hp, s.damage)
        j.hp -= damage
        j.flash = 0.105
        const shooter = this.seats[s.target]
        if (shooter) {
          shooter.hits++
          shooter.damage += Math.round(damage)
          if (this.coop || s.target === 0) {
            w.score.hits++
            w.score.total += Math.round(damage * 2)
          }
        }
        w.events.emit('hit', { x: s.x, y: s.y, friendly: s.friendly })
        if (!j.hp) {
          if (victim || j === this.core) continue
          const drone = j as Enemy
          this.drones.splice(this.drones.indexOf(drone), 1)
          const gain = w.score.kill(drone.kind)
          shooter.kills++
          w.events.emit('down', { x: j.x, y: j.y, gain, kind: drone.kind, fortress: drone.fortress })
        }
      } else if (s.life <= 0 || Math.abs(s.x - 2000) > 700 || Math.abs(s.y - 2000) > 415) pool.release(n)
    }
  }
  private supplies(w: World, dt: number) {
    this.drop -= dt
    if (this.drop <= 0) {
      const k = this.serial++ + w.wave
      this.crate = {
        x: 2000 + Math.sin(k * 3.7) * 205,
        y: 2000 + Math.cos(k * 3.7) * 137,
        repair: k % 2 === 0,
      }
      this.drop = 8
    }
    if (!this.crate) return
    for (const { p } of this.seats) {
      if (!p.hp || distance(p, this.crate) > 65) continue
      if (this.crate.repair) {
        p.hp = Math.min(fleet[p.frame].hull, p.hp + 32)
        if (this.coop) this.core.hp = Math.min(coreHP, this.core.hp + 32)
      } else p.overdrive = 4.8
      w.events.emit('supply', p)
      if (!p.id || this.coop) w.supplies.collected++
      this.crate = undefined
      return
    }
  }
  tick(dt: number, c: Commands, w: World) {
    if (this.rest > 0) {
      this.rest = Math.max(0, this.rest - dt)
      if (!this.rest) {
        w.wave++
        this.begin(w)
      }
      return
    }
    if (this.ready > 0) {
      if (c.turn || c.heading !== null || c.boost || c.roll) this.seats[0].engaged = true
      if (c.second && (c.second.turn || c.second.heading != null || c.second.boost || c.second.roll))
        this.seats[1].engaged = true
      if (
        (this.crew !== 'local' && (!(this.sport || this.siege) || this.seats[0].engaged)) ||
        this.seats.every((seat) => seat.engaged)
      )
        this.ready = Math.max(0, this.ready - dt)
      return
    }
    this.clock += dt
    w.score.tick(dt)
    const [a, b] = this.seats
    const second = this.crew === 'local' ? { ...idle, ...c.second } : { ...idle, ...this.pilot(1, w) }
    this.move(a, c, dt, w)
    this.move(b, second, dt, w)
    if (this.sport) return this.sport.tick(w, this, dt)
    if (this.siege) this.siege.tick(w, this, dt, this.fireFromNode)
    else if (this.coop) this.swarm(dt, w)
    this.supplies(w, dt)
    this.fire(w, a)
    this.fire(w, b)
    this.resolve(dt, w)
    if (!this.coop && this.clock >= 22) {
      this.ring = Math.max(36, 612 - 33 * (this.clock - 22))
      for (const s of this.seats)
        if (distance(s.p, center) > this.ring || this.clock >= 42)
          s.p.hp = Math.max(0, s.p.hp - dt * 0.17 * fleet[s.p.frame].hull)
    }
    // A double knockout restores a single point and restarts at opposite ends.
    if (!this.coop && !a.p.hp && !b.p.hp) {
      if (this.sudden || (!a.engaged && !b.engaged)) {
        w.outcome = 'timeout'
        return
      }
      w.shots.reset()
      this.begin(w)
      for (const s of this.seats) s.p.hp = 1
      this.sudden = true
      return
    }
    for (const s of this.seats)
      if (!s.p.hp && !s.respawn) {
        s.p.boosting = false
        w.events.emit('down', { x: s.p.x, y: s.p.y, kind: 'player', gain: 0 })
        if (this.coop) s.respawn = 5
      }
    if (this.coop) {
      if (this.siege) {
        if (!this.drones.length) {
          w.shots.reset()
          w.score.clear(w.wave)
          w.events.emit('breach', center)
          if (w.wave === 3) {
            w.outcome = 'victory'
            w.bonus = Math.ceil(this.siege.time * 50)
            w.score.total += w.bonus
          } else this.rest = 1.8
        } else if (!this.siege.time) w.outcome = 'timeout'
      } else if (!this.core.hp) {
        w.events.emit('down', { x: 2000, y: 2000, kind: 'heavy', gain: 0, fortress: true })
        w.outcome = 'lost'
      } else if (!this.drones.length) {
        w.shots.reset()
        w.score.clear(w.wave)
        w.events.emit('clear', w.wave)
        if (w.wave === 3) {
          w.outcome = 'victory'
          w.bonus = this.core.hp * 5
          w.score.total += w.bonus
        } else {
          this.rest = 2
          this.core.hp = Math.min(coreHP, this.core.hp + 35)
        }
      }
    } else if (!a.p.hp || !b.p.hp) {
      this.winner = a.p.hp ? 0 : 1
      const win = this.seats[this.winner]
      win.wins++
      win.kills++
      if (this.winner === 0 && a.engaged) w.score.kill('ace')
      w.shots.reset()
      if (win.wins === 2) {
        w.outcome = this.winner === 0 ? 'victory' : 'lost'
        if (this.winner === 0 && a.engaged) {
          w.bonus = 1000
          w.score.total += w.bonus
        }
      } else this.rest = 2
    }
  }
  get tiebreak() {
    return this.sudden
  }
}
