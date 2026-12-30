import { gunIds, type Gun } from '../data/strike'
import { routes, options, colors, type Region, type Paint, type System } from '../data/operations'
import { newLog, type Career } from './career'
import { crewTypes, type Crew, frames, modes, type Airframe, type Mission } from '../data/flight'
import { defaults, actions, type Action } from '../config/controls'
export type Settings = {
  master: number
  engine: number
  effects: number
  muted: boolean
  ghost: boolean
  fps: boolean
  shake: boolean
  detail: boolean
  mouse: boolean
  invert: boolean
  keys: Record<Action, string>
}
export type Profile = {
  system: System
  region: Region
  paint: Paint
  career: Career
  polar: number
  ball: number
  duel: number
  stand: number
  crew: Crew
  second: Airframe
  blackout: number
  circuit: number
  strike: number
  gun: Gun
  storm: number
  siege: number
  best: number
  wave: number
  settings: Settings
  frame: Airframe
  mission: Mission
  hunt: number
  blitz: number
  victories: Record<Exclude<Mission, 'patrol'>, number>
}
export const bestFor = (p: Profile) => (p.mission === 'patrol' ? p.best : p[p.mission])
export const KEY = 'skyline-intercept.v1'
export const initial = (): Profile => ({
  frame: 'specter',
  system: 'wing',
  region: 'lagoon',
  paint: 'amber',
  career: newLog(),
  polar: 0,
  ball: 0,
  duel: 0,
  stand: 0,
  crew: 'rookie',
  second: 'kestrel',
  blackout: 0,
  circuit: 0,
  strike: 0,
  gun: 'auto',
  storm: 0,
  siege: 0,
  mission: 'patrol',
  hunt: 0,
  blitz: 0,
  victories: {
    polar: 0,
    ball: 0,
    duel: 0,
    stand: 0,
    blackout: 0,
    circuit: 0,
    hunt: 0,
    blitz: 0,
    storm: 0,
    siege: 0,
    strike: 0,
  },
  best: 0,
  wave: 0,
  settings: {
    master: 0.62,
    engine: 0.46,
    effects: 0.72,
    muted: false,
    ghost: true,
    fps: false,
    detail: true,
    shake: true,
    mouse: true,
    invert: false,
    keys: { ...defaults },
  },
})
export function decode(raw: string | null): Profile {
  const out = initial()
  try {
    const data = JSON.parse(raw ?? '{}')
    for (const key of [
      'polar',
      'ball',
      'duel',
      'stand',
      'blackout',
      'circuit',
      'best',
      'wave',
      'hunt',
      'blitz',
      'storm',
      'siege',
      'strike',
    ] as const) {
      if (Number.isSafeInteger(data[key]) && data[key] > 0) out[key] = data[key]
    }
    if (crewTypes.includes(data.crew)) out.crew = data.crew
    if (frames.includes(data.second)) out.second = data.second
    if (routes.includes(data.region)) out.region = data.region
    if (options.includes(data.system)) out.system = data.system
    if (colors.includes(data.paint)) out.paint = data.paint
    for (const k of Object.keys(out.career) as (keyof Career)[]) {
      const val = data.career?.[k]
      if (Number.isSafeInteger(val) && val >= 0) out.career[k] = val
    }
    if (gunIds.includes(data.gun)) out.gun = data.gun
    if (frames.includes(data.frame)) out.frame = data.frame
    if (modes.includes(data.mission)) out.mission = data.mission
    for (const m of [
      'polar',
      'ball',
      'duel',
      'stand',
      'blackout',
      'circuit',
      'hunt',
      'blitz',
      'storm',
      'siege',
      'strike',
    ] as const) {
      const n = data.victories?.[m]
      if (Number.isSafeInteger(n) && n > 0) out.victories[m] = n
    }
    const s = data.settings
    for (const key of ['master', 'engine', 'effects'] as const) {
      if (typeof s[key] === 'number' && s[key] >= 0 && s[key] <= 1) out.settings[key] = s[key]
    }
    for (const key of ['muted', 'shake', 'mouse', 'invert', 'fps', 'detail', 'ghost'] as const) {
      if (typeof s[key] === 'boolean') out.settings[key] = s[key]
    }
    const map = { ...s.keys }
    // Old saves might already use Q. Never overwrite a player's binding.
    if (!map.special)
      map.special = ['KeyQ', 'KeyR', 'KeyZ', 'KeyG', 'KeyC', 'KeyX', 'KeyV', 'KeyB', 'KeyH'].find(
        (code) => !Object.values(map).includes(code),
      )
    if (!map.focus)
      map.focus = [
        'KeyC',
        'KeyT',
        'KeyR',
        'KeyZ',
        'KeyG',
        'KeyX',
        'KeyV',
        'KeyB',
        'KeyH',
        'KeyK',
        'KeyN',
      ].find((k) => !Object.values(map).includes(k))
    if (!map.roll)
      map.roll = [
        'KeyR',
        'KeyX',
        'KeyZ',
        'KeyV',
        'KeyG',
        'KeyY',
        'KeyB',
        'KeyT',
        'KeyJ',
        'KeyN',
        'KeyK',
        'KeyH',
      ].find((k) => !Object.values(map).includes(k))
    const bindings = actions.map((k) => map[k])
    if (
      bindings.every((v) => typeof v === 'string' && /^[A-Za-z0-9]{1,25}$/.test(v)) &&
      new Set(bindings).size === actions.length
    )
      for (const k of actions) out.settings.keys[k] = map[k]
  } catch {
    /* A corrupt or old record falls back to validated defaults. */
  }
  return out
}
export function load(): Profile {
  try {
    const stored = localStorage.getItem(KEY)
    return stored ? decode(stored) : { ...initial(), mission: 'polar' }
  } catch {
    return initial()
  }
}
export function save(profile: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile))
    return true
  } catch {
    return false
  }
}
