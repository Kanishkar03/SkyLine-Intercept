export type Phase = 'boot' | 'menu' | 'playing' | 'paused' | 'refit' | 'over' | 'replay'
const paths: Record<Phase, Phase[]> = {
  boot: ['menu'],
  menu: ['playing', 'replay'],
  playing: ['paused', 'over', 'refit'],
  refit: ['playing', 'menu'],
  paused: ['playing', 'menu'],
  over: ['playing', 'menu', 'replay'],
  replay: ['menu', 'playing'],
}
export class StateMachine {
  phase: Phase = 'boot'
  constructor(private change: (from: Phase, to: Phase) => void) {}
  go(next: Phase) {
    const prev = this.phase
    if (!paths[prev].includes(next)) return false
    this.phase = next
    this.change(prev, next)
    return true
  }
}
