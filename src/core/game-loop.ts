import balance from '../data/balance.json'
export const STEP = 1 / balance.world.stepHz
export class Clock {
  private debt = 0
  reset() {
    this.debt = 0
  }
  advance(elapsed: number, tick: (dt: number) => void) {
    this.debt += Math.min(Math.max(0, elapsed), STEP * 6)
    while (this.debt + 1e-10 >= STEP) {
      this.debt -= STEP
      tick(STEP)
    }
    return Math.max(0, this.debt / STEP)
  }
}
