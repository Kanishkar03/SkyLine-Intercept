import { idle } from '../config/controls'
import { angle, distance, wrap } from './physics'
import type { World } from './world'
import { guns } from '../data/strike'
export function navigate(w: World) {
  if (w.arena) return { ...idle, ...w.arena.pilot(0, w, true) }
  const p = w.p
  if (w.race) {
    const gate = w.race.gate!
    const heading = angle(p, gate)
    const error = Math.abs(wrap(heading - p.a))
    const d = distance(p, gate)
    const throttle = error < 0.4 ? 0.93 : 0.42
    return {
      ...idle,
      heading,
      boost: d > 490 && error < 0.18,
      throttle: Math.sign(throttle - p.throttle),
    }
  }
  const grid = w.grid!,
    goal = grid.target(p)
  const d = distance(p, grid.core)
  const range = guns[w.gun].life * guns[w.gun].speed
  return {
    ...idle,
    heading: angle(p, goal),
    roll: grid.rings.some((r) => !r.spent && Math.abs(r.r - d) < 75),
    special: !grid.core.protected && w.support.cooldown === 0,
    fire: !!p.lock && d < range + 120,
    missile: !grid.core.protected,
    flare: w.incoming,
  }
}
