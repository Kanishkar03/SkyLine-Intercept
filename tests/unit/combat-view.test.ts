import { createCanvas, Path2D, loadImage } from '@napi-rs/canvas'
import { it, expect, vi, afterEach } from 'vitest'
import { World } from '../../src/simulation/world'
vi.hoisted(() => vi.stubGlobal('matchMedia', () => ({ matches: false })))
import { Renderer } from '../../src/rendering/canvas-renderer'
import { STEP } from '../../src/core/game-loop'
import { idle } from '../../src/config/controls'
import { type Region, colors, options } from '../../src/data/operations'
import { frames } from '../../src/data/flight'

afterEach(() => vi.unstubAllGlobals())

// Exercise the real layer order and the actual terrain textures with a CPU Canvas.
async function scene(zone: Region, index: number, width: number, height: number) {
  const terrain = await loadImage('public/' + zone + '.webp')
  vi.stubGlobal('Path2D', Path2D)
  vi.stubGlobal('innerWidth', width)
  vi.stubGlobal('innerHeight', height)
  vi.stubGlobal('window', { devicePixelRatio: 1, addEventListener: () => {} })
  vi.stubGlobal('document', { getElementById: () => terrain, createElement: () => createCanvas(1, 1) })
  const canvas = createCanvas(width, height)
  const world = new World()
  world.reset(frames[index], 'siege', zone, options[index])
  const renderer = new Renderer(canvas as unknown as HTMLCanvasElement, world)
  renderer.reset()
  return { canvas, world, renderer }
}
const routes = ['lagoon', 'fjord', 'harbor'] as const
for (const [index, zone] of routes.entries()) {
  it('paints the player over terrain and active effects in ' + zone, async () => {
    const { canvas, world, renderer } = await scene(
      zone,
      index,
      index === 1 ? 390 : 960,
      index === 1 ? 844 : 620,
    )
    const camera = renderer.camera
    for (let i = 0; i < 14; i++) {
      world.tick(STEP, { ...idle, special: true, boost: true, fire: true })
      renderer.tick(STEP)
    }
    const ctx = canvas.getContext('2d')
    const paint = () => {
      renderer.render(0, 1, false, true, colors[index])
      const x = Math.round(camera.screenX(world.p.x))
      const y = Math.round(camera.screenY(world.p.y))
      expect(x).toBeGreaterThan(30)
      expect(y).toBeLessThan(canvas.height - 60)
      return ctx.getImageData(x - 15, y - 24, 30, 37).data
    }
    const withPlayer = paint()
    world.p.hp = 0
    const withoutPlayer = paint()
    let visible = 0
    for (let i = 0; i < withPlayer.length; i += 4) {
      if (
        Math.abs(withPlayer[i] - withoutPlayer[i]) +
          Math.abs(withPlayer[i + 1] - withoutPlayer[i + 1]) +
          Math.abs(withPlayer[i + 2] - withoutPlayer[i + 2]) >
        110
      )
        visible++
    }
    expect(visible).toBeGreaterThan(160)
  })
}
it('continues animating the fortress explosion after scoring has stopped', async () => {
  const { world, renderer, canvas } = await scene('harbor', 0, 960, 620)
  const boss = world.op.boss!
  boss.hp = 1
  Object.assign(world.shots.take()!, { x: boss.x, y: boss.y, life: 1, damage: 50, friendly: true })
  world.tick(STEP, idle)
  expect(world.outcome).toBe('victory')
  const score = world.score.total
  const capture = () => {
    renderer.render(0, 1, false, true, 'amber')
    const c = renderer.camera
    return canvas.getContext('2d').getImageData(c.screenX(boss.x) - 90, c.screenY(boss.y) - 65, 180, 130)
      .data
  }
  const first = capture()
  for (let i = 0; i < 33; i++) {
    renderer.tick(STEP)
    world.tick(STEP, idle)
  }
  const last = capture()
  expect(last.some((v, i) => Math.abs(v - first[i]) > 120)).toBe(true)
  expect(world.score.total).toBe(score)
  expect(world.time).toBeCloseTo(STEP)
})
it('keeps a jet above the carrier deck, shield and flak effects in both detail modes', async () => {
  const { canvas, world, renderer } = await scene('rift', 0, 1024, 640)
  world.reset('specter', 'strike', 'rift', 'wing', 'rail')
  const c = world.convoy!
  c.flak.push({ x: c.carrier.x, y: c.carrier.y, ttl: 0.42 })
  const p = world.p
  p.x = p.px = c.carrier.x
  p.y = p.py = c.carrier.y
  p.bank = 0.6
  p.flash = 0.1
  world.focus.active = 0.65
  renderer.reset()
  const g = canvas.getContext('2d')
  const x = Math.round(renderer.camera.screenX(p.x))
  const y = Math.round(renderer.camera.screenY(p.y))
  for (const detail of [false, true]) {
    renderer.render(0, 1, false, detail, 'azure')
    const pixels = () => g.getImageData(x - 15, y - 19, 30, 36).data
    const jet = pixels()
    const hp = p.hp
    p.hp = 0
    renderer.render(0, 1, false, detail, 'azure')
    const under = pixels()
    p.hp = hp
    let bright = 0
    for (let i = 0; i < jet.length; i += 4) if (jet[i + 1] > under[i + 1] + 40) bright++
    expect(bright).toBeGreaterThan(60)
  }
})

