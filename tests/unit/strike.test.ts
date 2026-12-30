import { it, expect } from 'vitest'
import { STEP } from '../../src/core/game-loop'
import { idle } from '../../src/config/controls'
import { frames } from '../../src/data/flight'
import { carrierHull, gunIds, guns } from '../../src/data/strike'
import { angle, distance, lead } from '../../src/simulation/physics'
import { World } from '../../src/simulation/world'
import { initial, decode } from '../../src/persistence/profile'
import { Recording } from '../../src/simulation/recorder'
it('preserves an old key assigned to C and installs focus on another free key', () => {
  const p = initial()
  const { focus, ...keys } = p.settings.keys
  keys.fire = focus
  const loaded = decode(JSON.stringify({ ...p, settings: { ...p.settings, keys } }))
  expect(loaded.settings.keys.fire).toBe('KeyC')
  expect(loaded.settings.keys.focus).not.toBe('KeyC')
  expect(decode(JSON.stringify({ ...p, gun: 'rail', mission: 'strike' }))).toMatchObject({
    gun: 'rail',
    mission: 'strike',
  })
})
it('blocks attacks on the protected carrier, allows overflight and drops the shield once', () => {
  const w = new World()
  w.reset('atlas', 'strike')
  const convoy = w.convoy!
  let count = 0
  w.events.on('breach', () => count++)
  const hit = (p: { x: number; y: number }) => {
    Object.assign(w.shots.take()!, { x: p.x, y: p.y, damage: 1800, life: 1, friendly: true })
    w.tick(STEP, idle)
  }
  w.p.x = convoy.carrier.x
  w.p.y = convoy.carrier.y
  hit(convoy.carrier)
  expect(w.p.shield).toBe(80)
  expect(convoy.carrier.hp).toBe(carrierHull)
  hit(convoy.escorts[0])
  hit(convoy.carrier)
  expect(convoy.carrier.hp).toBe(carrierHull)
  hit(convoy.escorts[1])
  expect(convoy.carrier.protected).toBe(false)
  hit(convoy.carrier)
  expect(count).toBe(1)
  expect(w.outcome).toBe('victory')
  expect(w.bonus).toBe(3000)
})
it('only damages a jet in the flak zone at detonation', () => {
  const w = new World()
  w.reset('atlas', 'strike')
  w.convoy!.flak.push({ x: w.p.x, y: w.p.y, ttl: 0.08 }, { x: 0, y: 0, ttl: 0.05 })
  w.tick(STEP, idle)
  expect(w.p.shield).toBe(80)
  for (let i = 0; i < 10; i++) w.tick(STEP, idle)
  expect(w.p.shield).toBe(59)
  expect(w.convoy!.flak).toHaveLength(0)
})
it('does not retrigger focus until released and recharged', () => {
  const f = new World().focus
  f.tick(STEP, true)
  expect(f.rate).toBeLessThan(0.5)
  for (let t = 0; t < 1200; t++) f.tick(STEP, true)
  expect(f.rate).toBe(1)
  expect(f.charge).toBe(1)
  f.tick(STEP, false)
  expect(f.tick(STEP, true)).toBe(true)
})
it('replays normalized commands and refits without using frame time', () => {
  const w = new World()
  const p = initial()
  const tape = new Recording({ ...p, mission: 'storm' })
  tape.rewind(w)
  for (let i = 0; i < 1050; i++) {
    if (w.op.refit) {
      tape.upgrade('seeker')
      w.refit('seeker')
    }
    const c = {
      ...idle,
      fire: i % 34 < 21,
      heading: angle(w.p, w.op.gate ?? w.op.cargo ?? w.p),
      special: i === 25,
      focus: i === 68,
    }
    tape.record(c)
    w.tick(STEP, c)
  }
  expect(w.wave).toBe(2)
  const state = () => JSON.stringify([w.time, w.op, w.p, w.score, w.enemies, w.shots.count, w.focus])
  const result = state()
  tape.rewind(w)
  while (tape.next(w)) {}
  expect(state()).toBe(result)
})
for (const gun of gunIds)
  it.each(frames)('can win Fleet Strike with ' + gun + ' in the %s', (frame) => {
    const w = new World()
    w.reset(frame, 'strike', 'lagoon', 'wing', gun)
    const v = w.convoy!
    for (let t = 0; t < 60 * 125 && !w.finished; t++) {
      const target =
        v.escorts.filter((j) => j.hp > 0).sort((a, b) => distance(a, w.p) - distance(b, w.p))[0] ??
        v.carrier
      const heading = angle(w.p, lead(w.p, target, guns[gun].speed, 0.36))
      w.tick(STEP, {
        ...idle,
        heading,
        fire: w.p.lock > 0 && distance(w.p, target) < guns[gun].life * guns[gun].speed,
        missile: true,
        special: w.support.cooldown === 0,
        flare: w.incoming,
      })
    }
    expect(
      w.outcome,
      JSON.stringify({
        gun,
        frame,
        time: w.time,
        hp: w.p.hp,
        sh: w.p.shield,
        carrier: v.carrier.hp,
        kills: w.score.kills,
      }),
    ).toBe('victory')
  })

it('rewards a breach just once and does not exceed the loadout cap', () => {
  const w = new World()
  w.reset('kestrel', 'strike')
  w.p.ammo = 0
  w.p.shield = 12
  for (const e of w.convoy!.escorts) {
    Object.assign(w.shots.take()!, { x: e.x, y: e.y, life: 1, damage: 500, friendly: true })
    w.tick(STEP, idle)
  }
  expect(w.p.shield).toBe(42)
  expect(w.p.ammo).toBe(2)
  expect(w.convoy!.updateShield()).toBe(false)
})
it('sends fighters from the carrier and limits simultaneous launches', () => {
  const w = new World()
  w.reset('specter', 'strike')
  const v = w.convoy!
  for (let t = 0; t < 60 * 60; t++) v.tick(STEP, w.p, w.enemies, () => {})
  expect(w.enemies.filter((e) => !e.ship)).toHaveLength(3)
})
