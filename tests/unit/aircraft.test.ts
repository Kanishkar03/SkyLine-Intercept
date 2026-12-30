import { createCanvas, Path2D } from '@napi-rs/canvas'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { type Airframe, frames } from '../../src/data/flight'
import { player, enemy } from '../../src/simulation/entities'
import { type Side } from '../../src/rendering/aircraft'
import { FleetRenderer } from '../../src/rendering/fleet'

// Render actual pixels without document, Image, a sprite sheet or any network requests.
beforeAll(() => vi.stubGlobal('Path2D', Path2D))
afterAll(() => vi.unstubAllGlobals())

function render(frame: Airframe, side: Side, flash: number, bank: number, background?: string) {
  const canvas = createCanvas(160, 160)
  const ctx = canvas.getContext('2d')
  if (background) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, 160, 160)
  }
  const jet = side === 'player' ? player(frame) : enemy(1, side, 80, 80, -Math.PI / 2)
  jet.x = jet.px = jet.y = jet.py = 80
  jet.flash = flash
  jet.bank = bank
  // Simulate an incoming effect that left a translucent drawing state.
  ctx.globalAlpha = 0.2
  const renderer = new FleetRenderer()
  renderer.draw(ctx as unknown as CanvasRenderingContext2D, jet, side, true, 0.5, 1, frame)
  expect(ctx.globalAlpha).toBeCloseTo(0.2, 1)
  return ctx
}

const cases: { frame: Airframe; side: Side }[] = [
  ...frames.map((frame) => ({ frame, side: 'player' as const })),
  { frame: 'atlas', side: 'scout' },
  { frame: 'specter', side: 'heavy' },
  { frame: 'kestrel', side: 'ace' },
]
describe.each(cases)('$side with $frame selected', ({ frame, side }) => {
  it('draws the hull and both wings on the first frame without loaded images', () => {
    const ctx = render(frame, side, 0, 0)
    // Ignore the tail and flame region so exhaust alone cannot satisfy the test.
    const opaque = (x: number, y: number, w: number, h: number) => {
      const data = ctx.getImageData(x, y, w, h).data
      let count = 0
      for (let i = 3; i < data.length; i += 4) if (data[i] === 255) count++
      return count
    }
    expect(opaque(70, 44, 20, 34)).toBeGreaterThan(120)
    expect(opaque(44, 73, 26, 21)).toBeGreaterThan(48)
    expect(opaque(90, 73, 26, 21)).toBeGreaterThan(48)
  })
  it('keeps the cockpit and fuselage opaque at full bank during a hit', () => {
    const normal = render(frame, side, 0, 1, '#05273b')
    const hit = render(frame, side, 0.12, 1, '#ffffff')
    const core = (ctx: typeof normal) => Array.from(ctx.getImageData(78, 70, 4, 15).data)
    expect(core(hit)).toEqual(core(normal))
  })
})
