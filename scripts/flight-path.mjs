import { STEP } from '../src/core/game-loop'
import { idle } from '../src/config/controls'
import { guns } from '../src/data/strike'
import { angle, distance, lead } from '../src/simulation/physics'

export function pilot(w) {
  const gun = w.gun,
    v = w.convoy
  const target =
    v.escorts.filter((j) => j.hp > 0).sort((a, b) => distance(a, w.p) - distance(b, w.p))[0] ?? v.carrier
  const heading = angle(w.p, lead(w.p, target, guns[gun].speed, 0.36))
  w.tick(STEP, {
    ...idle,
    heading,
    fire: w.p.lock > 0 && distance(w.p, target) < guns[gun].life * guns[gun].speed,
    missile: true,
    special: w.support.cooldown === 0,
    flare: w.incoming,
  })
}
