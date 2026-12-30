export const defaults = {
  left: 'KeyA',
  right: 'KeyD',
  up: 'KeyW',
  down: 'KeyS',
  fire: 'Space',
  missile: 'KeyE',
  flare: 'KeyF',
  boost: 'ShiftLeft',
  special: 'KeyQ',
  focus: 'KeyC',
  roll: 'KeyR',
}
export type Action = keyof typeof defaults
export const actions = Object.keys(defaults) as Action[]
export const labels: Record<Action, string> = {
  left: 'Turn left',
  right: 'Turn right',
  up: 'Throttle up',
  down: 'Throttle down',
  fire: 'Autocannon',
  missile: 'Fire missile',
  flare: 'Flares',
  boost: 'Afterburner',
  special: 'Special system',
  focus: 'Slow time',
  roll: 'Evasive roll',
}
export const keyName = (s: string) =>
  s
    .replace(/^Key|^Digit/, '')
    .replace('ShiftLeft', 'Shift')
    .replace('ShiftRight', 'R Shift')
    .replace('Arrow', '')
    .replace('Control', 'Ctrl ')
export type Commands = {
  second?: { heading?: number | null; turn: number; boost: boolean; roll: boolean }
  throttle: number
  turn: number
  heading: number | null
  fire: boolean
  missile: boolean
  flare: boolean
  boost: boolean
  special?: boolean
  focus?: boolean
  roll?: boolean
}
export const idle: Commands = {
  throttle: 0,
  turn: 0,
  heading: null,
  fire: false,
  missile: false,
  flare: false,
  boost: false,
  special: false,
}
