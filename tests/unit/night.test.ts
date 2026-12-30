import { it, expect } from 'vitest'
import { World } from '../../src/simulation/world'
import { frames } from '../../src/data/flight'
import { gunIds } from '../../src/data/strike'
import { STEP } from '../../src/core/game-loop'
import { navigate } from '../../src/simulation/demo'
import { finish } from '../../src/simulation/circuit'
import { decodeGhost } from '../../src/persistence/ghost'
for (const gun of gunIds)
  it.each(frames)('wins Blackout with ' + gun + ' on %s', (frame) => {
    const w = new World()
    w.reset(frame, 'blackout', 'rift', 'arc', gun)
    for (let i = 0; i < 60 * 100 && !w.finished; i++) w.tick(STEP, navigate(w))
    expect(w.outcome, JSON.stringify([w.time, w.grid?.live, w.grid?.core.hp, w.p.hp])).toBe('victory')
  })
it.each(frames)('finishes both laps ahead of the AI on %s', (frame) => {
  const w = new World()
  w.reset(frame, 'circuit')
  for (let i = 0; i < 60 * 151 && !w.finished; i++) w.tick(STEP, navigate(w))
  const { rivals, trace, splits, place } = w.race!
  expect(w.outcome, JSON.stringify([w.time, splits, place, rivals.map((r) => r.cleared)])).toBe(
    'victory',
  )
  expect(splits.length).toBe(finish)
  expect(decodeGhost(JSON.stringify({ frame, trace, splits }))).toBeDefined()
})

import { decode, initial } from '../../src/persistence/profile'
import { idle } from '../../src/config/controls'
import { enemy } from '../../src/simulation/entities'
import { atTime, course } from '../../src/simulation/circuit'
import { integrity } from '../../src/simulation/blackout'
import { Recording } from '../../src/simulation/recorder'
it('saves the new gear and preserves an older missile binding on R', () => {
  const p = initial()
  const { roll, ...keys } = p.settings.keys
  keys.missile = roll
  const q = decode(
    JSON.stringify({
      ...p,
      system: 'arc',
      mission: 'blackout',
      region: 'city',
      settings: { ...p.settings, keys, ghost: false },
    }),
  )
  expect(q).toMatchObject({
    system: 'arc',
    mission: 'blackout',
    region: 'city',
    settings: { keys: { missile: 'KeyR' }, ghost: false },
  })
  expect(q.settings.keys.roll).not.toBe('KeyR')
  expect(new Set(Object.values(q.settings.keys)).size).toBe(11)
})
it('absorbs impacts on a roll but only refunds fuel once per roll', () => {
  const w = new World()
  w.reset()
  w.p.heat = 0.66
  w.p.fuel = 0.1
  const hit = () => Object.assign(w.shots.take()!, { life: 1, x: w.p.x, y: w.p.y, damage: 22 })
  hit()
  hit()
  w.tick(STEP, { ...idle, roll: true })
  expect(w.p.shield).toBe(60)
  expect(w.roll.count).toBe(1)
  expect(w.p.fuel).toBeCloseTo(0.45, 2)
  expect(w.p.heat).toBe(0)
  for (let i = 0; i < 45; i++) w.tick(STEP, { ...idle, roll: true })
  hit()
  w.tick(STEP, { ...idle, roll: true })
  expect(w.p.shield).toBe(38)
  expect(w.roll.active).toBe(0)
})
it('sends three timed chains, ignores shields and excludes support hits from accuracy', () => {
  const w = new World()
  w.reset('specter', 'blackout', 'city', 'arc')
  const c = w.grid!.core
  const group = [1, 2, 3, 4, 5].map((v) => enemy(v, 'heavy', 1990 + v * 126, 2420, 0))
  group.forEach((e) => (e.disabled = 4))
  w.enemies = [c, ...group]
  let fire = 0
  w.events.on('arc', () => fire++)
  w.tick(STEP, { ...idle, special: true })
  expect(w.support.bolts.length).toBe(5)
  expect(new Set(w.support.bolts).size).toBe(5)
  for (let i = 0; i < 136; i++) w.tick(STEP, idle)
  expect(fire).toBe(3)
  expect(c.hp).toBe(integrity)
  expect(w.score.hits).toBe(0)
})
it('accepts relay crossings in any order and a shockwave only hits once', () => {
  const w = new World()
  w.reset('specter', 'blackout')
  const b = w.grid!
  for (const n of [2, 2, 0, 1]) {
    w.p.x = b.relays[n].x
    w.p.y = b.relays[n].y
    w.tick(STEP, idle)
    expect(b.core.protected).toBe(n !== 1)
  }
  expect(w.score.total).toBe(1500)
  expect(b.live).toHaveLength(0)
  w.p.x = b.core.x
  w.p.y = b.core.y - 140
  b.rings.push({ r: 139, spent: false })
  for (let i = 0; i < 11; i++) w.tick(STEP, idle)
  expect(w.p.shield).toBe(44)
})
it('shuts out out-of-order gates and all combat commands in an air race', () => {
  const w = new World()
  w.reset('kestrel', 'circuit')
  Object.assign(w.p, course[2])
  w.tick(STEP, { ...idle, roll: true, special: true, fire: true, missile: true })
  expect(w.race?.cleared).toBe(0)
  expect(w.shots.count + w.support.uses + w.roll.active).toBe(0)
})
it('rivals fly both laps without waiting for the player and the race times out', () => {
  const w = new World()
  w.reset('atlas', 'circuit')
  for (let i = 0; i < 60 * 150; i++) w.tick(STEP, { ...idle, turn: 1, throttle: -1 })
  expect(w.outcome).toBe('timeout')
  expect(w.race?.rivals.map((j) => j.cleared)).toEqual([18, 18])
  expect(w.race?.place).toBe(3)
})
it('rejects invalid ghost data and interpolates angles across the seam', () => {
  expect(decodeGhost('not a save')).toBeUndefined()
  expect(
    decodeGhost(JSON.stringify({ frame: 'specter', splits: [30], trace: [0, 0, null] })),
  ).toBeUndefined()
  const g = {
    frame: 'atlas' as const,
    splits: Array.from({ length: 18 }, (_, i) => i + 0.1),
    trace: [100, 60, 3100, 200, 110, -3100],
  }
  expect(atTime(g, 0.05)?.x).toBe(150)
  expect(atTime(g, 0.05)?.a).toBeCloseTo(Math.PI, 3)
  expect(atTime(g, 50)).toBeUndefined()
})
it.each(['blackout', 'circuit'] as const)(
  'reconstructs the %s demo at fixed steps without changing the original flight',
  (mission) => {
    const other = new World()
    other.reset()
    other.tick(STEP, idle)
    const saved = JSON.stringify([other.p, other.enemies, other.score])
    const w = new World()
    const r = new Recording({ ...initial(), mission, system: 'arc', gun: 'rail' })
    r.rewind(w)
    while (!w.finished && w.time < 99) {
      const c = navigate(w)
      r.record(c)
      w.tick(STEP, c)
    }
    const state = () => JSON.stringify([w.p, w.score, w.race, w.grid, w.roll, w.outcome])
    const before = state()
    r.rewind(w)
    while (r.next(w)) {}
    expect(state()).toBe(before)
    expect(w.outcome).toBe('victory')
    expect(JSON.stringify([other.p, other.enemies, other.score])).toBe(saved)
  },
)
