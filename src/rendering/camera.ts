import { clamp, mix } from '../simulation/physics'
import type { Player } from '../simulation/entities'
export type Lens = 'Flight' | 'Chase' | 'Wide'
export class Camera {
  lens: Lens = 'Flight'
  get extentX() {
    return this.lens === 'Chase' ? Math.hypot(this.width, this.height) : this.width
  }
  get extentY() {
    return this.lens === 'Chase' ? Math.hypot(this.width, this.height) : this.height
  }
  get factor() {
    return this.lens === 'Chase' ? 1.46 : this.lens === 'Wide' ? 0.78 : 1
  }
  x = 0
  y = 0
  vx = 0
  vy = 0
  zoom = 1
  trauma = 0
  width = 1
  height = 1
  dpr = 1
  eyeX = 0
  eyeY = 0
  get base() {
    return clamp(Math.min(this.width / 1240, this.height / 790), 0.58, 1.55)
  }
  reset(p: Player) {
    this.eyeX = this.x = p.x + p.vx * 0.38
    this.eyeY = this.y = p.y + p.vy * 0.38
    this.vx = this.vy = this.trauma = 0
    this.zoom = this.base * this.factor
  }
  update(p: Player, dt: number, shake: boolean) {
    // Critically damped spring. Short substeps keep the response stable on slow frames.
    for (let time = dt; time > 0; time -= 1 / 120) {
      const h = Math.min(time, 1 / 120)
      this.vx += ((p.x + p.vx * 0.52 - this.x) * 169 - this.vx * 26) * h
      this.vy += ((p.y + p.vy * 0.52 - this.y) * 169 - this.vy * 26) * h
      this.x += this.vx * h
      this.y += this.vy * h
    }
    this.zoom = mix(this.zoom, this.base * this.factor * (p.boosting ? 0.86 : 1), 1 - Math.exp(-dt * 4))
    this.trauma = Math.max(0, this.trauma - dt * 2.3)
    const amount = shake ? this.trauma ** 2 * 17 : 0
    this.eyeX = this.x + (Math.random() - 0.5) * amount
    this.eyeY = this.y + (Math.random() - 0.5) * amount
  }
  screenX(x: number) {
    return (x - this.eyeX) * this.zoom + this.width / 2
  }
  screenY(y: number) {
    return (y - this.eyeY) * this.zoom + this.height / 2
  }
}
