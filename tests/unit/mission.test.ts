import { expect, it } from 'vitest'
import { World } from '../../src/simulation/world'
import { fleet, frames, ACE_HEALTH, BLITZ_GOAL, BLITZ_TIME } from '../../src/data/flight'
import { decode, initial, bestFor } from '../../src/persistence/profile'
import { idle } from '../../src/config/controls'
import { STEP } from '../../src/core/game-loop'
import { angle, distance, lead } from '../../src/simulation/physics'
import data from '../../src/data/balance.json'

it('keeps original records, settings and custom bindings on upgrade', () => {
  const old = { best: 2150, wave: 3, settings: initial().settings }
  old.settings.keys.fire = 'KeyJ'
  const p = decode(JSON.stringify(old))
  expect(p).toMatchObject({ ...old, frame: 'specter', mission: 'patrol' })
  expect(bestFor(p)).toBe(2150)
  p.mission = 'hunt'
  p.frame = 'atlas'
  p.hunt = 7700
  p.victories.hunt = 2
  expect(bestFor(p)).toBe(7700)
  expect(bestFor({ ...p, mission: 'blitz' })).toBe(0)
  expect(decode(JSON.stringify(p))).toEqual(p)
})

it.each(frames)('equips and replenishes the %s loadout', (id) => {
  const w = new World()
  const spec = fleet[id]
  w.reset(id)
  expect(w.p).toMatchObject({ hp: spec.hull, shield: spec.shield, ammo: spec.ammo })
  w.tick(STEP, { ...idle, fire: true })
  expect(w.shots.items[0].damage).toBe(spec.damage)
  w.p.ammo = 0
  w.p.shield -= 5
  w.enemies = []
  w.tick(STEP, idle)
  expect(w.p.ammo).toEqual(spec.ammo)
  expect(w.p.shield).toEqual(spec.shield)
})

it('cycles supply drops, clears heat and fires paired shots for ten seconds', () => {
  const w = new World()
  w.reset('kestrel')
  w.supplies.drop(w.p, 1)
  expect(w.supplies.active).toHaveLength(0)
  w.p.jam = 1
  w.p.heat = 1
  w.supplies.drop(w.p, 2)
  w.tick(STEP, { ...idle, fire: true })
  expect(w.score.shots).toBe(2)
  expect(w.p.jam).toBe(0)
  expect(w.p.overdrive).toBe(10)
  for (let i = 0; i <= 600; i++) w.supplies.tick(w.p, STEP)
  expect(w.p.overdrive).toBe(0)
  w.p.hp = 42
  w.p.shield = 30
  w.supplies.drop(w.p, 4)
  w.supplies.tick(w.p, STEP)
  expect(w.p.hp).toBe(67)
  expect(w.p.shield).toBe(fleet.kestrel.shield)
  w.p.ammo = 0
  w.p.fuel = 0
  w.p.flare = 3
  w.supplies.drop(w.p, 6)
  w.supplies.tick(w.p, STEP)
  expect(w.p).toMatchObject({ ammo: 3, fuel: 1, flare: 0 })
  expect(w.supplies.collected).toBe(3)
  w.supplies.drop({ x: 10, y: 10 }, 8)
  for (let i = 0; i <= 840; i++) w.supplies.tick(w.p, STEP)
  expect(w.supplies.active).toHaveLength(0)
  expect(w.supplies.collected).toBe(3)
})

it('ends a timed attempt once and resets for patrol', () => {
  const w = new World()
  w.reset('atlas', 'blitz')
  let count = 0
  w.events.on('over', () => count++)
  w.time = BLITZ_TIME - STEP
  for (let i = 0; i < 10; i++) w.tick(STEP, idle)
  expect(w.outcome).toBe('timeout')
  expect(count).toBe(1)
  expect(w.time).toBeCloseTo(90)
  w.reset()
  expect(w.finished).toBe(false)
  expect(w.mission).toBe('patrol')
  expect(w.time).toBe(0)
})

it('requires both the strengthened Ace and its escorts to be down', () => {
  const w = new World()
  w.reset('specter', 'hunt')
  for (let wave = 1; wave <= 2; wave++) {
    w.enemies = []
    for (let tick = 0; tick <= 240; tick++) w.tick(STEP, idle)
    expect(w.wave).toBe(wave + 1)
  }
  expect(w.enemies.find((e) => e.kind === 'ace')?.hp).toBe(ACE_HEALTH)
  w.enemies = w.enemies.filter((e) => e.kind !== 'ace')
  w.tick(STEP, idle)
  expect(w.finished).toBe(false)
  const before = w.score.total
  w.enemies = []
  w.tick(STEP, idle)
  expect(w.outcome).toBe('victory')
  expect(w.score.total).toBe(before + 3 * data.waves.bonus + 1500)
})

for (const mission of ['blitz', 'hunt'] as const) {
  it.each(frames)('can win ' + mission + ' in the %s using ordinary flight commands', (id) => {
    const w = new World()
    w.reset(id, mission)
    for (let i = 0; i < 60 * 240 && !w.finished; i++) {
      const target = w.enemies.slice().sort((a, b) => distance(a, w.p) - distance(b, w.p))[0]
      const heading = target
        ? angle(w.p, lead(w.p, target, data.cannon.speed, data.cannon.inherit))
        : null
      w.tick(STEP, {
        ...idle,
        heading,
        fire: !!target && w.p.lock > 0,
        missile: true,
        flare: w.incoming,
      })
    }
    expect(
      w.outcome,
      JSON.stringify({ mission, id, time: w.time, kills: w.score.kills, wave: w.wave }),
    ).toBe('victory')
    if (mission === 'blitz') {
      expect(w.time).toBeLessThanOrEqual(BLITZ_TIME)
      expect(w.score.kills).toBeGreaterThanOrEqual(BLITZ_GOAL)
    } else expect(w.wave).toBe(3)
  })
}

it('changes from a single missile to a two-missile salvo at half Ace health', () => {
  for (const hp of [ACE_HEALTH, ACE_HEALTH / 2]) {
    const w = new World()
    w.reset('specter', 'hunt')
    for (let wave = 1; wave <= 2; wave++) {
      w.enemies = []
      for (let i = 0; i <= 240; i++) w.tick(STEP, idle)
    }
    const ace = w.enemies.find((e) => e.kind === 'ace')!
    w.enemies = [ace]
    Object.assign(w.p, { x: 2000, y: 2000, vx: 0, vy: -215, a: -Math.PI / 2 })
    Object.assign(ace, {
      x: 2000,
      y: 1600,
      vx: 0,
      vy: 200,
      a: Math.PI / 2,
      state: 'attack',
      timer: 1,
      hp,
      rocket: 0,
    })
    w.tick(STEP, idle)
    const count = hp === ACE_HEALTH ? 1 : 2
    expect(w.shots.count).toBe(count)
    expect(w.incoming).toBe(true)
    w.tick(STEP, { ...idle, flare: true })
    for (let i = 0; i < count; i++) expect(w.shots.items[i].target).toBe(-1)
  }
})

it('awards the displayed Blitz bonus once and removes it on restart', () => {
  const w = new World()
  w.reset('kestrel', 'blitz')
  w.time = BLITZ_TIME - 12 - STEP
  w.score.kills = BLITZ_GOAL
  w.tick(STEP, idle)
  expect(w.bonus).toBe(300)
  expect(w.score.total).toBe(w.bonus)
  w.tick(STEP, idle)
  expect(w.score.total).toBe(300)
  w.reset('specter', 'patrol')
  expect(w.bonus).toBe(0)
})
