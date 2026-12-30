import { createCanvas, GlobalFonts, Path2D, loadImage } from '@napi-rs/canvas'
import { existsSync } from 'node:fs'
import { pilot } from './flight-path.mjs'
import { World } from '../src/simulation/world'
import { STEP } from '../src/core/game-loop'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
const terrain = await loadImage('public/rift.webp')
const W = 1280,
  H = 720
Object.assign(globalThis, {
  Path2D,
  innerWidth: W,
  innerHeight: H,
  window: { devicePixelRatio: 1, addEventListener: () => {} },
  matchMedia: () => ({ matches: false }),
  document: { getElementById: () => terrain, createElement: () => createCanvas(1, 1) },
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
w.reset('specter', 'strike', 'rift', 'wing', 'rail')
const view = new Renderer(cvs, w)
view.reset()
const output = process.env.SKY_MOVIE ?? 'Fleet-Strike-Preview.mp4'
if (existsSync(output)) throw new Error('Select a new output path with SKY_MOVIE.')
const ff = spawn(
  'ffmpeg',
  [
    '-v',
    'error',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    '1280x720',
    '-r',
    '30',
    '-i',
    'pipe:0',
    '-an',
    '-pix_fmt',
    'yuv420p',
    '-vcodec',
    'libx264',
    '-threads',
    '3',
    '-crf',
    '17',
    '-preset',
    'veryfast',
    '-movflags',
    '+faststart',
    output,
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] },
)
const done = once(ff, 'close')
const text = (msg, x, y, font, color = '#f3fcff', align = 'left') => {
  ctx.font = font
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.fillText(msg, x, y)
}
const digits = '500 15px "IBM Plex Mono", monospace',
  caption = '800 22px "Barlow Condensed", sans-serif'
function overlay(t) {
  ctx.save()
  ctx.resetTransform()
  ctx.globalAlpha = 1
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#00121bcd')
  bg.addColorStop(0.22, '#00121b00')
  bg.addColorStop(0.75, '#00091700')
  bg.addColorStop(1, '#000b1ec9')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#ff813c'
  ctx.fillRect(26, 25, 4, 57)
  text('SKYLINE INTERCEPT', 44, 52, '400 30px Anton, sans-serif')
  text('FLEET STRIKE   /   REPLAY', 44, 78, digits, '#ffac72')
  const s = w.convoy
  const n = s.remaining
  text(n ? 'DESTROYERS' : 'CARRIER', W - 192, 47, caption)
  text(
    n ? 2 - n + ' / 2' : Math.ceil(Math.max(0, s.carrier.hp / 1290) * 100) + '%',
    W - 29,
    47,
    caption,
    '#ffd495',
    'right',
  )
  ctx.fillStyle = '#ff805439'
  ctx.fillRect(W - 192, 59, 162, 5)
  ctx.fillStyle = '#ff9049'
  ctx.fillRect(W - 192, 59, 162 * (n ? (2 - n) / 2 : Math.max(0, s.carrier.hp / 1290)), 5)
  text('F-27   /   SPECTER', W - 29, H - 53, caption, '#fff', 'right')
  text('RAILGUN    +    WINGMEN', W - 29, H - 29, digits, '#9ee7fa', 'right')
  text(String(w.score.total).padStart(6, '0'), 191, H - 49, '400 30px Anton, sans-serif')
  text('SCORE', 191, H - 26, digits, '#9ee7fa')
  if (w.finished && t > 0.37) {
    ctx.globalAlpha = Math.min(1, (t - 0.37) * 3)
    ctx.fillStyle = '#031724db'
    ctx.fillRect(W / 2 - 182, H - 109, 364, 72)
    text('MISSION COMPLETE', W / 2, H - 57, '400 38px Anton, sans-serif', '#fff', 'center')
  }
  ctx.restore()
}
let f = 0,
  tail = 0
while (tail < 1.85 && f < 540) {
  for (let k = 0; k < 2; k++) {
    if (!w.finished) pilot(w)
    else tail += STEP
    view.tick(STEP)
  }
  view.render(STEP * 2, 1, true, true, 'amber')
  overlay(tail)

  if (!ff.stdin.write(cvs.data())) await once(ff.stdin, 'drain')
  f++
}
ff.stdin.end()
const [exit] = await done
console.log({ frames: f, exit, result: w.outcome, score: w.score.total })
if (exit !== 0) process.exit(1)
