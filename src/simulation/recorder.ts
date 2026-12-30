import type { Commands } from '../config/controls'
import { STEP } from '../core/game-loop'
import type { Mission, Airframe, Crew } from '../data/flight'
import type { Region, System, Upgrade, Paint } from '../data/operations'
import type { Gun } from '../data/strike'
import type { World } from './world'

type Loadout = {
  crew?: Crew
  second?: Airframe
  mission: Mission
  frame: Airframe
  region: Region
  system: System
  gun: Gun
  paint: Paint
}
// Normalized controls reproduce real flight independent of screen size and bindings.
export class Recording {
  readonly highlights: { frame: number; label: string }[] = []
  private last = { wave: 1, kills: 0, goals: 0, gates: 0, locked: false, pulses: 0, rounds: 0 }
  // Sample once, after each real fixed step. Playback never writes to this index.
  index(w: World) {
    if (this.clipped || !this.length) return
    const a = w.arena,
      prior = this.last
    const rounds = a ? a.seats[0].wins + a.seats[1].wins : 0
    const stage = w.wave
    const goals = a?.sport ? rounds : 0
    const gates = w.race?.cleared ?? 0
    const pulses = a?.siege?.pulses ?? 0
    const locked = !!a?.siege?.locked
    const kills = w.score.kills
    let label = ''
    if (goals > prior.goals) label = 'Goal ' + goals
    else if (rounds > prior.rounds) label = 'Round ' + rounds
    else if (w.finished) label = w.outcome === 'victory' ? 'Victory' : 'Final approach'
    else if (locked && !prior.locked) label = 'Shield locks'
    else if (!locked && prior.locked) label = 'Reactor exposed'
    else if (pulses > prior.pulses) label = 'Link burst ' + pulses
    else if (gates > prior.gates && (gates === 1 || gates === 9 || gates === 17)) label = 'Gate ' + gates
    else if (stage > prior.wave && !a?.sport && (!a || a.coop))
      label = (a?.siege || w.mission === 'storm' ? 'Stage ' : 'Wave ') + stage
    else if (kills > prior.kills && !a?.siege && (kills === 1 || kills % 5 === 0))
      label = 'Kill ' + kills
    this.last = { wave: stage, goals, kills, gates, locked, pulses, rounds }
    if (!label) return
    const frame = Math.max(
      0,
      this.length -
        (label.startsWith('Stage') || label.startsWith('Wave') || label === 'Shield locks' ? 0 : 105),
    )
    const last = this.highlights.at(-1)
    if (last && last.frame >= frame) return
    this.highlights.push({ frame, label })
  }
  private inputs: Commands[] = []
  private upgrades = new Map<number, Upgrade>()
  private static readonly limit = 60 * 60 * 15
  cursor = 0
  clipped = false
  constructor(readonly config: Loadout) {}
  get length() {
    return this.inputs.length
  }
  record(c: Commands) {
    if (this.length >= Recording.limit) {
      this.clipped = true
      return
    }
    this.inputs.push(c.second ? { ...c, second: { ...c.second } } : { ...c })
  }
  upgrade(item: Upgrade) {
    if (!this.clipped) this.upgrades.set(this.length, item)
  }
  rewind(world: World) {
    const s = this.config
    world.reset(s.frame, s.mission, s.region, s.system, s.gun, s.crew, s.second)
    this.cursor = 0
  }
  next(world: World) {
    if (this.cursor >= this.length) return false
    const item = this.upgrades.get(this.cursor)
    if (item) world.refit(item)
    world.tick(STEP, this.inputs[this.cursor++])
    return true
  }
}
