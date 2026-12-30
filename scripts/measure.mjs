import { createCanvas, GlobalFonts, Path2D, loadImage } from '@napi-rs/canvas'
import { World } from '../src/simulation/world'
import { STEP } from '../src/core/game-loop'
const polar = await loadImage('public/polar.webp')
const caldera = await loadImage('public/caldera.webp')
const terrain = await loadImage('public/city.webp')
const W = 960,
  H = 540
Object.assign(globalThis, {
  Path2D,
  innerWidth: W,
  innerHeight: H,
  window: { devicePixelRatio: 1, addEventListener: () => {} },
  matchMedia: () => ({ matches: false }),
  document: {
    getElementById: (id) => (id === 'polar' ? polar : id === 'caldera' ? caldera : terrain),
    createElement: () => createCanvas(1, 1),
  },
})
const { Renderer } = await import('../src/rendering/canvas-renderer')
const cvs = createCanvas(W, H),
  ctx = cvs.getContext('2d')
for (const [id, family, weight] of [
  ['barlow-condensed', 'Barlow Condensed', 800],
  ['ibm-plex-mono', 'IBM Plex Mono', 500],
  ['anton', 'Anton', 400],
])
  GlobalFonts.registerFromPath(
    'node_modules/@fontsource/' + id + '/files/' + id + '-latin-' + weight + '-normal.woff',
    family,
  )
const w = new World()
import { navigate } from '../src/simulation/demo'
for (const economy of [false, true])
  for (const mode of ['blackout', 'circuit', 'duel', 'stand', 'polar', 'ball']) {
    const times = []
    w.reset('specter', mode, 'city', 'arc', 'rail')
    const view = new Renderer(cvs, w)
    view.reset()
    if (w.arena) for (let i = 0; i < (w.arena.coop ? 1060 : 157); i++) w.tick(STEP, navigate(w))
    if (economy) {
      view.adapt(12)
      view.adapt(12)
    }
    for (let i = 0; i < 105 && !w.finished; i++) {
      w.tick(STEP, navigate(w))
      view.tick(STEP)
      if (i % 3 === 0) {
        const start = performance.now()
        view.render(3 * STEP, 1, false, true, 'amber')
        ctx.getImageData(96, 96, 3, 3)
        if (i > 8) times.push(performance.now() - start)
      }
    }
    times.sort((a, b) => a - b)
    console.log({
      mode,
      economy,
      medianMs: times[16],
      p95Ms: times[30],
      width: cvs.width,
      height: cvs.height,
    })
  }
