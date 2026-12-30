import {
  BEAM_LENGTH,
  BEAM_WIDTH,
  CARGO_HP,
  ESCORT_TIME,
  FORTRESS_HP,
  GATE_RADIUS,
  chapters,
  type Region,
  type Upgrade,
} from '../data/operations'
import type { Mission } from '../data/flight'
import { enemy, type Enemy, type Jet, type Player } from './entities'
import { angle, distance, remember, wrap, type Point } from './physics'

const gates = [
  { x: 2000, y: 1610 },
  { x: 2940, y: 1060 },
  { x: 3030, y: 2550 },
]
export const beamDanger = (p: Jet, source: Point, heading: number) => {
  const dx = p.x - source.x,
    dy = p.y - source.y
  const along = dx * Math.cos(heading) + dy * Math.sin(heading)
  const side = dy * Math.cos(heading) - dx * Math.sin(heading)
  return along >= 0 && along <= BEAM_LENGTH && Math.abs(side) < BEAM_WIDTH / 2 + p.radius
}
export class Operation {
  scanned = 0
  cargo?: Jet
  boss?: Enemy
  refit = false
  readonly fitted: Upgrade[] = []
  private reinforcements = 0
  beam = { cooldown: 3.1, tracking: 0, flash: 0, heading: 0 }
  constructor(
    readonly mission: Mission,
    public region: Region,
  ) {}
  get active() {
    return this.mission === 'storm' || this.mission === 'siege'
  }
  get gate() {
    return this.mission === 'storm' ? gates[this.scanned] : undefined
  }
  deploy(stage: number, p: Player): Enemy[] {
    if (this.mission === 'storm') this.region = chapters[stage - 1].zone
    const start = this.mission === 'siege' ? 3 : stage
    if (start === 1) return [enemy(101, 'scout', 1590, 1430, 1.15), enemy(102, 'scout', 2610, 1180, 2.5)]
    if (start === 2) {
      Object.assign(p, { x: 1860, px: 1860, y: 3400, py: 3400 })
      this.cargo = {
        ...enemy(-10, 'heavy', 2000, 3275, -Math.PI / 2),
        hp: CARGO_HP,
        radius: 43,
        vy: -85,
      }
      return []
    }
    this.cargo = undefined
    Object.assign(p, { x: 2000, px: 2000, y: 2350, py: 2350 })
    this.boss = Object.assign(enemy(301, 'heavy', 2000, 2010, 0), {
      fortress: true,
      hp: FORTRESS_HP,
      radius: 86,
      gun: 1.85,
      rocket: 3.6,
      vx: 78,
      vy: 0,
    })
    return [this.boss, enemy(302, 'scout', 1380, 1710, 0.9), enemy(303, 'scout', 2590, 1710, 2.2)]
  }
  scan(p: Player, wing: Enemy[]) {
    if (!this.gate || distance(p, this.gate) > GATE_RADIUS) return false
    this.scanned++
    if (this.scanned === 2) wing.push(enemy(103, 'scout', 3470, 2000, -1.85))
    return true
  }
  escort(seconds: number, wing: Enemy[], dt: number) {
    const ship = this.cargo
    if (!ship) return
    remember(ship)
    ship.y -= 85 * dt
    ship.flash = Math.max(0, ship.flash - dt)
    if (this.reinforcements < 3 && seconds >= this.reinforcements * 9.4) {
      const i = this.reinforcements++
      for (const side of [-1, 1]) {
        const raider = enemy(
          210 + i * 2 + Number(side > 0),
          'scout',
          ship.x + side * (i === 0 ? 440 : 670),
          Math.max(340, ship.y - 590),
          1.57 + side * 0.65,
        )
        raider.gun = 2
        wing.push(raider)
      }
    }
  }
  complete(stage: number, seconds: number) {
    if (this.boss) return this.boss.hp <= 0
    return stage === 1 ? this.scanned === gates.length : seconds + 1e-8 >= ESCORT_TIME
  }
  // Track for one second, freeze the firing direction, then resolve one damaging pulse.
  flyBoss(e: Enemy, p: Player, dt: number) {
    remember(e)
    e.flash = Math.max(0, e.flash - dt)
    e.a = wrap(e.a + (78 / 530) * dt)
    e.vx = 78 * Math.cos(e.a)
    e.vy = 78 * Math.sin(e.a)
    e.x += e.vx * dt
    e.y += e.vy * dt
    const beam = this.beam
    beam.flash = Math.max(0, beam.flash - dt)
    if (e.disabled) {
      beam.tracking = 0
      beam.cooldown = 2.1
      return false
    }
    e.gun -= dt
    e.rocket -= dt
    if (beam.tracking > 0) {
      if (beam.tracking > 0.95) beam.heading = angle(e, p)
      beam.tracking = Math.max(0, beam.tracking - dt)
      if (beam.tracking === 0) {
        beam.flash = 0.32
        beam.cooldown = e.hp <= FORTRESS_HP / 2 ? 2.35 : 4.1
        return true
      }
    } else {
      beam.cooldown -= dt
      if (beam.cooldown <= 0) {
        beam.tracking = 1.95
        beam.heading = angle(e, p)
      }
    }
    return false
  }
}
