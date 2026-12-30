import { describe, it, expect } from 'vitest'
import { Clock, STEP } from '../../src/core/game-loop'
import { StateMachine } from '../../src/core/state-machine'
import { Pool } from '../../src/core/object-pool'
import { idle } from '../../src/config/controls'
import { player, enemy } from '../../src/simulation/entities'
import { authority, fly, lead, speed, steer, wrap } from '../../src/simulation/physics'
import { Quadtree, impact } from '../../src/simulation/collision'
import data from '../../src/data/balance.json'

describe('timing & lifecycle', () => {
  it.each([30, 60, 90, 120, 144])('advances 60 ticks at %i Hz', (hz) => {
    const clock = new Clock()
    let steps = 0
    for (let i = 0; i < hz; i++) clock.advance(1 / hz, () => steps++)
    expect(steps).toBe(60)
  })
  it('bounds catch-up', () => {
    let steps = 0
    new Clock().advance(30, () => steps++)
    expect(steps).toBe(6)
  })
  it('rejects play during boot and invalid transitions', () => {
    const f = new StateMachine(() => {})
    expect(f.go('playing')).toBe(false)
    for (const next of ['menu', 'playing', 'paused', 'playing', 'over', 'menu'] as const)
      expect(f.go(next)).toBe(true)
    expect(f.go('over')).toBe(false)
  })
  it('reuses released objects and bounds capacity', () => {
    const p = new Pool(2, () => ({}))
    const first = p.take(),
      second = p.take()
    expect(p.take()).toBeUndefined()
    p.release(0)
    expect(p.items[0]).toBe(second)
    expect(p.take()).toBe(first)
  })
})
describe('flight model', () => {
  it('peaks at corner speed and takes the short arc', () => {
    expect(authority(206)).toBeGreaterThan(authority(90))
    expect(authority(206)).toBeGreaterThan(authority(390))
    expect(wrap(steer(3.1, -3.1, 0.01) - 3.1)).toBeCloseTo(0.01)
  })
  it('turns while keeping inertia', () => {
    const j = player()
    for (let i = 0; i < 16; i++) fly(j, { ...idle, turn: 1 }, STEP)
    expect(j.vx).toBeGreaterThan(0)
    expect(j.vy).toBeLessThan(0)
    expect(Math.atan2(j.vy, j.vx)).toBeLessThan(j.a)
  })
  it('boost depletes and recharges', () => {
    const p = player()
    for (let i = 0; i < 120; i++) fly(p, { ...idle, boost: true }, STEP)
    expect(speed(p)).toBeGreaterThan(410)
    expect(p.fuel).toBeLessThan(0.5)
    for (let i = 0; i < 260; i++) fly(p, idle, STEP)
    expect(p.fuel).toBe(1)
  })
  it('guides an outbound jet home even at high speed', () => {
    const p = player()
    let min = Infinity
    for (let i = 0; i < 780; i++) {
      fly(p, { ...idle, boost: true, heading: -Math.PI / 2 }, STEP)
      min = Math.min(min, p.y)
    }
    expect(min).toBeGreaterThan(-150)
    expect(p.y).toBeGreaterThan(0)
  })
  it('compensates for inherited velocity', () => {
    const j = player(),
      t = enemy(1, 'ace', 2000, 1500, 0)
    const { speed: v, inherit: k } = data.cannon
    const aim = lead(j, t, v, k)
    const time = Math.hypot(aim.x - j.x, aim.y - j.y) / v
    expect(aim.x + k * j.vx * time).toBeCloseTo(t.x + t.vx * time)
    expect(aim.y + k * j.vy * time).toBeCloseTo(t.y + t.vy * time)
  })
})
describe('collision', () => {
  it('detects grazing, crossing, overlapping and stationary bodies', () => {
    const j = { ...player(), x: 50, y: 0, px: 50, py: 0, radius: 10 }
    const ray = { px: 0, py: 0, x: 100, y: 0 }
    expect(impact(ray, j, 0)).toBeCloseTo(0.4)
    expect(impact({ ...ray, y: 10, py: 10 }, j, 0)).toBeCloseTo(0.5)
    expect(impact({ ...ray, y: 11, py: 11 }, j, 0)).toBe(Infinity)
    expect(impact({ ...ray, x: 0 }, j)).toBe(Infinity)
    expect(impact({ ...ray, px: 50 }, j)).toBe(0)
    expect(impact(ray, { ...j, py: -50, y: 50 })).toBeLessThan(0.5)
  })
  it('keeps split-crossing jets and clears old branches', () => {
    const t = new Quadtree(0, 0, 1000, 3)
    const a = enemy(1, 'ace', 510, 300, 1),
      b = enemy(2, 'ace', 850, 850, 1)
    t.insert(a)
    t.insert(b)
    expect(t.query(390, 295, 490, 305, [])).toEqual([a])
    t.clear()
    expect(t.query(0, 0, 1000, 1000, [])).toEqual([])
  })
})
