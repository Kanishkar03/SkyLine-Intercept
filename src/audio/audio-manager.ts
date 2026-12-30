import type { World } from '../simulation/world'
import type { Settings } from '../persistence/profile'
import { clamp, speed, type Point } from '../simulation/physics'

type Cue =
  | 'special'
  | 'rail'
  | 'supply'
  | 'gun'
  | 'enemy'
  | 'launch'
  | 'explosion'
  | 'hit'
  | 'alert'
  | 'flare'
  | 'lock'
  | 'clear'
export const patches: Record<Cue, [number, number, number, number, number]> = {
  // duration, start Hz, end Hz, noise ratio, gain
  special: [0.69, 1780, 92, 0.18, 0.32],
  rail: [1.3, 430, 23, 0.57, 0.66],
  supply: [0.31, 570, 1640, 0.01, 0.18],
  gun: [0.123, 245, 46, 0.65, 0.37],
  enemy: [0.19, 174, 55, 0.73, 0.24],
  launch: [0.69, 640, 73, 0.82, 0.4],
  explosion: [0.96, 92, 28, 0.81, 0.78],
  hit: [0.108, 570, 88, 0.65, 0.3],
  alert: [0.29, 980, 620, 0.04, 0.25],
  flare: [0.44, 900, 155, 0.91, 0.34],
  lock: [0.117, 850, 1270, 0, 0.18],
  clear: [0.38, 390, 810, 0.05, 0.19],
}
class SoundPool {
  private sounds = new Map<Cue, AudioBuffer>()
  private voices: { gain: GainNode; pan: StereoPannerNode; source?: AudioBufferSourceNode }[] = []
  private cursor = 0
  constructor(
    private ctx: AudioContext,
    bus: GainNode,
  ) {
    for (const name of Object.keys(patches) as Cue[]) {
      const [duration, start, end, noise, volume] = patches[name]
      const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate)
      const samples = buf.getChannelData(0)
      let phase = 0,
        wind = 0
      for (let i = 0; i < samples.length; i++) {
        const t = i / samples.length
        phase += (Math.PI * 2 * (end + (start - end) * (1 - t) ** 3)) / ctx.sampleRate
        wind = wind * 0.68 + 0.32 * (Math.random() * 2 - 1)
        samples[i] =
          ((1 - noise) * Math.sin(phase) + noise * wind * 2.4) *
          volume *
          Math.min(1, i / 80) *
          (1 - t) ** 2
      }
      this.sounds.set(name, buf)
    }
    for (let i = 0; i < 28; i++) {
      const gain = ctx.createGain(),
        pan = ctx.createStereoPanner()
      gain.connect(pan)
      pan.connect(bus)
      this.voices.push({ gain, pan })
    }
  }
  play(name: Cue, pan: number, volume: number) {
    const v = this.voices[this.cursor++ % this.voices.length]
    v.source?.stop()
    v.source?.disconnect()
    const src = (v.source = this.ctx.createBufferSource())
    src.buffer = this.sounds.get(name)!
    v.pan.pan.value = pan
    v.gain.gain.value = volume
    src.connect(v.gain)
    src.start()
  }
  stop() {
    for (const v of this.voices) {
      v.source?.stop()
      v.source?.disconnect()
      v.source = undefined
    }
  }
}
class Engine {
  private tone: OscillatorNode
  private low: GainNode
  private wind: GainNode
  private filter: BiquadFilterNode
  constructor(ctx: AudioContext, bus: GainNode) {
    this.tone = ctx.createOscillator()
    this.tone.type = 'triangle'
    this.low = ctx.createGain()
    this.low.gain.value = 0
    this.tone.connect(this.low).connect(bus)
    this.tone.start()
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource()
    source.buffer = buf
    source.loop = true
    this.filter = ctx.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.wind = ctx.createGain()
    this.wind.gain.value = 0
    source.connect(this.filter).connect(this.wind).connect(bus)
    source.start()
  }
  update(t: number, velocity: number, throttle: number, boost: boolean) {
    this.tone.frequency.setTargetAtTime(43 + velocity * 0.19 + throttle * 28, t, 0.12)
    this.low.gain.setTargetAtTime(boost ? 0.12 : 0.053, t, 0.18)
    this.wind.gain.setTargetAtTime(boost ? 0.63 : 0.19 + throttle * 0.13, t, 0.12)
    this.filter.frequency.setTargetAtTime(365 + velocity * 2.3 + (boost ? 780 : 0), t, 0.11)
  }
}
export class AudioManager {
  private ctx?: AudioContext
  private master?: GainNode
  private sfx?: GainNode
  private motor?: GainNode
  private pool?: SoundPool
  private engine?: Engine
  private playing = false
  private nextAlert = 0
  constructor(
    private w: World,
    private settings: () => Settings,
  ) {
    w.events.on('roll', (s) => this.play('flare', s))
    w.events.on('arc', (s) => this.play('rail', s))
    w.events.on('flak', (s) => this.play('explosion', s))
    w.events.on('breach', (s) => this.play('clear', s))
    w.events.on('focus', (s) => this.play('special', s))
    w.events.on('rail', (s) => this.play('rail', s))
    w.events.on('gate', (s) => this.play('supply', s))
    w.events.on('special', (s) => this.play('special', s))
    w.events.on('cannon', (s) =>
      this.play(
        s.friendly
          ? w.gun === 'rail' && Math.hypot(s.x - w.p.x, s.y - w.p.y) < 38
            ? 'rail'
            : 'gun'
          : 'enemy',
        s,
      ),
    )
    w.events.on('hit', (s) => this.play(s.friendly ? 'hit' : 'explosion', s))
    w.events.on('down', (s) => this.play('explosion', s))
    w.events.on('launch', (s) => this.play('launch', s))
    w.events.on('flare', (s) => this.play('flare', s))
    w.events.on('supply', (s) => this.play('supply', s))
    w.events.on('lock', (s) => this.play('lock', s))
    w.events.on('clear', () => this.play('clear', w.p))
  }
  unlock() {
    if (!window.AudioContext) return
    try {
      if (!this.ctx) {
        const ctx = (this.ctx = new AudioContext())
        this.master = ctx.createGain()
        this.master.gain.value = 0
        this.master.connect(ctx.destination)
        this.sfx = ctx.createGain()
        this.sfx.connect(this.master)
        this.motor = ctx.createGain()
        this.motor.connect(this.master)
        this.pool = new SoundPool(ctx, this.sfx)
        this.engine = new Engine(ctx, this.motor)
      }
      void this.ctx.resume().catch(() => {})
    } catch {
      /* Silent play is available when Web Audio is disabled. */
    }
  }
  enable(on: boolean) {
    this.playing = on
    if (!on) {
      this.pool?.stop()
      this.nextAlert = 0
    }
    this.sync()
  }
  sync() {
    if (!this.ctx) return
    const s = this.settings(),
      t = this.ctx.currentTime
    this.master?.gain.setTargetAtTime(this.playing && !s.muted ? s.master : 0, t, 0.015)
    this.motor?.gain.setTargetAtTime(s.engine, t, 0.02)
    this.sfx?.gain.setTargetAtTime(s.effects, t, 0.02)
  }
  update() {
    if (!this.ctx || !this.playing) return
    const p = this.w.p
    this.engine?.update(this.ctx.currentTime, speed(p), p.throttle, p.boosting)
    if (this.w.incoming && this.w.time >= this.nextAlert) {
      this.play('alert', p)
      this.nextAlert = this.w.time + 0.48
    }
  }
  private play(cue: Cue, p: Point) {
    if (!this.playing || this.settings().muted) return
    const dx = p.x - this.w.p.x,
      dy = p.y - this.w.p.y
    this.pool?.play(cue, clamp(dx / 610, -1, 1), 1 / (1 + Math.hypot(dx, dy) / 670))
  }
}
