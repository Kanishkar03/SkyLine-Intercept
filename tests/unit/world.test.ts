import { it, expect } from 'vitest'
import { World } from '../../src/simulation/world'
import { Score } from '../../src/simulation/scoring'
import { squadron } from '../../src/simulation/waves'
import { STEP } from '../../src/core/game-loop'
import { idle } from '../../src/config/controls'
import { angle, distance, lead } from '../../src/simulation/physics'
import data from '../../src/data/balance.json'
import { readFileSync, readdirSync } from 'node:fs'

it('forbids presentation dependencies in simulation', () => {
  for (const file of readdirSync('src/simulation')) {
    const source = readFileSync('src/simulation/' + file, 'utf8')
    expect(source).not.toMatch(
      /(?:rendering|audio|ui|persistence)\/|\b(document|window|localStorage|requestAnimationFrame|HTMLCanvasElement)\b/,
    )
  }
})
it('limits combo growth and resets after 6 seconds', () => {
  const s = new Score()
  for (let i = 0; i < 10; i++) s.kill('scout')
  expect(s.combo).toBe(8)
  s.tick(6)
  expect(s.combo).toBe(0)
  expect(s.kill('ace')).toBe(750)
})
it('introduces heavies and periodic aces with bounded enemy counts', () => {
  expect(squadron(1)).toEqual(['scout', 'scout'])
  expect(squadron(2)).toContain('heavy')
  for (let i = 1; i <= 60; i++) expect(squadron(i).includes('ace')).toBe(i % 3 === 0)
  expect(squadron(999).length).toBeLessThanOrEqual(14)
})
it('restores shields, missiles and exactly four seconds of rest', () => {
  const w = new World()
  w.reset()
  w.p.shield = 5
  w.p.ammo = 0
  w.enemies = []
  w.tick(STEP, idle)
  expect(w.p.shield).toBe(35)
  expect(w.p.ammo).toBe(4)
  for (let i = 0; i < 239; i++) w.tick(STEP, idle)
  expect(w.wave).toBe(1)
  w.tick(STEP, idle)
  expect(w.wave).toBe(2)
})
it('overheats, locks out and allows a new burst', () => {
  const w = new World()
  w.reset()
  for (let i = 0; i < 105; i++) w.tick(STEP, { ...idle, fire: true })
  expect(w.p.jam).toBeGreaterThan(0)
  const shots = w.score.shots
  for (let i = 0; i < 40; i++) w.tick(STEP, { ...idle, fire: true })
  expect(w.score.shots).toBe(shots)
  for (let i = 0; i < 60; i++) w.tick(STEP, idle)
  expect(w.p.jam).toBe(0)
})
it('requires target acquisition before firing a homing missile', () => {
  const w = new World()
  w.reset()
  const c = { ...idle, missile: true }
  w.tick(STEP, c)
  expect(w.p.ammo).toBe(4)
  for (let i = 0; i < 25; i++) w.tick(STEP, c)
  expect(w.p.ammo).toBe(3)
  expect(w.shots.items[0].homing).toBe(true)
})
it('flares sever missile guidance and enforce cooldown', () => {
  const w = new World()
  w.reset()
  const s = w.shots.take()!
  Object.assign(s, { x: 2300, y: 2000, vx: -350, vy: 0, homing: true, target: 0, life: 3 })
  w.tick(STEP, idle)
  expect(w.incoming).toBe(true)
  w.tick(STEP, { ...idle, flare: true })
  expect(s.target).toBe(-1)
  w.tick(STEP, { ...idle, flare: true })
  expect(w.p.flare).toBeLessThan(data.flares.cooldown)
})
it('emits death once, resets score and drops old projectiles', () => {
  const w = new World()
  w.reset()
  let count = 0
  w.events.on('over', () => count++)
  const s = w.shots.take()!
  Object.assign(s, { x: w.p.x, y: w.p.y, damage: 999, life: 1 })
  w.tick(STEP, idle)
  w.tick(STEP, idle)
  expect(count).toBe(1)
  w.reset()
  expect(w.dead).toBe(false)
  expect(w.shots.count).toBe(0)
  expect(w.time).toBe(0)
})
it('replays a steering pilot deterministically through live combat', () => {
  function run() {
    const w = new World()
    w.reset()
    for (let i = 0; i < 3600 && !w.dead; i++) {
      const t = w.enemies.slice().sort((a, b) => distance(a, w.p) - distance(b, w.p))[0]
      const heading = t ? angle(w.p, lead(w.p, t, data.cannon.speed, data.cannon.inherit)) : null
      w.tick(STEP, { ...idle, heading, fire: !!t && w.p.lock > 0, missile: true, flare: w.incoming })
    }
    return [w.wave, w.score.kills, w.score.total, w.p.hp, w.time]
  }
  const a = run()
  expect(a).toEqual(run())
  expect(a[0]).toBeGreaterThan(1)
})
