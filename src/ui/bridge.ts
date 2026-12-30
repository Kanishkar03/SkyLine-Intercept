import { navigate } from '../simulation/demo'
import { finish } from '../simulation/circuit'
import { loadGhost, saveGhost } from '../persistence/ghost'
import { dodgeWarning } from '../rendering/night'
import { Recording } from '../simulation/recorder'
import { type Gun } from '../data/strike'
import { STEP } from '../core/game-loop'
import { logFlight } from '../persistence/career'
import { type Region, type Upgrade, type System, type Paint, fields } from '../data/operations'
import { World } from '../simulation/world'
import { edgeDistance, speed } from '../simulation/physics'
import { Clock } from '../core/game-loop'
import { StateMachine } from '../core/state-machine'
import { Input } from '../core/input-manager'
import { Renderer } from '../rendering/canvas-renderer'
import { AudioManager } from '../audio/audio-manager'
import { fleet, type Airframe, type Mission, type Crew } from '../data/flight'
import { bestFor, load, save, type Settings } from '../persistence/profile'
import data from '../data/balance.json'

export type Panel = 'settings' | 'controls' | 'missions' | 'arena' | 'hangar' | 'career' | null
export class Game {
  private readonly world = new World()
  private readonly clock = new Clock()
  private readonly fsm = new StateMachine((from, to) => {
    this.input.clear()
    this.clock.reset()
    if (to === 'playing' && from !== 'paused' && from !== 'refit') {
      if (this.practiceFrame !== null) {
        this.restorePractice()
      } else {
        this.newTime = false
        this.view.ghost =
          this.profile.mission === 'circuit' && this.profile.settings.ghost ? this.ghost : undefined
        this.previousBest = bestFor(this.profile)
        this.hints = { bank: false, throttle: false, fire: false }
        this.earned = 0
        this.finaleStarted = null
        this.tape = new Recording(this.profile)
        this.world.reset(
          this.profile.frame,
          this.profile.mission,
          this.profile.region,
          this.profile.system,
          this.profile.gun,
          this.profile.crew,
          this.profile.second,
        )
        this.view.reset()
      }
    }
    if (to === 'playing') this.audio.unlock()
    this.audio.enable(to === 'playing')
    if (to === 'over') this.record()
    if (to === 'menu') this.panel = null
    this.fps = this.frames = this.elapsed = 0
    this.last = performance.now()
    this.notify()
  })
  private ghost = loadGhost()
  private newTime = false
  private view: Renderer
  private audio: AudioManager
  readonly input: Input
  private listeners = new Set<() => void>()
  private last = 0
  private lastHud = 0
  private fps = 0
  private frames = 0
  private elapsed = 0
  refitIndex = 0
  private padDirection = 0
  private earned = 0
  private practiceFrame: number | null = null
  private tape?: Recording
  private backup?: Recording
  private demoFlight = false
  private prevGhost?: typeof this.ghost
  private replayPaused = false
  private playbackSpeed = 1
  private playbackDebt = 0
  private previousBest = 0
  private finaleStarted: number | null = null
  private hints = { bank: false, throttle: false, fire: false }
  private profile = load()
  private panel: Panel = null
  private persisted = true
  private message = ''
  private snapshot = this.read()
  constructor(canvas: HTMLCanvasElement) {
    this.view = new Renderer(canvas, this.world)
    this.audio = new AudioManager(this.world, () => this.profile.settings)
    this.input = new Input(
      canvas,
      () => this.profile.settings,
      () => this.fsm.phase === 'playing',
      () => this.pause(),
    )
    window.addEventListener('blur', () => this.pause())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause()
    })
    document.addEventListener('fullscreenchange', () => this.notify())
    this.fsm.go('menu')
    requestAnimationFrame(this.frame)
  }
  private record() {
    const w = this.world
    if (this.practiceFrame !== null) return
    const old = this.profile
    if (w.arena && w.outcome === 'flying' && w.wave === 1 && w.arena.ready) return
    this.profile = logFlight(old, {
      ...w.score,
      seconds: w.time,
      systems: w.support.uses,
      pickups: w.supplies.collected,
      mode: w.mission,
      outcome: w.outcome,
      wave: w.wave,
      pristine: w.arena
        ? w.arena.seats[0].p.hp === fleet[w.p.frame].hull && w.arena.seats[0].respawn === 0
        : w.p.hp === fleet[w.p.frame].hull,
    })
    this.earned = this.profile.career.xp - old.career.xp
    this.persisted = save(this.profile)
    if (w.race?.complete && (!this.ghost || w.time < this.ghost.splits[finish - 1])) {
      this.newTime = true
      this.ghost = { frame: w.p.frame, trace: w.race.trace.slice(), splits: w.race.splits.slice() }
      this.persisted = saveGhost(this.ghost) && this.persisted
    }
  }
  private read() {
    const w = this.world,
      p = w.p,
      s = w.score
    const practice = this.practiceFrame !== null
    const config = practice ? this.tape!.config : this.profile
    return {
      practice,
      canPractice: !!this.tape && !w.finished && !w.op.refit,
      practiceAt: this.practiceFrame ?? 0,
      phase: this.fsm.phase,
      gun: config.gun,
      charge: w.focus.charge,
      slowed: w.focus.active,
      newTime: this.newTime,
      bestTime: this.ghost?.splits[finish - 1],
      crew: config.crew ?? this.profile.crew,
      second: config.second ?? this.profile.second,
      arena: w.arena?.snapshot(),
      race: w.race
        ? {
            place: w.race.place,
            gates: w.race.cleared,
            perfect: w.race.perfect,
            lap: w.race.splits[8],
            last: w.race.splits[w.race.cleared - 1],
            center: w.race.lastPerfect,
            split:
              w.race.cleared && this.view?.ghost
                ? w.race.splits[w.race.cleared - 1] - this.view.ghost.splits[w.race.cleared - 1]
                : undefined,
          }
        : undefined,
      grid: w.grid
        ? {
            relays: w.grid.live.length,
            hp: Math.max(0, w.grid.core.hp),
            captured: w.time - w.grid.last < 1.6,
            pulse: dodgeWarning(w),
          }
        : undefined,
      rolling: w.roll.active,
      rollTime: w.roll.cooldown,
      evaded: w.roll.perfect,
      dodges: w.roll.count,
      escorts: w.convoy?.remaining,
      carrier: w.convoy?.carrier.hp,
      breached: w.convoy && w.time - w.convoy.breachTime < 2.2,
      demoFlight: this.demoFlight,
      lens: this.view?.camera.lens ?? 'Flight',
      replayFrames: this.tape?.length ?? 0,
      replayCursor: this.tape?.cursor ?? 0,
      replayMission: this.tape?.config.mission,
      replayPaused: this.replayPaused,
      replayRate: this.playbackSpeed,
      replayClipped: this.tape?.clipped,
      highlights: this.tape?.highlights ?? [],
      fps: this.fps,
      panel: this.panel,
      settings: this.profile.settings,
      best: practice
        ? config.mission === 'patrol'
          ? this.profile.best
          : this.profile[config.mission]
        : bestFor(this.profile),
      refitIndex: this.refitIndex,
      region: this.profile.region,
      zone: w.op.region,
      system: config.system,
      paint: config.paint,
      career: this.profile.career,
      earned: this.earned,
      fitted: [...w.op.fitted],
      scanned: w.op.scanned,
      cargo: w.op.cargo?.hp,
      fortress: w.op.boss?.hp,
      tracking: w.finished ? 0 : w.op.beam.tracking,
      specialTime: w.support.remaining,
      specialCooldown: w.support.cooldown,
      records: {
        polar: this.profile.polar,
        ball: this.profile.ball,
        duel: this.profile.duel,
        stand: this.profile.stand,
        blackout: this.profile.blackout,
        circuit: this.profile.circuit,
        strike: this.profile.strike,
        storm: this.profile.storm,
        siege: this.profile.siege,
        patrol: this.profile.best,
        hunt: this.profile.hunt,
        blitz: this.profile.blitz,
      },
      victories: this.profile.victories,
      frame: config.frame,
      mission: config.mission,
      outcome: w.outcome,
      countdown: w.countdown,
      bonus: w.bonus,
      boss: w.mission === 'hunt' ? w.enemies.find((e) => e.kind === 'ace')?.hp : undefined,
      maxHull: fleet[p.frame].hull,
      maxShield: fleet[p.frame].shield,
      supply: w.supplies.bannerTime > 0 ? w.supplies.banner : '',
      overdrive: p.overdrive,
      collected: w.supplies.collected,
      recordWave: this.profile.wave,
      newRecord: !practice && s.total > this.previousBest,
      full: !!document.fullscreenElement,
      notice: this.message,
      persisted: this.persisted,
      score: s.total,
      kills: s.kills,
      combo: s.combo,
      comboTime: s.timer,
      bestCombo: s.bestCombo,
      accuracy: s.accuracy,
      wave: w.wave,
      count: w.enemies.length,
      time: w.time,
      rest: w.rest,
      waveTime: w.waveTime,
      hp: p.hp,
      shield: p.shield,
      fuel: p.fuel,
      boost: p.boosting,
      throttle: p.throttle,
      speed: Math.round(speed(p)),
      ammo: p.ammo,
      locked: p.lock === 1,
      missileCooldown: p.rocket,
      flare: p.flare,
      heat: p.heat,
      jam: p.jam,
      warning: w.finished
        ? ''
        : w.op.beam.tracking > 0 && w.op.beam.tracking <= 0.95
          ? 'Break away'
          : w.incoming
            ? 'Incoming missile'
            : edgeDistance(p) < data.world.margin
              ? 'Return to combat zone'
              : p.jam > 0
                ? 'Cannon overheated'
                : speed(p) < 91
                  ? 'Low airspeed'
                  : '',
      hints: { ...this.hints },
    }
  }
  getSnapshot = () => this.snapshot
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  private notify() {
    this.snapshot = this.read()
    this.listeners.forEach((fn) => fn())
  }
  configure = (patch: Partial<Settings>) => {
    this.profile = { ...this.profile, settings: { ...this.profile.settings, ...patch } }
    this.persisted = save(this.profile)
    this.audio.sync()
    this.notify()
  }
  choose = (
    choice:
      | { frame: Airframe; system?: System; paint?: Paint; gun?: Gun }
      | { mission: Mission; region?: Region; crew?: Crew; second?: Airframe; frame?: Airframe },
  ) => {
    if (this.fsm.phase !== 'menu') return
    this.profile = { ...this.profile, ...choice }
    this.persisted = save(this.profile)
    this.notify()
  }
  open = (panel: Panel) => {
    this.panel = panel
    this.notify()
  }
  start = () => {
    if (!this.panel) this.fsm.go('playing')
  }
  pause = () => {
    if (this.fsm.phase === 'replay') {
      this.replayPaused = true
      this.notify()
      return
    }
    if (this.fsm.phase === 'playing') this.fsm.go(this.world.finished ? 'over' : 'paused')
  }
  home = () => {
    if (this.fsm.phase === 'replay' || this.practiceFrame !== null) {
      this.view.camera.lens = 'Flight'
      if (this.demoFlight) {
        this.tape = this.backup
        this.view.ghost = this.prevGhost
        this.backup = undefined
        this.demoFlight = false
      }
    }
    if (this.fsm.phase === 'paused' || this.fsm.phase === 'refit') this.record()
    this.practiceFrame = null
    this.fsm.go('menu')
  }
  refit = (item: Upgrade) => {
    if (this.fsm.phase === 'refit' && this.world.refit(item)) {
      if (this.practiceFrame === null) this.tape?.upgrade(item)
      this.view.reset()
      this.fsm.go('playing')
    }
  }
  // Rebuild from the same deterministic input stream. Never append training
  // inputs or upgrade choices to the tape that the user is studying.
  practice = () => {
    if (this.fsm.phase !== 'replay' || !this.tape || this.world.finished || this.world.op.refit) return
    this.practiceFrame = this.tape.cursor
    this.fsm.go('playing')
  }
  private restorePractice() {
    const tape = this.tape!
    tape.rewind(this.world)
    while (tape.cursor < this.practiceFrame! && tape.next(this.world)) continue
    this.finaleStarted = null
    this.newTime = false
    this.earned = 0
    this.view.camera.lens = 'Flight'
    this.view.reset()
    this.hints = { bank: true, throttle: true, fire: true }
  }
  restart = () => {
    if (this.practiceFrame !== null && this.fsm.phase === 'paused') {
      this.restorePractice()
      this.start()
      return
    }
    if (this.fsm.phase === 'paused') this.home()
    this.start()
  }
  fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      this.message = 'Fullscreen is unavailable here. Open in a separate browser tab.'
      this.notify()
      setTimeout(() => {
        this.message = ''
        this.notify()
      }, 3600)
    }
  }
  demo = (mission: 'blackout' | 'circuit' | 'duel' | 'stand' | 'ball' | 'polar') => {
    if (this.fsm.phase !== 'menu' || this.demoFlight) return
    const p = {
      ...this.profile,
      mission,
      crew: 'rookie' as const,
      second: 'kestrel' as const,
      frame: 'specter' as const,
      system: 'arc' as const,
      gun: 'rail' as const,
    }
    const tape = new Recording(p)
    const sim = new World()
    tape.rewind(sim)
    for (let i = 0; !sim.finished && i < 60 * 165; i++) {
      const c = navigate(sim)
      tape.record(c)
      sim.tick(STEP, c)
      tape.index(sim)
    }
    this.prevGhost = this.view.ghost
    this.view.ghost = undefined
    this.backup = this.tape
    this.demoFlight = true
    this.tape = tape
    this.watch()
  }
  cycleLens = () => {
    if (this.fsm.phase !== 'replay') return
    const c = this.view.camera
    c.lens = c.lens === 'Flight' ? 'Chase' : c.lens === 'Chase' ? 'Wide' : 'Flight'
    c.reset(this.world.p)
    this.drawReplay(0)
    this.notify()
  }
  saveFrame = () => {
    if (this.fsm.phase !== 'replay') return
    this.pause()
    const canvas = document.querySelector<HTMLCanvasElement>('#flight')!
    const name = 'Skyline-' + this.world.mission + '-' + this.tape!.cursor + '.png'
    canvas.toBlob((blob) => {
      if (!blob) return
      const link = document.createElement('a')
      link.download = name
      const url = URL.createObjectURL(blob)
      link.href = url
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    })
  }
  watch = () => {
    if (!this.tape?.length || !['menu', 'over'].includes(this.fsm.phase)) return
    this.panel = null
    this.playbackSpeed = 1
    this.replayPaused = false
    this.tape.rewind(this.world)
    this.playbackDebt = 0
    this.view.reset()
    this.fsm.go('replay')
    this.drawReplay(0)
  }
  playPause = () => {
    if (this.fsm.phase !== 'replay' || !this.tape) return
    if (this.tape.cursor === this.tape.length) {
      this.seek(0)
      this.replayPaused = false
    } else this.replayPaused = !this.replayPaused
    this.notify()
  }
  rate = (speed: number) => {
    this.playbackSpeed = speed
    this.notify()
  }
  seek = (frame: number) => {
    const tape = this.tape
    if (this.fsm.phase !== 'replay' || !tape) return
    frame = Math.max(0, Math.min(tape.length, Math.floor(frame)))
    if (frame < tape.cursor) tape.rewind(this.world)
    while (tape.cursor < frame) tape.next(this.world)
    if (tape.cursor === tape.length) this.replayPaused = true
    this.view.reset()
    this.playbackDebt = 0
    this.drawReplay(0)
    this.notify()
  }
  private drawReplay(dt: number) {
    const cfg = this.profile.settings
    this.view.render(dt, 1, cfg.shake, cfg.detail, this.tape!.config.paint)
  }
  private replay(dt: number, now: number) {
    const tape = this.tape!
    if (this.replayPaused || document.hidden) return
    this.playbackDebt += dt * this.playbackSpeed
    while (this.playbackDebt >= STEP && tape.cursor < tape.length) {
      const refit = this.world.op.refit
      tape.next(this.world)
      if (refit) this.view.reset()
      this.view.tick(STEP)
      this.playbackDebt -= STEP
    }
    this.drawReplay(dt * this.playbackSpeed)
    if (tape.cursor >= tape.length) this.replayPaused = true
    if (now - this.lastHud >= 50 || this.replayPaused) {
      this.lastHud = now
      this.notify()
    }
  }
  private frame = (now: number) => {
    requestAnimationFrame(this.frame)
    const elapsed = Math.max(0, (now - this.last) / 1000)
    const dt = Math.min(0.1, elapsed)
    this.last = now
    const { pad, partner, launch, menu } = this.input.pollPad()
    if (this.fsm.phase === 'replay') {
      if (!this.replayPaused) {
        this.elapsed += elapsed
        this.frames++
        if (this.elapsed >= 0.75) {
          this.view.adapt(this.frames / this.elapsed)
          this.elapsed = this.frames = 0
        }
      }
      if (menu) this.home()
      else if (launch) this.playPause()
      else this.replay(dt, now)
      return
    }
    if (menu && this.fsm.phase === 'playing') {
      this.pause()
      return
    }
    if (this.fsm.phase === 'refit') {
      const n = fields.length - this.world.op.fitted.length
      const dir =
        pad?.buttons[15]?.pressed || pad?.buttons[13]?.pressed
          ? 1
          : pad?.buttons[14]?.pressed || pad?.buttons[12]?.pressed
            ? -1
            : 0
      if (dir && dir !== this.padDirection) {
        this.refitIndex = (this.refitIndex + n + dir) % n
        this.notify()
      }
      this.padDirection = dir
      if (launch && !document.hidden)
        this.refit(fields.filter((f) => !this.world.op.fitted.includes(f))[this.refitIndex] ?? 'cannon')
      return
    }
    if ((menu || launch) && this.fsm.phase !== 'playing' && !document.hidden) this.start()
    if (this.fsm.phase !== 'playing') return
    this.elapsed += elapsed
    this.frames++
    if (this.elapsed >= 0.75) {
      this.fps = Math.round(this.frames / this.elapsed)
      this.view.adapt(this.fps)
      this.frames = this.elapsed = 0
    }
    const w = this.world,
      cam = this.view.camera
    const alpha = this.clock.advance(dt * (w.finished ? 1 : w.focus.rate), (step) => {
      if (w.finished) {
        this.view.tick(step)
        return
      }
      if (w.op.refit) return
      const c = this.input.read(cam.screenX(w.p.x), cam.screenY(w.p.y), pad, !!w.arena, partner)
      if (c.heading !== null || c.turn) this.hints.bank = true
      if (c.throttle || c.boost) this.hints.throttle = true
      if (c.fire) this.hints.fire = true
      if (this.practiceFrame === null) this.tape?.record(c)
      w.tick(step, c)
      if (this.practiceFrame === null) this.tape?.index(w)
      this.view.tick(step)
    })
    this.view.render(
      dt,
      w.finished ? 1 : alpha,
      this.profile.settings.shake,
      this.profile.settings.detail,
      this.practiceFrame !== null ? this.tape!.config.paint : this.profile.paint,
    )
    this.audio.update()
    // Let the last impact play out without advancing combat or accumulating time.
    if (w.finished) {
      this.finaleStarted ??= now
      const duration =
        (w.op.boss || w.convoy || w.grid || w.arena) && w.outcome === 'victory'
          ? 1200
          : w.dead || w.outcome === 'victory'
            ? 540
            : 0
      if (now - this.finaleStarted >= duration) this.fsm.go('over')
      else if (now - this.lastHud >= 50) {
        this.lastHud = now
        this.notify()
      }
    } else if (w.op.refit) {
      this.refitIndex = 0
      this.fsm.go('refit')
    } else if (now - this.lastHud >= 50) {
      this.lastHud = now
      this.notify()
    }
  }
}
export type Snapshot = ReturnType<Game['getSnapshot']>
