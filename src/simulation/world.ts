import {
  fleet,
  BLITZ_TIME,
  BLITZ_GOAL,
  ACE_HEALTH,
  shared,
  type Mission,
  type Crew,
  type Result,
  type Airframe,
} from '../data/flight'
import { type Region, type Upgrade, type System, FORTRESS_HP, fields } from '../data/operations'
import { beamDanger, Operation } from './operation'
import { Blackout, Roll } from './blackout'
import { Arena } from './arena'
import { Circuit, raceLimit } from './circuit'
import { Convoy } from './convoy'
import { Focus } from './focus'
import { guns, type Gun } from '../data/strike'
import { Support } from './support'
import { Supplies } from './supplies'
import data from '../data/balance.json'
import { Bus } from '../core/event-bus'
import { Pool } from '../core/object-pool'
import type { Commands } from '../config/controls'
import { player, emptyShot, type Events, type Enemy, type Jet, type Shot } from './entities'
import { angle, clamp, distance, fly, lead, mix, steer, wrap, type Point } from './physics'
import { pilot } from './ai'
import { Score } from './scoring'
import { spawn } from './waves'
import { Quadtree, impact } from './collision'

const { cannon, missile, hostileMissile, flares, waves } = data
export class World {
  arena?: Arena
  grid?: Blackout
  race?: Circuit
  roll = new Roll()
  convoy?: Convoy
  focus = new Focus()
  gun: Gun = 'auto'
  op = new Operation('patrol', 'lagoon')
  support = new Support('wing')
  readonly events = new Bus<Events>()
  readonly shots = new Pool(768, emptyShot)
  readonly tree = new Quadtree<Enemy>()
  private readonly candidates: Enemy[] = []
  p = player()
  score = new Score()
  enemies: Enemy[] = []
  time = 0
  bonus = 0
  wave = 0
  rest = 0
  waveTime = 0
  incoming = false
  aim: Point | null = null
  mission: Mission = 'patrol'
  outcome: Result = 'flying'
  supplies = new Supplies()
  get finished() {
    return this.outcome !== 'flying'
  }
  get countdown() {
    return Math.max(0, Math.round((BLITZ_TIME - this.time) * data.world.stepHz) / data.world.stepHz)
  }
  get dead() {
    return this.p.hp <= 0
  }
  reset(
    frame: Airframe = 'specter',
    mission: Mission = 'patrol',
    region: Region = 'lagoon',
    system: System = 'wing',
    gun: Gun = 'auto',
    crew: Crew = 'rookie',
    second: Airframe = 'kestrel',
  ) {
    this.arena = undefined
    if (shared(mission)) region = mission === 'ball' || mission === 'polar' ? 'polar' : 'caldera'
    this.grid = mission === 'blackout' ? new Blackout() : undefined
    this.race = mission === 'circuit' ? new Circuit() : undefined
    this.roll = new Roll()
    this.convoy = mission === 'strike' ? new Convoy() : undefined
    this.focus = new Focus()
    this.gun = gun
    this.op = new Operation(mission, this.grid || this.race ? 'city' : this.convoy ? 'rift' : region)
    this.support = new Support(system)
    this.mission = mission
    this.outcome = 'flying'
    this.supplies = new Supplies()
    this.p = player(frame)
    this.score = new Score()
    this.shots.reset()
    this.bonus = this.time = this.rest = this.wave = 0
    this.incoming = false
    this.aim = null
    if (shared(mission)) {
      this.enemies = []
      this.wave = 1
      this.waveTime = 0
      this.arena = new Arena(this, mission === 'stand' || mission === 'polar', crew, second)
      return
    }
    this.next()
  }
  private next() {
    this.wave++
    this.waveTime = 0
    this.enemies = this.race
      ? this.race.deploy(this.p)
      : this.grid
        ? this.grid.deploy(this.p)
        : this.convoy
          ? this.convoy.deploy(this.p)
          : this.op.active
            ? this.op.deploy(this.wave, this.p)
            : spawn(this.wave, this.p)
    if (this.mission === 'hunt' && this.wave === 3) {
      const ace = this.enemies.find((e) => e.kind === 'ace')
      if (ace) {
        ace.hp = ACE_HEALTH
        ace.rocket = 1.4
      }
    }
    this.events.emit('wave', this.wave)
  }
  refit(upgrade: Upgrade) {
    const op = this.op
    if (!op.refit || !fields.includes(upgrade) || op.fitted.includes(upgrade)) return false
    op.fitted.push(upgrade)
    op.refit = false
    const p = player(this.p.frame)
    p.hp = Math.min(p.hp, this.p.hp + 25)
    if (op.fitted.includes('seeker')) p.capacity += 2
    p.ammo = p.capacity
    this.p = p
    const system = new Support(this.support.id)
    system.uses = this.support.uses
    this.support = system
    this.supplies.active.length = 0
    this.supplies.bannerTime = 0
    this.score.combo = this.score.timer = 0
    this.rest = 0
    this.next()
    return true
  }
  private clearWave() {
    this.score.clear(this.wave)
    this.rest = this.mission === 'blitz' ? 0.65 : waves.breather
    this.p.shield = Math.min(fleet[this.p.frame].shield, this.p.shield + waves.shieldRepair)
    this.p.ammo = this.p.capacity
    this.p.lock = 0
    this.p.target = -1
    this.aim = null
    this.shots.reset()
    this.incoming = false
    this.events.emit('clear', this.wave)
  }
  private track(dt: number) {
    const p = this.p
    let best = Infinity,
      target: Enemy | undefined
    for (const j of this.enemies) {
      if (j.protected) continue
      const d = distance(p, j)
      const err = Math.abs(wrap(angle(p, j) - p.a))
      const weight = err + d / 2600 - (j.id === p.target ? 0.21 : 0)
      if (d <= missile.range && err < missile.cone && weight < best) {
        best = weight
        target = j
      }
    }
    if (p.target !== target?.id) p.lock = 0
    p.target = target?.id ?? -1
    this.aim = target ? lead(p, target, guns[this.gun].speed, cannon.inherit) : null
    if (!target) return
    const old = p.lock
    p.lock = clamp(p.lock + (dt * (this.op.fitted.includes('seeker') ? 2 : 1)) / fleet[p.frame].lock)
    if (old < 1 && p.lock === 1 && p.ammo) this.events.emit('lock', p)
  }
  /** Use the same pooled ballistic path for both factions. */
  private shoot(j: Jet, a: number, v: number, dmg: number, life: number, homing = false, target = -1) {
    const s = this.shots.take()
    if (!s) return
    const friendly = j.id === 0
    const cos = Math.cos(a),
      sin = Math.sin(a)
    const inherit = friendly && !homing ? cannon.inherit : 0
    s.x = s.px = j.x + cos * (j.radius + 5)
    s.y = s.py = j.y + sin * (j.radius + 5)
    s.vx = v * cos + inherit * j.vx
    s.vy = v * sin + inherit * j.vy
    s.friendly = friendly
    s.damage = dmg
    s.life = life
    s.homing = homing
    s.target = target
    if (friendly) this.score.shots++
    this.events.emit(homing ? 'launch' : 'cannon', { x: s.x, y: s.y, friendly })
  }
  private weapons(c: Commands, dt: number) {
    const p = this.p
    const spec = fleet[p.frame]
    const weapon = guns[this.gun]
    const damage = Math.round((spec.damage + (this.op.fitted.includes('cannon') ? 8 : 0)) * weapon.mult)
    p.gun = Math.max(0, p.gun - dt)
    p.jam = Math.max(0, p.jam - dt)
    p.rocket = Math.max(0, p.rocket - dt)
    p.flare = Math.max(0, p.flare - dt)
    if (c.flare && !p.flare) {
      p.flare = flares.cooldown
      this.events.emit('flare', p)
    }
    if (p.jam > 0) p.heat = p.jam / cannon.jam
    else if (!c.fire) p.heat = clamp(p.heat - dt * cannon.cooling * spec.cooldown)
    else if (!p.gun) {
      const delta = this.aim ? wrap(angle(p, this.aim) - p.a) : 0
      const a = p.a + (Math.abs(delta) <= cannon.assist ? delta : 0)
      for (let i = 0; i < weapon.count; i++) {
        const dir = a + (i - (weapon.count - 1) / 2) * 0.084
        if (p.overdrive > 0) {
          this.shoot(p, dir - 0.019, weapon.speed, damage, weapon.life)
          this.shoot(p, dir + 0.019, weapon.speed, damage, weapon.life)
        } else this.shoot(p, dir, weapon.speed, damage, weapon.life)
      }
      p.gun = weapon.interval
      p.heat = clamp(
        p.heat +
          weapon.heat * (this.op.fitted.includes('coolant') ? 0.6 : 1) * (p.overdrive > 0 ? 0.6 : 1),
      )
      if (p.heat >= 1) p.jam = cannon.jam
    }
    if (c.missile && p.lock >= 1 && p.ammo && !p.rocket) {
      this.shoot(p, p.a, missile.speed, missile.damage, missile.life, true, p.target)
      p.rocket = missile.interval
      p.ammo--
    }
  }
  private attack(e: Enemy, mark: Jet) {
    const cfg = data.enemies[e.kind]
    if (e.kind === 'ace' && e.rocket <= 0 && distance(this.p, e) > 235) {
      const rage = this.mission === 'hunt' && e.hp <= ACE_HEALTH / 2
      for (const offset of rage ? [-0.31, 0.31] : [0])
        this.shoot(
          e,
          e.a + offset,
          hostileMissile.speed,
          hostileMissile.damage,
          hostileMissile.life,
          true,
          0,
        )
      e.rocket = rage ? 4.2 : hostileMissile.interval
    } else if (e.gun <= 0) {
      const count = e.kind === 'heavy' ? 2 : 0
      const a = angle(e, lead(e, mark, cfg.shot))
      const inaccuracy = Math.sin(e.id + this.time * 2.1) * (this.wave === 1 ? 0.09 : 0.048)
      for (let i = -count; i <= count; i++)
        this.shoot(e, a + inaccuracy + i * 0.155, cfg.shot, cfg.damage, 2.25)
      e.gun = cfg.cooldown / Math.min(2.1, 1 + 0.045 * (this.wave - 1))
    }
  }
  private fortress(e: Enemy, dt: number) {
    if (this.op.flyBoss(e, this.p, dt)) {
      this.events.emit('rail', e)
      if (beamDanger(this.p, e, this.op.beam.heading)) this.damagePlayer(36)
    }
    if (e.disabled) return
    const second = e.hp <= FORTRESS_HP / 2
    const bearing = angle(e, this.p)
    if (e.gun <= 0) {
      const n = second ? 4 : 2
      for (let i = -n; i <= n; i++) this.shoot(e, bearing + i * 0.215, 335, 7, 2.8)
      e.gun = second ? 1.55 : 2.3
    }
    if (e.rocket <= 0) {
      for (const offset of second ? [-0.65, 0.65] : [0.3])
        this.shoot(e, bearing + offset, hostileMissile.speed, 24, hostileMissile.life, true, 0)
      e.rocket = second ? 5.2 : 7
    }
  }
  private guide(s: Shot, dt: number) {
    if (!s.friendly && this.p.flare > flares.cooldown - flares.duration) s.target = -1
    if (s.target < 0) return
    const j = s.friendly ? this.enemies.find((e) => e.id === s.target && e.hp > 0) : this.p
    if (!j) {
      s.target = -1
      return
    }
    if (!s.friendly) this.incoming = true
    const cfg = s.friendly ? missile : hostileMissile
    const a = steer(Math.atan2(s.vy, s.vx), angle(s, j), cfg.turn * dt)
    s.vx = cfg.speed * Math.cos(a)
    s.vy = cfg.speed * Math.sin(a)
  }
  private damagePlayer(amount: number) {
    if (this.roll.evade(this.p) || this.support.shield) return
    const p = this.p
    p.hp = Math.max(0, p.hp - Math.max(0, amount - p.shield))
    p.shield = Math.max(0, p.shield - amount)
    p.flash = 0.18
    this.events.emit('hit', { x: p.x, y: p.y, friendly: false })
  }
  private damageEnemy(j: Enemy, amount: number, shot = true) {
    j.hp -= amount
    j.flash = 0.105
    if (shot) this.score.hits++
    if (j.hp <= 0) {
      this.focus.reward()
      const extra = j.reactor ? 1600 : j.ship === 'carrier' ? 1800 : j.fortress ? 1250 : j.ship ? 200 : 0
      const gain = this.score.kill(j.kind) + extra
      this.score.total += extra
      if (this.convoy?.updateShield()) {
        this.p.shield = Math.min(fleet[this.p.frame].shield, this.p.shield + 30)
        this.p.ammo = Math.min(this.p.capacity, this.p.ammo + 2)
        this.convoy.breachTime = this.time
        this.events.emit('breach', this.convoy.carrier)
      }
      this.supplies.drop(j, this.score.kills)
      this.events.emit('down', {
        x: j.x,
        y: j.y,
        kind: j.kind,
        gain,
        fortress: j.reactor || j.fortress || j.ship === 'carrier',
      })
    }
  }
  private collide(s: Shot) {
    const r = s.homing ? 6 : 2
    let first = Infinity,
      victim: Enemy | undefined
    if (s.friendly) {
      this.candidates.length = 0
      this.tree.query(
        Math.min(s.x, s.px) - r,
        Math.min(s.y, s.py) - r,
        Math.max(s.x, s.px) + r,
        Math.max(s.y, s.py) + r,
        this.candidates,
      )
      for (const j of this.candidates) {
        if (j.hp <= 0 || j.protected) continue
        const t = impact(s, j, r)
        if (t < first) {
          first = t
          victim = j
        }
      }
    } else {
      first = impact(s, this.p, r)
      const ship = this.op.cargo
      if (ship) {
        const hit = impact(s, ship, r)
        if (hit < first) {
          ship.hp = Math.max(0, ship.hp - s.damage)
          ship.flash = 0.22
          this.events.emit('hit', { x: ship.x, y: ship.y, friendly: true })
          return true
        }
      }
    }
    if (first === Infinity) return false
    if (victim) {
      this.events.emit('hit', { x: mix(s.px, s.x, first), y: mix(s.py, s.y, first), friendly: true })
      this.damageEnemy(victim, s.damage)
    } else this.damagePlayer(s.damage)
    return true
  }
  private projectiles(dt: number) {
    this.incoming = false
    for (let i = this.shots.count - 1; i >= 0; i--) {
      const s = this.shots.items[i]
      s.px = s.x
      s.py = s.y
      if (s.homing) this.guide(s, dt)
      s.x += dt * s.vx
      s.y += dt * s.vy
      s.life -= dt
      if (this.collide(s) || s.life <= 0) this.shots.release(i)
      if (this.dead) break
    }
  }
  tick(dt: number, c: Commands) {
    if (this.finished || !this.wave || this.op.refit) return
    if (this.arena) {
      this.time += dt
      this.waveTime += dt
      this.arena.tick(dt, c, this)
      if (this.finished) this.events.emit('over', this.score.total)
      return
    }
    if (this.focus.tick(dt, !!c.focus)) this.events.emit('focus', this.p)
    this.time += dt
    this.waveTime += dt
    this.score.tick(dt)
    this.p.flash = Math.max(0, this.p.flash - dt)
    this.p.contact = Math.max(0, this.p.contact - dt)
    fly(this.p, c, dt)
    if (this.race) {
      const points = this.race.tick(dt, this.p, this.time)
      if (points) {
        this.score.total += points
        this.events.emit('gate', this.p)
        this.focus.reward()
      }
      if (this.race.complete || this.time >= raceLimit - 1e-8) {
        this.outcome = this.race.complete ? (this.race.place === 1 ? 'victory' : 'placed') : 'timeout'
        if (this.outcome === 'victory') {
          this.bonus = this.race.bonus
          this.score.total += this.bonus
        }
        this.events.emit('over', this.score.total)
      }
      return
    }
    if (this.roll.tick(dt, !!c.roll)) this.events.emit('roll', this.p)
    if (this.grid?.capture(this.p, this.time)) {
      this.score.total += 500
      this.events.emit('gate', this.p)
      this.roll.cooldown = 0
      if (!this.grid.core.protected) this.events.emit('breach', this.grid.core)
    }
    const pickups = this.supplies.collected
    this.supplies.tick(this.p, dt)
    if (this.supplies.collected > pickups) this.events.emit('supply', this.p)
    if (this.rest > 0) {
      this.rest = Math.max(0, this.rest - dt)
      if (this.rest < 1e-8) {
        this.rest = 0
        this.next()
      }
    }
    const op = this.op
    op.escort(this.waveTime, this.enemies, dt)
    if (op.scan(this.p, this.enemies)) {
      this.score.total += 400
      this.events.emit('gate', this.p)
    }
    if (
      this.support.tick(dt, !!c.special, this.p, this.enemies, this.shots, op.fitted.includes('reactor'))
    )
      this.events.emit('special', this.p)
    this.grid?.tick(
      dt,
      this.p,
      this.enemies,
      (a) => this.shoot(this.grid!.core, a, 305, 7, 3.6),
      (n) => this.damagePlayer(n),
      () => this.events.emit('rail', this.grid!.core),
    )
    this.convoy?.tick(dt, this.p, this.enemies, (f, hit) => {
      this.events.emit('flak', f)
      if (hit) this.damagePlayer(21)
    })
    this.tree.clear()
    for (const e of this.enemies) {
      const target = op.cargo && (e.id % 2 === 0 || distance(e, this.p) > 360) ? op.cargo : this.p
      if (e.reactor) {
        this.tree.insert(e)
        continue
      }
      if (e.ship)
        this.convoy!.advance(e, this.p, dt, (a, rocket) => {
          if (rocket) this.shoot(e, a, hostileMissile.speed, 23, hostileMissile.life, true, 0)
          else this.shoot(e, a, 390, 6, 2.55)
        })
      else if (e.fortress) this.fortress(e, dt)
      else if (pilot(e, target, this.enemies, dt, this.wave) && !e.disabled) this.attack(e, target)
      this.tree.insert(e)
      if (!e.ship && !this.p.contact && impact(this.p, e, this.p.radius * 0.65) < Infinity) {
        this.damagePlayer(9)
        this.p.contact = 1.3
        e.state = 'break'
        e.timer = 1.2
      }
    }
    this.track(dt)
    if (!this.dead) {
      this.support.formation(this.p, this.enemies, dt, (d, a) => this.shoot(d, a, 820, 9, 1.05))
      this.weapons(c, dt)
      this.projectiles(dt)
      if (
        !this.dead &&
        this.support.discharge(this.p, this.enemies, dt, (j) => this.damageEnemy(j, 48, false))
      )
        this.events.emit('arc', this.p)
    }
    for (let i = this.enemies.length - 1; i >= 0; i--)
      if (this.enemies[i].hp <= 0) this.enemies.splice(i, 1)
    if (this.dead) {
      this.events.emit('down', { x: this.p.x, y: this.p.y, kind: 'player', gain: 0 })
      this.outcome = 'destroyed'
    } else if (op.cargo && op.cargo.hp <= 0) {
      this.outcome = 'lost'
    } else if (this.grid) {
      if (this.grid.core.hp <= 0) {
        this.outcome = 'victory'
        this.shots.reset()
      }
    } else if (this.convoy) {
      if (this.convoy.carrier.hp <= 0) {
        this.outcome = 'victory'
        this.shots.reset()
      }
    } else if (op.active) {
      if (op.complete(this.wave, this.waveTime)) {
        this.clearWave()
        this.rest = 0
        if (op.boss) this.outcome = 'victory'
        else op.refit = true
      }
    } else {
      if (!this.enemies.length && !this.rest) {
        this.clearWave()
        if (this.mission === 'hunt' && this.wave === 3) this.outcome = 'victory'
      }
      if (this.mission === 'blitz') {
        if (this.score.kills >= BLITZ_GOAL) this.outcome = 'victory'
        else if (this.countdown <= 1e-8) this.outcome = 'timeout'
      }
    }
    if (this.finished) {
      if (this.outcome === 'victory') {
        this.bonus = this.grid
          ? 3500
          : this.mission === 'strike'
            ? 3000
            : this.mission === 'storm'
              ? 4000
              : this.mission === 'siege'
                ? 2000
                : this.mission === 'blitz'
                  ? Math.max(0, Math.ceil(this.countdown - 1e-8)) * 25
                  : 1500
        this.score.total += this.bonus
      }
      this.events.emit('over', this.score.total)
    }
  }
}