it.each(['blackout', 'circuit'] as const)(
  'projects the player above Nova City in every %s camera',
  async (mission) => {
    const { canvas, world, renderer } = await scene('city', 0, 900, 540)
    world.reset('specter', mission, 'city', 'arc')
    const c = renderer.camera
    renderer.reset()
    const ctx = canvas.getContext('2d')
    for (const lens of ['Flight', 'Wide', 'Chase'] as const) {
      c.lens = lens
      c.reset(world.p)
      for (const detail of [true, false]) {
        renderer.render(0, 1, false, detail, 'amber')
        const x = Math.round(c.screenX(world.p.x)),
          y = Math.round(c.screenY(world.p.y))
        const pixels = () => ctx.getImageData(x - 19, y - 20, 38, 42).data
        const top = pixels()
        world.p.hp = 0
        renderer.render(0, 1, false, detail, 'amber')
        const bg = pixels()
        world.p.hp = 100
        let bright = 0
        for (let i = 0; i < top.length; i += 4) if (top[i + 1] - bg[i + 1] > 40) bright++
        expect(bright).toBeGreaterThan(100)
      }
    }
  },
)

for (const detail of [true, false]) {
  it('keeps both arena jets visible above the volcano, detail ' + detail, async () => {
    const { canvas, renderer, world } = await scene('caldera', 0, 1100, 660)
    world.reset('specter', 'stand', 'caldera')
    renderer.reset()
    const ctx = canvas.getContext('2d')
    for (const seat of world.arena!.seats) {
      const { p } = seat
      const draw = () => {
        renderer.render(0, 1, false, detail, 'azure')
        const c = renderer.camera
        return ctx.getImageData(c.screenX(p.x) - 18, c.screenY(p.y) - 18, 36, 36).data
      }
      const a = draw(),
        hp = p.hp
      p.hp = 0
      const b = draw()
      p.hp = hp
      let count = 0
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 140)
          count++
      }
      expect(count).toBeGreaterThan(200)
    }
  })
}

for (const mode of ['polar', 'ball'] as const)
  for (const detail of [true, false]) {
    it('keeps both arena jets visible over ice in ' + mode + ', detail ' + detail, async () => {
      const { canvas, renderer, world } = await scene('polar', 0, 1100, 660)
      world.reset('specter', mode, 'polar')
      if (world.arena!.siege) Object.assign(world.arena!.siege, { sweep: 1.75, beam: 0 })
      renderer.reset()
      const ctx = canvas.getContext('2d')
      for (const seat of world.arena!.seats) {
        const { p } = seat
        const draw = () => {
          renderer.render(0, 1, false, detail, 'azure')
          const c = renderer.camera
          return ctx.getImageData(c.screenX(p.x) - 18, c.screenY(p.y) - 18, 36, 36).data
        }
        const a = draw(),
          hp = p.hp
        p.hp = 0
        const b = draw()
        p.hp = hp
        let count = 0
        for (let i = 0; i < a.length; i += 4) {
          if (
            Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) >
            140
          )
            count++
        }
        expect(count).toBeGreaterThan(200)
      }
    })
  }
