import { focusDuration, focusRecharge, focusScale } from '../data/strike'
import { clamp } from './physics'

// Timers use simulated seconds. The bridge applies the time scale to its accumulator.
export class Focus {
  charge = 1
  active = 0
  private held = false
  get rate() {
    return this.active > 0 ? focusScale : 1
  }
  tick(dt: number, pressed: boolean) {
    const started = pressed && !this.held && this.charge === 1 && this.active <= 0
    this.held = pressed
    if (started) {
      this.charge = 0
      this.active = focusDuration
    } else if (this.active > 0) this.active = Math.max(0, this.active - dt)
    else this.charge = clamp(this.charge + dt / focusRecharge)
    return started
  }
  reward() {
    this.charge = clamp(this.charge + 0.15)
  }
}
