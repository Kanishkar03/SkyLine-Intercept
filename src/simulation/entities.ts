import { fleet, type Airframe } from '../data/flight'
import data from '../data/balance.json'
import type { Point } from './physics'
export type Kind = keyof typeof data.enemies
export type Jet = Point & {
  id: number
  px: number
  py: number
  vx: number
  vy: number
  a: number
  pa: number
  bank: number
  hp: number
  radius: number
  flash: number
}
export type PilotState = 'patrol' | 'intercept' | 'attack' | 'break' | 'evade'
export type Enemy = Jet & {
  kind: Kind
  ship?: 'carrier' | 'escort'
  protected?: boolean
  reactor?: boolean
  fortress?: boolean
  disabled?: number
  state: PilotState
  timer: number
  gun: number
  rocket: number
  side: number
}
export type Player = Jet & {
  frame: Airframe
  overdrive: number
  throttle: number
  shield: number
  fuel: number
  boosting: boolean
  exhausted: boolean
  heat: number
  jam: number
  gun: number
  ammo: number
  capacity: number
  rocket: number
  flare: number
  lock: number
  target: number
  contact: number
}
export type Shot = Point & {
  vx: number
  vy: number
  px: number
  py: number
  life: number
  damage: number
  friendly: boolean
  homing: boolean
  target: number
}
export const emptyShot = (): Shot => ({
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  px: 0,
  py: 0,
  life: 0,
  damage: 0,
  friendly: false,
  homing: false,
  target: -1,
})
function jet(id: number, x: number, y: number, a: number, v: number, hp: number, radius: number): Jet {
  return {
    id,
    x,
    y,
    px: x,
    py: y,
    a,
    pa: a,
    vx: v * Math.cos(a),
    vy: v * Math.sin(a),
    bank: 0,
    hp,
    radius,
    flash: 0,
  }
}
export function player(frame: Airframe = 'specter'): Player {
  const spec = fleet[frame]
  const c = data.player,
    mid = data.world.size / 2
  return {
    ...jet(0, mid, mid, -Math.PI / 2, c.cruise, spec.hull, c.radius),
    frame,
    overdrive: 0,
    throttle: (c.cruise - 76) / (spec.top - 76),
    shield: spec.shield,
    fuel: 1,
    boosting: false,
    exhausted: false,
    heat: 0,
    jam: 0,
    gun: 0,
    ammo: spec.ammo,
    capacity: spec.ammo,
    rocket: 0,
    flare: 0,
    lock: 0,
    target: -1,
    contact: 0,
  }
}
export function enemy(id: number, kind: Kind, x: number, y: number, a: number): Enemy {
  const c = data.enemies[kind]
  return {
    ...jet(id, x, y, a, c.speed, c.hp, c.radius),
    kind,
    state: 'patrol',
    timer: 0.5 + (id % 4) * 0.15,
    gun: 1.1 + (id % 5) * 0.24,
    rocket: 2.4,
    side: id % 2 ? 1 : -1,
  }
}
export type Events = {
  roll: Point
  arc: Point
  flak: Point
  breach: Point
  focus: Point
  special: Point
  rail: Point
  gate: Point
  cannon: Point & { friendly: boolean }
  launch: Point & { friendly: boolean }
  supply: Point
  lock: Point
  flare: Point
  hit: Point & { friendly: boolean }
  down: Point & { kind: Kind | 'player'; gain: number; fortress?: boolean }
  wave: number
  clear: number
  over: number
}
