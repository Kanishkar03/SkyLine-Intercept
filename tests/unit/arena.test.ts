import { it, expect, vi, afterEach } from 'vitest'
import { World } from '../../src/simulation/world'
import { navigate } from '../../src/simulation/demo'
import { Recording } from '../../src/simulation/recorder'
import { idle } from '../../src/config/controls'
import { Input } from '../../src/core/input-manager'
import { STEP } from '../../src/core/game-loop'
import { halfX, halfY, coreHP } from '../../src/simulation/arena'
import { initial, decode } from '../../src/persistence/profile'
import { awards, logFlight } from '../../src/persistence/career'
import { type Crew } from '../../src/data/flight'

afterEach(() => vi.unstubAllGlobals())
const cmd = { ...idle, turn: 1, second: { turn: -1, roll: false, boost: true } }
const match = (mode: 'stand' | 'duel' = 'duel', crew: Crew = 'local') => {
  const w = new World()
  w.reset('specter', mode, 'city', 'wing', 'auto', crew, 'kestrel')
  return w
}
it('waits for both pilots, then steers each jet independently', () => {
  const w = match(),
    a = w.arena!
  for (let i = 0; i < 260; i++) w.tick(STEP, { ...idle, turn: -1 })
  expect(a.ready).toBeGreaterThan(0)
  expect(a.clock).toBe(0)
  for (let i = 0; i < 145; i++) w.tick(STEP, cmd)
  expect(a.clock).toBeGreaterThan(0)
  expect(a.seats[0].p.bank).toBeGreaterThan(0)
  expect(a.seats[1].p.bank).toBeLessThan(0)
  expect(a.seats[1].p.fuel).toBeLessThan(1)
  expect(a.seats[0].p.fuel).toBe(1)
})
it('keeps arrows out of P1 and clears both sides when paused', () => {
  const listeners: Record<string, (event: unknown) => void> = {}
  vi.stubGlobal('window', {
    addEventListener: (event: string, cb: (event: unknown) => void) => {
      listeners[event] = cb
    },
  })
  const input = new Input(
    { addEventListener() {} } as unknown as HTMLCanvasElement,
    () => initial().settings,
    () => true,
    () => {},
  )
  for (const code of ['ArrowRight', 'ArrowUp', 'KeyS']) listeners.keydown({ code, preventDefault() {} })
  expect(input.read(0, 0, undefined, true)).toMatchObject({
    turn: 0,
    boost: false,
    roll: true,
    second: { turn: 1, boost: true, roll: false },
  })
  expect(input.read(0, 0)).toMatchObject({ turn: 1 })
  input.clear()
  expect(input.read(0, 0, undefined, true)).toMatchObject({
    turn: 0,
    boost: false,
    roll: false,
    second: { turn: 0, boost: false, roll: false },
  })
})
for (const mission of ['duel', 'stand'] as const) {
  it('reproduces ' + mission + ' to the last hit without reading a live control', () => {
    const tape = new Recording({ ...initial(), crew: 'rookie', mission })
    const w = new World()
    tape.rewind(w)
    let boss = false,
      minHP = coreHP,
      maxX = 0,
      maxY = 0
    for (let n = 0; !w.finished && n < 9500; n++) {
      const c = navigate(w)
      tape.record(c)
      w.tick(STEP, c)
      boss ||= w.arena!.drones.some((d) => d.fortress)
      minHP = Math.min(minHP, w.arena!.core.hp)
      for (const s of w.arena!.seats) {
        maxX = Math.max(maxX, Math.abs(s.p.x - 2000))
        maxY = Math.max(maxY, Math.abs(s.p.y - 2000))
      }
    }
    expect(w.op.region).toBe('caldera')
    expect(w.outcome).toBe('victory')
    expect(w.wave).toBe(3)
    expect(maxX).toBeLessThanOrEqual(halfX)
    expect(maxY).toBeLessThanOrEqual(halfY)
    expect(w.score.hits).toBeLessThanOrEqual(w.score.shots)
    expect(w.score.total % 1).toBe(0)
    if (mission === 'stand') {
      expect(boss).toBe(true)
      expect(minHP).toBeLessThan(coreHP)
      expect(w.score.kills).toBe(15)
      expect(w.arena!.core.hp).toBeGreaterThan(0)
    } else expect(w.arena!.seats.map((s) => s.wins)).toEqual([2, 1])
    const copy = new World()
    tape.rewind(copy)
    while (tape.next(copy)) continue
    expect(copy.score).toEqual(w.score)
    expect(copy.arena!.snapshot()).toEqual(w.arena!.snapshot())
    expect(copy.outcome).toBe(w.outcome)
  })
  it('stores independent controls for ' + mission + ' local replays', () => {
    const tape = new Recording({ ...initial(), crew: 'local', mission, second: 'atlas' })
    const w = new World(),
      control = { ...cmd, second: { ...cmd.second } }
    tape.rewind(w)
    for (let i = 0; i < 300; i++) {
      control.second.turn = i % 64 < 32 ? 1 : -1
      control.second.roll = i === 168
      tape.record(control)
      w.tick(STEP, control)
    }
    const prior = w.arena!.seats.map((s) => ({ ...s.p }))
    control.second.turn = 0
    tape.rewind(w)
    while (tape.next(w)) continue
    expect(w.arena!.seats.map((s) => s.p)).toEqual(prior)
  })
}
it('ends a defense if the relay falls, even with both pilots alive', () => {
  const w = match('stand')
  w.arena!.ready = 0
  w.arena!.core.hp = 1
  Object.assign(w.shots.take()!, { x: 2000, y: 2000, life: 1, damage: 7, target: 11, friendly: false })
  w.tick(STEP, idle)
  expect(w.outcome).toBe('lost')
  expect(w.p.hp).toBe(100)
})
it('absorbs enemy fire with a roll and ignores allied rounds', () => {
  const w = match('stand'),
    a = w.arena!
  a.ready = 0
  for (const id of [1, 10])
    Object.assign(w.shots.take()!, {
      x: w.p.x,
      y: w.p.y,
      life: 1,
      damage: 8,
      target: id,
      friendly: id === 1,
    })
  w.tick(STEP, { ...idle, roll: true })
  expect(a.seats[0].roll.count).toBe(1)
  expect(w.shots.count).toBe(1)
  expect(w.p.hp).toBe(100)
})
it('revives at the wingman or after the automatic recovery delay', () => {
  const w = match('stand'),
    a = w.arena!,
    b = a.seats[1]
  a.ready = 0
  w.p.hp = 0
  w.tick(STEP, idle)
  expect(a.seats[0].respawn).toBe(5)
  b.p.x = w.p.x
  b.p.y = w.p.y
  w.tick(STEP, idle)
  expect(w.p.hp).toBe(100)
  expect(b.revives).toBe(1)
  w.p.x = 2420
  b.p.x = 1600
  w.p.hp = 0
  w.tick(STEP, idle)
  a.seats[0].respawn = 0.005
  w.tick(STEP, idle)
  expect(w.p.hp).toBe(100)
  expect(b.revives).toBe(1)
})
it('grants a timed twin cannon or repairs the team relay', () => {
  const w = match('stand'),
    a = w.arena!
  a.ready = 0
  a.core.hp = 200
  a.crate = { x: w.p.x, y: w.p.y, repair: true }
  w.tick(STEP, idle)
  expect(a.core.hp).toBe(232)
  a.crate = { x: w.p.x, y: w.p.y, repair: false }
  w.tick(STEP, idle)
  expect(w.p.overdrive).toBeGreaterThan(4)
})
it('only awards one round per knockout and resolves the deciding round for P2', () => {
  const w = match(),
    a = w.arena!
  for (const loser of [0, 1, 0]) {
    a.ready = 0
    a.seats[loser].p.hp = 0
    w.tick(STEP, cmd)
    while (a.rest) w.tick(STEP, idle)
  }
  expect(w.outcome).toBe('lost')
  expect(a.winner).toBe(1)
  expect(a.seats.map((s) => s.wins)).toEqual([1, 2])
})
it('uses a single tiebreak, then declares a draw after two simultaneous KOs', () => {
  const w = match(),
    a = w.arena!
  for (let i = 0; i < 2; i++) {
    a.ready = 0
    for (const s of a.seats) s.p.hp = 0
    w.tick(STEP, cmd)
    expect(a.tiebreak).toBe(true)
  }
  expect(w.finished).toBe(true)
  expect(a.winner).toBe(-1)
})
it('applies ring damage only outside its edge before overtime', () => {
  const w = match(),
    a = w.arena!
  a.ready = 0
  a.clock = 36
  w.p.x = 2000
  w.p.y = 2000
  w.tick(STEP, idle)
  expect(w.p.hp).toBe(100)
  expect(a.seats[1].p.hp).toBeLessThan(80)
})
it('preserves earlier records and independently tracks new medals', () => {
  const p = decode(
    JSON.stringify({
      best: 560,
      blackout: 200,
      crew: 'wrong',
      second: 'bad',
      victories: { blackout: 2 },
    }),
  )
  expect(p).toMatchObject({
    best: 560,
    blackout: 200,
    crew: 'rookie',
    second: 'kestrel',
    victories: { duel: 0, stand: 0, blackout: 2 },
  })
  const s = logFlight(p, {
    total: 1705,
    mode: 'stand',
    kills: 15,
    bestCombo: 4,
    seconds: 31,
    systems: 0,
    pickups: 1,
    outcome: 'victory',
    wave: 3,
    pristine: false,
  })
  expect(awards(s.career, s.victories).find((x) => x[0] === 'Last line')?.[2]).toBe(true)
  expect(decode(JSON.stringify(s))).toEqual(s)
})
it('fully restores normal flight after an arena session', () => {
  const w = match('stand')
  w.reset('atlas', 'hunt', 'caldera')
  w.tick(STEP, idle)
  expect(w.arena).toBeUndefined()
  expect(w.enemies.length).toBeGreaterThan(0)
  expect(w.p.frame).toBe('atlas')
})
it('polls two standard controllers, records distinct headings and releases disconnected inputs', () => {
  const pad = (x: number, y: number, button: number) => ({
    mapping: 'standard',
    axes: [x, y],
    buttons: Array.from({ length: 10 }, (_, i) => ({ pressed: button === i })),
  })
  const list = [pad(1, 0, 6), null, pad(0, -1, 5)]
  vi.stubGlobal('navigator', { getGamepads: () => list })
  vi.stubGlobal('window', { addEventListener() {} })
  const input = new Input(
    { addEventListener() {} } as unknown as HTMLCanvasElement,
    () => initial().settings,
    () => true,
    () => {},
  )
  const read = () => {
    const { pad, partner } = input.pollPad()
    return input.read(0, 0, pad, true, partner)
  }
  const c = read()
  expect(c).toMatchObject({
    heading: 0,
    boost: true,
    roll: false,
    second: { heading: -Math.PI / 2, boost: false, roll: true },
  })
  const w = match()
  w.tick(STEP, c)
  expect(w.arena!.snapshot().engaged).toEqual([true, true])
  list.pop()
  expect(read().second).toMatchObject({ turn: 0, heading: null, boost: false, roll: false })
})
it('keeps touch steering, boost and roll independent, then releases both seats on pause', () => {
  vi.stubGlobal('window', { addEventListener() {} })
  const input = new Input(
    { addEventListener() {} } as unknown as HTMLCanvasElement,
    () => initial().settings,
    () => true,
    () => {},
  )
  input.touchHeading = 0.46
  input.setTouch('boost', true)
  input.partnerTouch = { heading: -2.3, roll: true, boost: false }
  expect(input.read(0, 0, undefined, true)).toMatchObject({
    heading: 0.46,
    boost: true,
    roll: false,
    second: { heading: -2.3, boost: false, roll: true },
  })
  input.clear()
  expect(input.read(0, 0, undefined, true)).toMatchObject({
    heading: null,
    boost: false,
    roll: false,
    second: { heading: null, roll: false, boost: false },
  })
})
