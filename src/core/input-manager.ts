import { actions, type Action, type Commands } from '../config/controls'
import type { Settings } from '../persistence/profile'
import { clamp } from '../simulation/physics'

const aliases: Partial<Record<Action, string>> = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  up: 'ArrowUp',
  down: 'ArrowDown',
  boost: 'ShiftRight',
}
export class Input {
  private raw = new Set<string>()
  private keys = new Set<string>()
  private buttons = new Set<number>()
  private taps = new Set<Action>()
  private touch = new Set<Action>()
  private mx = 0
  private my = 0
  private pointing = false
  touchHeading: number | null = null
  partnerTouch = { heading: null as number | null, boost: false, roll: false }
  private padPause = false
  private padLaunch = false
  constructor(
    canvas: HTMLCanvasElement,
    private settings: () => Settings,
    private active: () => boolean,
    private pause: () => void,
  ) {
    window.addEventListener('keydown', (e) => {
      if (!this.active() || e.metaKey || e.altKey || e.ctrlKey) return
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat) this.pause()
        return
      }
      const keys = this.settings().keys
      for (const action of actions) {
        if (e.code === keys[action] || e.code === aliases[action]) {
          e.preventDefault()
          if (!e.repeat) this.taps.add(action)
          if (!e.code.startsWith('Arrow') && (action === 'left' || action === 'right'))
            this.pointing = false
        }
      }
      if (!e.repeat) this.raw.add(e.code)
      this.keys.add(e.code)
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    canvas.addEventListener('pointermove', (e) => {
      if (!this.active() || e.pointerType === 'touch') return
      this.mx = e.clientX
      this.my = e.clientY
      if (e.movementX || e.movementY) this.pointing = true
    })
    // Mouse events report the second button of a chord, e.g. right click
    // while still holding left to fire. Suppress touch compatibility clicks.
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') e.preventDefault()
    })
    canvas.addEventListener('mousedown', (e) => {
      if (!this.active()) return
      this.buttons.add(e.button)
      if (e.button === 0 || e.button === 2) this.taps.add(e.button === 0 ? 'fire' : 'missile')
      this.mx = e.clientX
      this.my = e.clientY
      this.pointing = true
    })
    window.addEventListener('mouseup', (e) => this.buttons.delete(e.button))
    window.addEventListener('pointercancel', () => this.clear())
  }
  setTouch(action: Action, on: boolean) {
    if (on) {
      this.touch.add(action)
      this.taps.add(action)
    } else this.touch.delete(action)
  }
  clear() {
    this.raw.clear()
    this.keys.clear()
    this.buttons.clear()
    this.taps.clear()
    this.touch.clear()
    this.touchHeading = null
    this.partnerTouch = { heading: null, boost: false, roll: false }
    this.pointing = false
  }
  pollPad() {
    let pad: Gamepad | undefined, partner: Gamepad | undefined
    try {
      ;[pad, partner] = Array.from(navigator.getGamepads?.() ?? []).filter(
        (g): g is Gamepad => !!g && g.mapping === 'standard',
      )
    } catch {
      return {}
    }
    const start = !!pad?.buttons[9]?.pressed
    const confirm = !!pad?.buttons[0]?.pressed
    const menu = start && !this.padPause,
      launch = confirm && !this.padLaunch
    this.padPause = start
    this.padLaunch = confirm
    return { pad, partner, menu, launch }
  }
  read(px: number, py: number, pad?: Gamepad, arena = false, partner?: Gamepad): Commands {
    const s = this.settings()
    const down = (k: Action) =>
      this.keys.has(s.keys[k]) ||
      this.keys.has(aliases[k] ?? '') ||
      this.touch.has(k) ||
      this.taps.has(k)
    const button = (i: number) => !!pad?.buttons[i]?.pressed
    const on = (code: string) => this.keys.has(code) || this.raw.has(code)
    const turn = arena
      ? Number(on('KeyD')) - Number(on('KeyA'))
      : Number(down('right')) - Number(down('left'))
    const dx = this.mx - px,
      dy = this.my - py
    const ax = pad?.axes[0] ?? 0,
      ay = pad?.axes[1] ?? 0
    let heading = this.touchHeading
    if (turn) {
      this.pointing = false
      heading = null
    } else if (Math.hypot(ax, ay) > 0.22) {
      heading = Math.atan2(s.invert ? -ay : ay, ax)
      this.pointing = false
    } else if (this.pointing && s.mouse && dx * dx + dy * dy > 22 * 22)
      heading = Math.atan2(s.invert ? -dy : dy, dx)
    const c: Commands = {
      turn,
      heading,
      throttle: clamp(Number(down('up') || button(12)) - Number(down('down') || button(13)), -1, 1),
      fire: down('fire') || this.buttons.has(0) || button(7),
      missile: down('missile') || this.buttons.has(2) || button(0),
      boost: down('boost') || button(6),
      flare: down('flare') || button(1),
      special: down('special') || button(2),
      roll: down('roll') || button(5),
      focus: down('focus') || button(3),
    }
    if (arena) {
      c.boost = on('KeyW') || this.touch.has('boost') || button(6)
      c.roll = on('KeyS') || this.touch.has('roll') || button(5)
      const turn2 = Number(on('ArrowRight')) - Number(on('ArrowLeft'))
      const bx = partner?.axes[0] ?? 0,
        by = partner?.axes[1] ?? 0
      c.second = {
        turn: turn2,
        heading:
          !turn2 && Math.hypot(bx, by) > 0.22
            ? Math.atan2(s.invert ? -by : by, bx)
            : turn2
              ? null
              : this.partnerTouch.heading,
        boost: this.partnerTouch.boost || on('ArrowUp') || !!partner?.buttons[6]?.pressed,
        roll: this.partnerTouch.roll || on('ArrowDown') || !!partner?.buttons[5]?.pressed,
      }
    }
    this.raw.clear()
    this.taps.clear()
    return c
  }
}
