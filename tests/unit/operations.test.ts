import { it, expect } from 'vitest'
import { frames, fleet } from '../../src/data/flight'
import { fields, options, CARGO_HP, ESCORT_TIME, FORTRESS_HP } from '../../src/data/operations'
import { idle } from '../../src/config/controls'
import { STEP } from '../../src/core/game-loop'
import { World } from '../../src/simulation/world'
import { angle, distance, lead } from '../../src/simulation/physics'
import { beamDanger } from '../../src/simulation/operation'
import { newLog, logFlight, rankFor, awards } from '../../src/persistence/career'
import { initial, decode } from '../../src/persistence/profile'
import { player } from '../../src/simulation/entities'

function scan(w: World) {
  for (let i = 0; i < 3; i++) {
    Object.assign(w.p, w.op.gate)
    w.tick(STEP, idle)
  }
}
it('freezes the route during refit and validates upgrade picks', () => {
  const w = new World()
  w.reset('kestrel', 'storm', 'harbor')
  expect(w.op.region).toBe('lagoon')
  expect(w.refit('cannon')).toBe(false)
  scan(w)
  const before = w.time
  for (let i = 0; i < 240; i++) w.tick(STEP, { ...idle, fire: true })
  expect(w.time).toBe(before)
  expect(w.op.refit).toBe(true)
  expect(w.refit('seeker')).toBe(true)
  expect(w.p.ammo).toBe(fleet.kestrel.ammo + 2)
  w.p.ammo = 0
  w.supplies.drop(w.p, 6)
  w.tick(STEP, idle)
  expect(w.p.ammo).toBe(fleet.kestrel.ammo + 2)
  expect(w.op.region).toBe('fjord')
  expect(w.op.cargo?.hp).toBe(CARGO_HP)
  w.waveTime = ESCORT_TIME - STEP
  w.tick(STEP, idle)
  expect(w.op.refit).toBe(true)
  expect(w.refit('seeker')).toBe(false)
  expect(w.refit('cannon')).toBe(true)
  w.tick(STEP, { ...idle, fire: true })
  expect(w.op.boss?.hp).toBe(FORTRESS_HP)
  expect(w.shots.items[0].damage).toBe(fleet.kestrel.damage + 8)
  expect(w.op.region).toBe('harbor')
  w.reset()
  expect(w.op.fitted).toEqual([])
  expect(w.op.boss).toBeUndefined()
})
it('fails escort when the transport is lost on the last tick', () => {
  const w = new World()
  w.reset('atlas', 'storm')
  scan(w)
  w.refit('coolant')
  w.waveTime = ESCORT_TIME - STEP
  const ship = w.op.cargo!
  Object.assign(w.shots.take()!, { x: ship.x, y: ship.y, friendly: false, damage: CARGO_HP, life: 1 })
  w.tick(STEP, idle)
  expect(w.p.hp).toBe(fleet.atlas.hull)
  expect(w.outcome).toBe('lost')
  expect(w.op.refit).toBe(false)
})
it('hits only the forward firing lane and freezes its last 0.95 seconds', () => {
  const p = player()
  expect(beamDanger(p, { x: p.x + 100, y: p.y }, 0)).toBe(false)
  expect(beamDanger(p, { x: p.x - 100, y: p.y }, 0)).toBe(true)
  expect(beamDanger(p, { x: p.x - 100, y: p.y - 100 }, 0)).toBe(false)
  const w = new World()
  w.reset('specter', 'siege')
  const boss = w.op.boss!
  const beam = w.op.beam
  beam.tracking = 0.8
  beam.heading = 1.5
  w.op.flyBoss(boss, p, STEP)
  expect(beam.heading).toBe(1.5)
  beam.tracking = 0.01
  expect(w.op.flyBoss(boss, p, STEP)).toBe(true)
  expect(w.op.flyBoss(boss, p, STEP)).toBe(false)
})
it.each(options)('uses %s once per key press, then cools down', (system) => {
  const w = new World()
  w.reset('atlas', 'siege', 'harbor', system)
  w.op.beam.tracking = 0.6
  Object.assign(w.shots.take()!, { x: w.p.x, y: w.p.y, life: 1, damage: 80 })
  w.tick(STEP, { ...idle, special: true })
  if (system === 'pulse') {
    expect(w.op.boss!.disabled).toBeGreaterThan(4)
    expect(w.op.beam.tracking).toBe(0)
  }
  if (system === 'wing') expect(w.support.drones).toHaveLength(2)
  else if (system === 'arc') expect(w.p.shield).toBe(0)
  else expect(w.p.shield).toBe(fleet.atlas.shield)
  w.support.cooldown = 0
  w.tick(STEP, { ...idle, special: true })
  expect(w.support.uses).toBe(1)
  w.tick(STEP, idle)
  w.tick(STEP, { ...idle, special: true })
  expect(w.support.uses).toBe(2)
})
it('migrates custom Q bindings and saves career rewards with the selected kit', () => {
  const p = initial()
  const { special, ...keys } = p.settings.keys
  keys.flare = special
  const q = decode(JSON.stringify({ best: 2150, settings: { ...p.settings, keys } }))
  expect(q.best).toBe(2150)
  expect(q.settings.keys.special).not.toBe(special)
  expect(q.settings.keys.flare).toBe(special)
  expect(q.career).toEqual(newLog())
  q.system = 'pulse'
  const next = logFlight(q, {
    total: 5000,
    kills: 6,
    bestCombo: 4,
    systems: 3,
    pickups: 1,
    seconds: 52.6,
    outcome: 'victory',
    mode: 'storm',
    wave: 3,
    pristine: true,
  })
  expect(next.victories.storm).toBe(1)
  expect(next.career.xp).toBe(750)
  expect(rankFor(next.career.xp)).toBe(1)
  expect(awards(next.career, next.victories).filter((m) => m[2])).toHaveLength(4)
  expect(decode(JSON.stringify(next))).toEqual(next)
})
for (const mode of ['storm', 'siege'] as const) {
  it.each(frames)('can finish ' + mode + ' using the %s and ordinary controls', (frame) => {
    const w = new World()
    w.reset(frame, mode)
    for (let i = 0; i < 60 * 170 && !w.finished; i++) {
      if (w.op.refit) {
        w.refit(fields[w.wave - 1])
        continue
      }
      const anchor = w.op.cargo ?? w.p
      const target =
        w.op.boss ?? w.enemies.slice().sort((a, b) => distance(a, anchor) - distance(b, anchor))[0]
      const dest = w.op.gate ?? (target ? lead(w.p, target, 870, 0.36) : anchor)
      const heading = angle(w.p, dest)
      w.tick(STEP, {
        ...idle,
        heading,
        fire: w.p.lock > 0,
        missile: true,
        special: w.support.cooldown === 0,
        flare: w.incoming,
      })
    }
    expect(
      w.outcome,
      JSON.stringify({
        frame,
        leg: w.wave,
        scanned: w.op.scanned,
        cargo: w.op.cargo?.hp,
        hull: w.p.hp,
        kills: w.score.kills,
        boss: w.op.boss?.hp,
        time: w.time,
      }),
    ).toBe('victory')
  })
}

it('loses an undefended transport to incoming raiders before arrival', () => {
  const w = new World()
  w.reset('specter', 'storm')
  scan(w)
  w.refit('coolant')
  for (let i = 0; i < 60 * ESCORT_TIME && !w.finished; i++) w.tick(STEP, idle)
  expect(w.outcome, 'Transport remaining hull ' + w.op.cargo?.hp + ' / ' + CARGO_HP).toBe('lost')
  expect(w.waveTime).toBeGreaterThan(8)
})
