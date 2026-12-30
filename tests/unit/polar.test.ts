import { expect, it } from 'vitest'
import { World } from '../../src/simulation/world'
import { STEP } from '../../src/core/game-loop'
import { idle } from '../../src/config/controls'
import { Recording } from '../../src/simulation/recorder'
import { initial, decode } from '../../src/persistence/profile'
import { navigate } from '../../src/simulation/demo'
import { frames } from '../../src/data/flight'
import { goalX } from '../../src/simulation/skyball'

function match(mode: 'ball' | 'polar') {
  const w = new World()
  w.reset('specter', mode, 'caldera', 'wing', 'auto', 'local')
  const a = w.arena!
  a.ready = 0
  a.seats.forEach((s) => (s.engaged = true))
  return { w, a }
}
for (const mission of ['polar', 'ball'] as const) {
  for (const frame of frames) {
    it(mission + ' completes and replays precisely in ' + frame, () => {
      const rec = new Recording({ ...initial(), mission, frame, crew: 'rookie' })
      const w = new World()
      rec.rewind(w)
      for (let j = 0; j < 9200 && !w.finished; j++) {
        const command = navigate(w)
        rec.record(command)
        w.tick(STEP, command)
      }
      expect(w.outcome).toBe('victory')
      expect(w.op.region).toBe('polar')
      expect(w.score.total).toBeGreaterThan(0)
      if (mission === 'polar') {
        expect(w.arena!.siege!.pulses).toBeGreaterThan(0)
        expect(w.arena!.siege!.keys.every((k) => k.taken)).toBe(true)
      } else {
        expect(w.score.shots).toBe(0)
        expect(w.arena!.seats[0].wins).toBe(3)
      }
      const copy = new World()
      rec.rewind(copy)
      while (rec.next(copy)) continue
      expect(copy.arena!.snapshot()).toEqual(w.arena!.snapshot())
      expect(copy.score).toEqual(w.score)
      expect(copy.outcome).toEqual(w.outcome)
    })
  }
  it(mission + ' waits for steering in solo and two-pilot mode', () => {
    const w = new World()
    for (const crew of ['local', 'rookie'] as const) {
      w.reset('atlas', mission, 'rift', 'arc', 'rail', crew)
      for (let i = 0; i < 220; i++) w.tick(STEP, idle)
      expect(w.arena!.ready).toBe(2.2)
      for (let i = 0; i < 160; i++) w.tick(STEP, { ...idle, turn: 1 })
      expect(w.arena!.ready).toBe(crew === 'local' ? 2.2 : 0)
    }
  })
}
it('keeps the reactor shield up until both pilots fly through their own rings', () => {
  const { w, a } = match('polar')
  w.wave = 3
  a.drones.length = 0
  const s = a.siege!
  s.deploy(w, a)
  Object.assign(a.seats[1].p, { x: s.keys[0].x, y: s.keys[0].y })
  w.tick(STEP, idle)
  expect(s.keys.some((k) => k.taken)).toBe(false)
  for (const i of [0, 1]) {
    Object.assign(a.seats[i].p, { x: s.keys[i].x, y: s.keys[i].y })
    w.tick(STEP, idle)
    expect(s.locked).toBe(i === 0)
  }
})
it('a passive jet cannot win the raid just by bouncing off the edges', () => {
  const w = new World()
  w.reset('specter', 'polar', 'polar', 'wing', 'auto', 'veteran')
  w.tick(STEP, { ...idle, turn: 1 })
  for (let i = 0; i < 6000 && !w.finished; i++) w.tick(STEP, idle)
  expect(w.outcome).toBe('timeout')
})
it('a full link clears hostile rounds and grants both pilots twin guns', () => {
  const { w, a } = match('polar')
  const s = a.siege!
  s.link = 0.999
  Object.assign(a.seats[0].p, { x: 1900, y: 2000 })
  Object.assign(a.seats[1].p, { x: 2100, y: 2000 })
  Object.assign(w.shots.take()!, { friendly: false, life: 1, x: 2000, y: 2000, target: 103 })
  w.tick(STEP, idle)
  expect(s.pulses).toBe(1)
  expect(a.seats.every((seat) => seat.p.overdrive > 3)).toBe(true)
  expect(w.shots.items.slice(0, w.shots.count).every((v) => v.friendly)).toBe(true)
})
it('a timed roll avoids a sweeping beam and repeated contact does not double hit', () => {
  const { w, a } = match('polar')
  Object.assign(a.siege!, { delay: -1, sweep: 1.56, beam: 0 })
  for (const seat of a.seats) seat.p.y = 2000
  const hp = a.seats.map((s) => s.p.hp)
  for (let i = 0; i < 3; i++) w.tick(STEP, { ...idle, roll: true })
  expect(a.seats[0].p.hp).toBe(hp[0])
  expect(a.seats[1].p.hp).toBe(hp[1] - 34)
  expect(a.seats[0].roll.count).toBe(1)
})
it('a strike hits beyond contact range, obeys the facing angle and has a cooldown', () => {
  const { w, a } = match('ball')
  Object.assign(w.p, { x: 1900, y: 2000, a: 0 })
  w.tick(STEP, { ...idle, roll: true })
  expect(a.sport!.ball.vx).toBeGreaterThan(700)
  expect(a.sport!.ball.vy).toBeCloseTo(0)
  expect(a.seats[0].roll.cooldown).toBeGreaterThan(3)
  expect(a.sport!.stats[0].strikes).toBe(1)
})
it('resolves two simultaneous touches without favoring P1', () => {
  const { w, a } = match('ball')
  a.sport!.ball.vy = 0
  a.seats[0].p.x = 1950
  a.seats[1].p.x = 2050
  w.tick(STEP, idle)
  expect(a.sport!.ball.last).toBe(-1)
  expect(a.sport!.ball.vx).toBeCloseTo(0)
  expect(a.sport!.stats.map((s) => s.contacts)).toEqual([1, 1])
})
it('bounces outside a goal and awards one goal for a crossing inside it', () => {
  const { w, a } = match('ball')
  const b = a.sport!.ball
  Object.assign(b, { x: 2000 + goalX - 1, y: 2200, vx: 460 })
  w.tick(STEP, idle)
  expect(b.vx).toBeLessThan(0)
  expect(a.winner).toBe(-1)
  Object.assign(b, { y: 2000, vx: 460 })
  for (let i = 0; i < 40; i++) w.tick(STEP, idle)
  expect(a.seats[0].wins).toBe(1)
  expect(a.winner).toBe(0)
})
it('opens wider goals in extra time and ends on a golden goal', () => {
  const { w, a } = match('ball')
  const s = a.sport!,
    original = s.opening
  s.time = 0.01
  w.tick(STEP, idle)
  expect(s.opening).toBeGreaterThan(original)
  Object.assign(s.ball, { x: 2000 - goalX + 1, y: 2140, vx: -500 })
  w.tick(STEP, idle)
  expect(w.outcome).toBe('lost')
  expect(a.winner).toBe(1)
})
it('ends scoreless overtime with a draw', () => {
  const { w, a } = match('ball')
  Object.assign(a.sport!, { extra: true, time: 0.01 })
  w.tick(STEP, idle)
  expect(w.outcome).toBe('timeout')
  expect(a.winner).toBe(-1)
})
it('loads v6 records and independently tracks both v7 missions', () => {
  const old = decode('{"mission":"stand","crew":"local","stand":2200,"victories":{"stand":3}}')
  expect(old).toMatchObject({
    mission: 'stand',
    crew: 'local',
    ball: 0,
    polar: 0,
    stand: 2200,
    victories: { stand: 3, ball: 0, polar: 0 },
  })
  const next = decode(JSON.stringify({ ...old, ball: 220, polar: 410, mission: 'ball' }))
  expect(next).toMatchObject({ stand: 2200, ball: 220, polar: 410, mission: 'ball' })
})
for (const mission of ['ball', 'polar'] as const) {
  it('indexes useful ' + mission + ' replay moments without changing the tape', () => {
    const tape = new Recording({ ...initial(), mission })
    const w = new World()
    tape.rewind(w)
    for (let step = 0; step < 9800 && !w.finished; step++) {
      const c = navigate(w)
      tape.record(c)
      w.tick(STEP, c)
      tape.index(w)
    }
    const labels = tape.highlights.map((h) => h.label)
    expect(labels).toContain(mission === 'ball' ? 'Goal 1' : 'Shield locks')
    expect(labels).toContain(mission === 'ball' ? 'Goal 3' : 'Victory')
    const count = tape.highlights.length
    const rec = new World()
    tape.rewind(rec)
    for (const { frame, label } of tape.highlights) {
      while (tape.cursor < frame) tape.next(rec)
      expect(rec.finished).toBe(false)
      if (label === 'Shield locks') expect(rec.arena!.siege!.locked).toBe(true)
      if (label.startsWith('Goal'))
        expect(rec.arena!.seats[0].wins).toBeLessThan(Number(label.slice(-1)))
    }
    expect(tape.highlights).toHaveLength(count)
  })
}
