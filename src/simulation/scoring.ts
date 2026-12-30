import data from '../data/balance.json'
import type { Kind } from './entities'
export class Score {
  total = 0
  kills = 0
  combo = 0
  bestCombo = 0
  timer = 0
  shots = 0
  hits = 0
  get accuracy() {
    return this.shots ? Math.round((100 * this.hits) / this.shots) : 0
  }
  tick(dt: number) {
    this.timer = Math.max(0, this.timer - dt)
    if (!this.timer) this.combo = 0
  }
  kill(kind: Kind) {
    this.kills++
    this.combo = Math.min(data.combo.cap, this.combo + 1)
    this.timer = data.combo.duration
    this.bestCombo = Math.max(this.bestCombo, this.combo)
    const gain = this.combo * data.enemies[kind].points
    this.total += gain
    return gain
  }
  clear(wave: number) {
    this.total += wave * data.waves.bonus
  }
}
