import { it, expect, vi, afterEach } from 'vitest'
import { Game } from '../../src/ui/bridge'
import { idle } from '../../src/config/controls'
import { KEY } from '../../src/persistence/profile'
vi.mock('../../src/core/input-manager', () => ({
  Input: class {
    clear() {}
    read() {
      return idle
    }
    pollPad() {
      return {}
    }
  },
}))
vi.mock('../../src/audio/audio-manager', () => ({
  AudioManager: class {
    unlock() {}
    enable() {}
    update() {}
  },
}))
vi.mock('../../src/rendering/canvas-renderer', () => ({
  Renderer: class {
    camera = { lens: 'Flight', screenX: () => 0, screenY: () => 0, reset() {} }
    render() {}
    reset() {}
    tick() {}
    adapt() {}
  },
}))
afterEach(() => vi.unstubAllGlobals())
it('restores the last flight after a demo and never persists demo rewards or a ghost', () => {
  const store = new Map<string, string>()
  const write = vi.fn((key: string, s: string) => store.set(key, s))
  vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key), setItem: write })
  vi.stubGlobal('window', { addEventListener() {} })
  vi.stubGlobal('document', { addEventListener() {}, hidden: false })
  let frame: FrameRequestCallback = () => {}
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => {
    frame = f
  })
  const game = new Game({} as HTMLCanvasElement)
  game.choose({ mission: 'patrol' })
  game.start()
  const start = performance.now()
  for (let i = 1; i < 27; i++) frame(start + i * 17)
  game.pause()
  game.home()
  const pilot = game.getSnapshot()
  expect(pilot.replayFrames).toBeGreaterThan(0)
  const record = store.get(KEY)
  write.mockClear()
  for (const mission of ['blackout', 'circuit', 'stand', 'duel'] as const) {
    game.demo(mission)
    expect(game.getSnapshot().demoFlight).toBe(true)
    game.cycleLens()
    expect(game.getSnapshot().lens).toBe('Chase')
    game.seek(game.getSnapshot().replayFrames)
    expect(game.getSnapshot().outcome).toBe('victory')
    game.home()
    expect(game.getSnapshot()).toMatchObject({
      phase: 'menu',
      replayMission: 'patrol',
      demoFlight: false,
      replayFrames: pilot.replayFrames,
      lens: 'Flight',
    })
  }
  game.watch()
  game.seek(pilot.replayFrames)
  expect(game.getSnapshot().outcome).toBe('flying')
  expect(store.get(KEY)).toBe(record)
  expect(write).not.toHaveBeenCalled()
})
it('retries the chosen demo moment without issuing XP, changing loadouts or overwriting the original replay', () => {
  const store = new Map<string, string>()
  const write = vi.fn((key: string, s: string) => store.set(key, s))
  vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key), setItem: write })
  vi.stubGlobal('window', { addEventListener() {} })
  vi.stubGlobal('document', { addEventListener() {}, hidden: false })
  let frame: FrameRequestCallback = () => {}
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => {
    frame = f
  })
  const game = new Game({} as HTMLCanvasElement)
  game.choose({ mission: 'hunt', frame: 'atlas' })
  game.start()
  const t = performance.now()
  for (let i = 0; i < 20; i++) frame(t + 17 * i)
  game.pause()
  game.home()
  const original = game.getSnapshot().replayFrames
  const xp = game.getSnapshot().career.xp
  write.mockClear()
  game.demo('polar')
  game.seek(550)
  const checkpoint = game.getSnapshot()
  game.practice()
  expect(game.getSnapshot()).toMatchObject({
    practice: true,
    phase: 'playing',
    mission: 'polar',
    frame: 'specter',
    time: checkpoint.time,
  })
  for (let i = 0; i < 20; i++) frame(performance.now() + 17 * i)
  game.pause()
  expect(game.getSnapshot().time).toBeGreaterThan(checkpoint.time)
  game.restart()
  expect(game.getSnapshot().time).toBe(checkpoint.time)
  game.pause()
  game.home()
  expect(game.getSnapshot()).toMatchObject({
    practice: false,
    mission: 'hunt',
    frame: 'atlas',
    career: { xp },
    replayFrames: original,
  })
  expect(write).not.toHaveBeenCalled()
})
