import { cannon } from './balance.json'
export const guns = {
  auto: {
    name: 'Vulcan',
    desc: 'Rapid fire with balanced range and heat.',
    speed: cannon.speed,
    interval: cannon.interval,
    heat: cannon.heat,
    life: cannon.life,
    mult: 1,
    count: 1,
  },
  spread: {
    name: 'Scatter',
    desc: 'Five rounds in a short, wide burst. Close the gap before firing.',
    speed: 750,
    interval: 0.188,
    heat: 0.123,
    life: 0.61,
    mult: 0.55,
    count: 5,
  },
  rail: {
    name: 'Railgun',
    desc: 'Long-range precision shots. High damage with a slower trigger.',
    speed: 1510,
    interval: 0.39,
    heat: 0.222,
    life: 0.96,
    mult: 4.5,
    count: 1,
  },
} as const
export type Gun = keyof typeof guns
export const gunIds = Object.keys(guns) as Gun[]
export const escortHull = 216
export const carrierHull = 1290
export const flakDelay = 1.18
export const flakRadius = 96
export const focusScale = 0.38
export const focusDuration = 1.14
export const focusRecharge = 16
