import { createCanvas, GlobalFonts, Path2D, loadImage } from '@napi-rs/canvas'
import { existsSync } from 'node:fs'
import { World } from '../src/simulation/world'
import { STEP } from '../src/core/game-loop'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
const terrain = await loadImage('public/caldera.webp')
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
import { navigate } from '../src/simulation/demo'
import { patches } from '../src/audio/audio-manager'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { coreHP } from '../src/simulation/arena'
const view = new Renderer(cvs, w)
const output = process.env.SKY_MOVIE ?? 'Skyline-Intercept-Arena.mp4'
if (existsSync(output)) throw Error('Choose a fresh output via SKY_MOVIE')
const dir = mkdtempSync(join(tmpdir(), 'sky-night-'))
const audio = join(dir, 'fx.f32')
const video = join(dir, 'game.mp4')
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
    '19',
    '-preset',
    'veryfast',
    video,
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] },
)
const done = once(ff, 'close')
let frame = 0,
  sample = 0,
  seed = 4713,
  wind = 0,
  phase = 0
const rate = 48000,
  samples = new Float32Array(30 * rate)
const noise = () => (2 * (seed = (seed * 16807) % 2147483647)) / 2147483647 - 1
function sound(name, volume = 1) {
  const [duration, from, to, mix, level] = patches[name]
  let a = 0,
    air = 0
  for (let i = 0; i < duration * rate; i++) {
    const t = i / (duration * rate)
    a += (Math.PI * 2 * (to + (from - to) * (1 - t) ** 3)) / rate
    air = 0.68 * air + 0.32 * noise()
    samples[sample + i] +=
      volume * ((1 - mix) * Math.sin(a) + mix * air * 2.4) * level * Math.min(1, i / 80) * (1 - t) ** 2
  }
}
for (const [key, sfx] of Object.entries({
  gate: 'supply',
  breach: 'clear',
  down: 'explosion',
  launch: 'launch',
  lock: 'lock',
  roll: 'flare',
  arc: 'rail',
  hit: 'hit',
  rail: 'rail',
}))
  w.events.on(key, () => sound(sfx, 0.62))
w.events.on('cannon', (e) => sound(e.friendly ? 'gun' : 'enemy', e.friendly ? 0.41 : 0.12))
function engine() {
  const v = Math.hypot(w.p.vx, w.p.vy)
  for (let i = 0; i < 800; i++) {
    const h = w.p.boosting ? 0.27 : 0.14
    wind = wind * (1 - h) + noise() * h
    phase += (Math.PI * 2 * (53 + v * 0.19)) / rate
    samples[sample++] += wind * (w.p.boosting ? 0.3 : 0.17) + Math.sin(phase) * 0.04
  }
}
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
  const a = w.arena
  text((a.coop ? 'LAST STAND' : 'RIVAL WINGS') + '   /   CINDER BASIN', 44, 78, digits, '#72f5ff')
  text((a.coop ? 'WAVE  ' : 'ROUND  ') + '0' + w.wave + ' / 03', W - 30, 49, caption, '#ffc276', 'right')
  text(
    a.coop ? 'RELAY   ' + Math.ceil((100 * a.core.hp) / coreHP) + '%' : 'FIRST TO TWO',
    W - 30,
    76,
    digits,
    '#fff',
    'right',
  )
  for (const [i, s] of a.seats.entries()) {
    const color = i ? '#ff8aee' : '#65f9ff'
    const x = i ? W - 275 : 28
    text(i ? 'CPU    /    KESTREL' : 'P1    /    SPECTER', x, H - 50, caption, color)
    text(Math.ceil(s.p.hp) + ' HP', x + 245, H - 51, digits, '#fff', 'right')
    ctx.fillStyle = '#bcd9fa50'
    ctx.fillRect(x, H - 38, 245, 5)
    ctx.fillStyle = color
    ctx.fillRect(x, H - 38, (245 * s.p.hp) / (i ? 80 : 100), 5)
  }
  const status = w.finished
    ? a.coop
      ? 'RELAY SECURED'
      : 'MATCH OVER'
    : a.rest
      ? a.coop
        ? 'WAVE CLEARED'
        : 'ROUND OVER'
      : a.coop
        ? w.wave === 3
          ? 'DESTROY THE WARDEN'
          : 'DEFEND THE RELAY'
        : 'ONE ON ONE'
  text(status, W / 2, H - 40, '400 26px Anton, sans-serif', '#fff', 'center')
  ctx.restore()
}
for (const mode of ['duel', 'stand']) {
  w.reset('specter', mode, 'caldera', 'arc', 'auto', 'rookie', 'kestrel')
  view.reset()
  const start = frame
  let tail = 0
  while (tail < 1.4 && frame - start < (mode === 'duel' ? 225 : 556)) {
    const grab =
      mode === 'duel'
        ? w.time > 2.15
        : w.time > 2.2 && (w.time < 5.2 || (w.wave === 3 && w.arena.ready <= 0.4))
    for (let i = 0; i < 2; i++) {
      if (!w.finished) w.tick(STEP, navigate(w))
      else tail += STEP
      view.tick(STEP)
      if (grab) engine()
    }
    if (!grab) continue
    view.render(2 * STEP, 1, false, true, 'amber')
    overlay(tail)
    if (!ff.stdin.write(cvs.data())) await once(ff.stdin, 'drain')
    frame++
  }
  console.log(mode, frame, w.time, w.outcome)
}
ff.stdin.end()
if ((await done)[0] !== 0) throw Error('encode failed')
for (let i = 0; i < sample; i++)
  samples[i] = Math.tanh(samples[i]) * Math.min(1, (sample - i) / 18000, i / 3600)
writeFileSync(audio, new Uint8Array(samples.buffer, 0, sample * 4))
const result = spawnSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-i',
    video,
    '-f',
    'f32le',
    '-ar',
    String(rate),
    '-ac',
    '1',
    '-i',
    audio,
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '132k',
    '-movflags',
    '+faststart',
    output,
  ],
  { stdio: 'inherit' },
)
if (result.status) throw Error('mux failed')
rmSync(dir, { recursive: true })
