import { it, expect } from 'vitest'
import { World } from '../../src/simulation/world'
import { STEP } from '../../src/core/game-loop'
import { enemy } from '../../src/simulation/entities'
import { idle } from '../../src/config/controls'

it('advances 50 jets and at least 500 shots for 1200 ticks', () => {
  const w = new World()
  w.reset()
  w.enemies = Array.from({ length: 50 }, (_, i) =>
    enemy(100 + i, i % 3 ? 'scout' : 'heavy', 300 + 340 * (i % 10), 350 + 640 * Math.floor(i / 10), i),
  )
  const samples: number[] = []
  for (let i = 0; i < 1200; i++) {
    w.p.hp = 100
    w.p.shield = 60
    while (w.shots.count < 500) {
      const s = w.shots.take()!
      const k = w.shots.count
      Object.assign(s, {
        x: 500 + ((k * 251 + i * 5) % 3000),
        y: 500 + ((k * 191 + i * 7) % 3000),
        vx: 600 * Math.cos(k),
        vy: 600 * Math.sin(k),
        life: 1,
        damage: 0,
        friendly: true,
        homing: false,
        target: -1,
      })
    }
    const t = performance.now()
    w.tick(STEP, { ...idle, turn: 0.7 })
    if (i >= 120) samples.push(performance.now() - t)
  }
  samples.sort((a, b) => a - b)
  console.log('Simulation only, ms per tick', {
    median: samples[540],
    p95: samples[1026],
    p99: samples[1069],
  })
  expect(w.enemies.length).toBe(50)
  expect(w.shots.count).toBeLessThanOrEqual(768)
  expect(Number.isFinite(w.p.x)).toBe(true)
}, 30000)
