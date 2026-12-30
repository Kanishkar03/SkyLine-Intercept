import data from '../data/balance.json'
import type { Kind, Player } from './entities'
import { enemy } from './entities'
import { clamp, TAU } from './physics'

export function squadron(wave: number) {
  const cfg = data.waves
  const kinds: Kind[] = Array(
    Math.min(cfg.scoutCap, cfg.initialScouts + Math.floor((wave - 1) * 0.72)),
  ).fill('scout')
  for (let h = 0; h < Math.min(cfg.heavyCap, Math.floor(wave / 2)); h++) kinds.push('heavy')
  if (wave % cfg.aceEvery === 0) kinds.push('ace')
  return kinds
}
export function spawn(wave: number, p: Player) {
  const kinds = squadron(wave)
  return kinds.map((kind, i) => {
    let a =
      p.a +
      (i % 2 ? 1 : -1) * (wave === 1 ? 0.26 : 0.42) +
      (Math.floor(i / 2) * TAU) / Math.ceil(kinds.length / 2)
    const range = wave === 1 ? 610 + i * 95 : 790 + (i % 4) * 83
    let x = p.x + range * Math.cos(a),
      y = p.y + range * Math.sin(a)
    const max = data.world.size - 170
    if (x < 170 || x > max) x = p.x - range * Math.cos(a)
    if (y < 170 || y > max) y = p.y - range * Math.sin(a)
    x = clamp(x, 170, max)
    y = clamp(y, 170, max)
    a = Math.atan2(p.y - y, p.x - x)
    return enemy(wave * 100 + i + 1, kind, x, y, a + (i % 2 ? 0.22 : -0.22))
  })
}
