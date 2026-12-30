import { fleet } from '../data/flight'
import { enemy, type Enemy, type Player } from './entities'
import { angle, clamp, distance, remember, TAU } from './physics'

export const integrity = 1560
export const captureRadius = 126
export const waveSpeed = 365
export const waveRange = 1100
export const rollDuration = 0.62
export const rollCooldown = 4
// A rising edge starts one protected interval. Only a real interception refunds energy.
export class Roll {
  active = 0
  cooldown = 0
  perfect = 0
  count = 0
  private evaded = false
  private held = false
  tick(dt: number, pressed: boolean) {
    this.active = Math.max(0, this.active - dt)
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.perfect = Math.max(0, this.perfect - dt)
    const start = !this.cooldown && pressed && !this.held
    this.held = pressed
    if (start) {
      this.active = rollDuration
      this.cooldown = rollCooldown
      this.evaded = false
    }
    return start
  }
  evade(p: Player) {
    if (!this.active) return false
    if (!this.evaded) {
      p.fuel = clamp(p.fuel + 0.35)
      p.heat = 0
      p.jam = 0
      this.count++
      this.perfect = 1
      this.evaded = true
    }
    return true
  }
}
export class Blackout {
  readonly core: Enemy = {
    ...enemy(830, 'heavy', 2000, 1890, 0),
    reactor: true,
    protected: true,
    radius: 88,
    hp: integrity,
    gun: 2.5,
    vx: 0,
    vy: 0,
  }
  readonly relays = [
    { x: 2000, y: 2320, name: 'A', live: true },
    { x: 1340, y: 1550, name: 'B', live: true },
    { x: 2660, y: 1550, name: 'C', live: true },
  ]
  readonly rings: { r: number; spent: boolean }[] = []
  timer = 2.4
  private next = 7
  private serial = 840
  last = -10
  deploy(p: Player) {
    p.y = p.py = 2640
    return [this.core, enemy(831, 'scout', 1510, 1950, 0.85), enemy(832, 'scout', 2490, 1950, 2.29)]
  }
  get live() {
    return this.relays.filter((t) => t.live)
  }
  get rage() {
    return this.core.hp < integrity * 0.5
  }
  target(p: Player) {
    return this.live.sort((a, b) => distance(a, p) - distance(b, p))[0] ?? this.core
  }
  capture(p: Player, t: number) {
    for (const relay of this.relays) {
      if (!relay.live || distance(relay, p) > captureRadius) continue
      relay.live = false
      this.last = t
      p.shield = Math.min(fleet[p.frame].shield, p.shield + 20)
      p.ammo = Math.min(p.capacity, p.ammo + 1)
      p.fuel = 1
      this.core.protected = this.live.length > 0
      if (!this.core.protected) {
        this.rings.length = 0
        this.timer = 2.25
        this.core.gun = 1.35
        p.overdrive = Math.max(p.overdrive, 5)
      }
      return relay
    }
  }
  tick(
    dt: number,
    p: Player,
    enemies: Enemy[],
    fire: (a: number) => void,
    damage: (n: number) => void,
    emit: () => void,
  ) {
    const c = this.core
    remember(c)
    c.flash = Math.max(0, c.flash - dt)
    c.a += dt * (this.rage ? 1.14 : 0.62)
    const d = distance(c, p)
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const pulse = this.rings[i]
      pulse.r += dt * waveSpeed
      if (!pulse.spent && Math.abs(d - pulse.r) <= 21) {
        pulse.spent = true
        damage(16)
      }
      if (pulse.r > waveRange) this.rings.splice(i, 1)
    }
    if (c.disabled) return
    this.timer -= dt
    this.next -= dt
    c.gun -= dt
    if (this.next <= 0) {
      this.next = 9
      if (enemies.length < 4) enemies.push(enemy(this.serial++, 'scout', c.x, c.y, c.a))
    }
    if (this.timer <= 0) {
      this.timer = c.protected ? 5.2 : this.rage ? 3.65 : 4.45
      this.rings.push({ r: 88, spent: false })
      emit()
    }
    if (c.gun <= 0) {
      c.gun = c.protected ? 3.4 : this.rage ? 1.4 : 2.1
      const count = this.rage ? 14 : 10
      const phase = angle(c, p) + Math.sin(c.a) * 0.18
      for (let i = 0; i < count; i++) fire(phase + (i * TAU) / count)
    }
  }
}
