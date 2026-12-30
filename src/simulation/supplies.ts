import { fleet } from '../data/flight'
import type { Player } from './entities'
import { distance, type Point } from './physics'

export type SupplyKind = 'repair' | 'overdrive' | 'reload'
export type Supply = Point & { kind: SupplyKind; ttl: number }
export const supplyNames = { repair: 'Hull repair', overdrive: 'Twin cannon', reload: 'Rearmed' }
export class Supplies {
  active: Supply[] = []
  banner = ''
  bannerTime = 0
  collected = 0
  drop(position: Point, kills: number) {
    if (kills % 2) return
    const cycle: SupplyKind[] = ['overdrive', 'repair', 'reload']
    const kind = cycle[(kills / 2 - 1) % cycle.length]
    this.active.push({ x: position.x, y: position.y, kind, ttl: 14 })
  }
  tick(p: Player, dt: number) {
    this.bannerTime = Math.max(0, this.bannerTime - dt)
    p.overdrive = Math.max(0, p.overdrive - dt)
    for (let i = this.active.length - 1; i >= 0; i--) {
      const drop = this.active[i]
      drop.ttl -= dt
      if (drop.ttl <= 0) {
        this.active.splice(i, 1)
        continue
      }
      const d = distance(drop, p)
      if (d > 135) continue
      drop.x += (p.x - drop.x) * dt * 6
      drop.y += (p.y - drop.y) * dt * 6
      if (d > 68) continue
      const spec = fleet[p.frame]
      if (drop.kind === 'repair') {
        p.hp = Math.min(spec.hull, p.hp + 25)
        p.shield = Math.min(spec.shield, p.shield + 20)
      } else if (drop.kind === 'reload') {
        p.ammo = p.capacity
        p.flare = 0
        p.fuel = 1
      } else {
        p.heat = 0
        p.jam = 0
        p.overdrive = 10
      }
      this.banner = supplyNames[drop.kind]
      this.bannerTime = 1.6
      this.collected++
      this.active.splice(i, 1)
    }
  }
}
