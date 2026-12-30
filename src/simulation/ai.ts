import { angle, clamp, distance, lead, mix, remember, turnBack, wrap } from './physics'
import type { Enemy, Jet } from './entities'
import data from '../data/balance.json'

export function pilot(j: Enemy, p: Jet, wing: readonly Enemy[], dt: number, wave: number) {
  remember(j)
  const spec = data.enemies[j.kind]
  const r = distance(j, p)
  const aim = lead(j, p, spec.shot)
  const bearing = angle(j, aim)
  const error = wrap(bearing - j.a)
  const ace = j.kind === 'ace'
  j.timer -= dt
  j.flash = Math.max(0, j.flash - dt)
  j.gun -= dt
  j.rocket -= dt
  if (j.timer <= 0) {
    if (j.state === 'evade' || j.state === 'break') j.state = 'intercept'
    else if (ace && r < 480 && Math.abs(wrap(angle(p, j) - p.a)) < 0.28 && j.gun > 0.2) {
      j.state = 'evade'
      j.timer = 0.68
      j.side *= -1
    } else if (r < 115) {
      j.state = 'break'
      j.timer = 0.92
    } else j.state = r < 620 ? 'attack' : 'intercept'
  }
  let desired = bearing
  if (j.state === 'patrol') desired = j.a
  if (j.state === 'intercept') desired = angle(j, p) + j.side * clamp((r - 460) / 620, 0, 0.6)
  if (j.state === 'break') desired = angle(j, p) + Math.PI + j.side * 0.52
  if (j.state === 'evade') desired = p.a + j.side * 1.52
  let sx = Math.cos(desired),
    sy = Math.sin(desired)
  for (const other of wing) {
    if (j === other || other.hp <= 0) continue
    const dx = j.x - other.x,
      dy = j.y - other.y,
      d2 = dx * dx + dy * dy
    if (d2 < 120 ** 2) {
      const push = 1.45 * (1 / Math.sqrt(d2 + 1) - 1 / 120)
      sx += dx * push
      sy += dy * push
    }
  }
  const rate = spec.turn * (j.state === 'evade' ? 1.78 : 1)
  const turn = clamp((wrap(Math.atan2(sy, sx) - j.a) * 3.3) / rate, -1, 1)
  j.bank = mix(j.bank, turn, 1 - Math.exp(-dt * 9))
  j.a = wrap(j.a + turnBack(j, j.bank * rate, dt))
  const v = spec.speed * (j.state === 'attack' ? 0.85 : 1.03) * (1 + Math.min(wave - 1, 12) * 0.012)
  j.vx = mix(j.vx, Math.cos(j.a) * v, dt * 6)
  j.vy = mix(j.vy, Math.sin(j.a) * v, dt * 6)
  j.x += j.vx * dt
  j.y += j.vy * dt
  return j.state === 'attack' && r > 90 && Math.abs(error) < (j.kind === 'heavy' ? 0.48 : 0.25)
}
