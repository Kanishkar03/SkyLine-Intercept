import { paints, type Paint } from '../data/operations'
import type { Kind } from '../simulation/entities'
import type { Airframe } from '../data/flight'
import { TAU } from '../simulation/physics'
type G = CanvasRenderingContext2D
export function poly(g: G, fill: string, points: number[], line?: string) {
  g.beginPath()
  g.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1])
  g.closePath()
  g.fillStyle = fill
  g.fill()
  if (line) {
    g.strokeStyle = line
    g.lineWidth = 1.5
    g.stroke()
  }
}
export function disc(g: G, x: number, y: number, r: number, color: string) {
  g.fillStyle = color
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.fill()
}
export type Side = Kind | 'player'
export const models: Record<Kind, Airframe> = { scout: 'kestrel', heavy: 'atlas', ace: 'specter' }
export const sizes: Record<Side, number> = { player: 1.05, scout: 0.68, heavy: 0.94, ace: 0.87 }
export const plans = {
  specter: {
    wing: 36,
    tip: 11,
    engine: 6,
    tail: 33,
    outline:
      'M0 -49 Q5 -38 6 -24 L13 -20 14 -11 36 8 36 15 15 21 23 32 23 39 11 36 10 34 2 34 0 31 -2 34 -10 34 -11 36 -23 39 -23 32 -15 21 -36 15 -36 8 -14 -11 -13 -20 -6 -24 Q-5 -38 0 -49Z',
  },
  kestrel: {
    wing: 32,
    tip: 12,
    engine: 0,
    tail: 36,
    outline:
      'M0 -50 Q5 -39 6 -24 L9 -12 31 7 31 2 33 2 33 17 31 17 30 15 9 18 9 22 18 31 18 39 6 35 5 37 -5 37 -6 35 -18 39 -18 31 -9 22 -9 18 -30 15 -31 17 -33 17 -33 2 -31 2 -31 7 -9 -12 -6 -24 Q-5 -39 0 -50Z',
  },
  atlas: {
    wing: 39,
    tip: 7,
    engine: 8,
    tail: 34,
    outline:
      'M0 -46 Q6 -37 7 -23 L15 -21 15 -14 40 2 40 11 33 16 16 18 16 22 25 31 25 39 12 36 3 36 0 30 -3 36 -12 36 -25 39 -25 31 -16 22 -16 18 -33 16 -40 11 -40 2 -15 -14 -15 -21 -7 -23 Q-6 -37 0 -46Z',
  },
}
const liveries = {
  player: ['#ffffff', '#dcecf9', '#8ca9c7', '#526987', '#ff591e', '#3deeff'],
  scout: ['#ff9066', '#ff4c33', '#be2432', '#721532', '#fff6dc', '#ffc94d'],
  heavy: ['#ff6954', '#e53b36', '#77314a', '#3d283c', '#ffd38a', '#ffbc45'],
  ace: ['#fff1a6', '#ffbf34', '#ec6e15', '#9b3220', '#522339', '#ff7447'],
}
const ink = '#09192e'
// Cache vector geometry only. No image loading, atlas coordinates or intermediate bitmap.
const paths = new Map<string, Path2D>()
function shape(d: string) {
  let p = paths.get(d)
  if (!p) {
    p = new Path2D(d)
    paths.set(d, p)
  }
  return p
}

// The hangar and live game share the same local coordinates, nose upward.
export function airframeShadow(g: G, frame: Airframe) {
  g.fillStyle = '#00122460'
  g.fill(shape(plans[frame].outline))
}
export function paintAirframe(g: G, frame: Airframe, side: Side = 'player', paint: Paint = 'amber') {
  const plan = plans[frame]
  const [sun, base, shadow, panel, mark, glass] = liveries[side]
  const stripe = side === 'player' ? paints[paint].color : mark
  const light = side === 'player' ? paints[paint].light : glass
  const single = frame === 'kestrel',
    heavy = frame === 'atlas'
  const contour = shape(plan.outline)
  function surface(color: string, d: string) {
    g.fillStyle = color
    g.fill(shape(d))
  }
  g.save()
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
  g.lineJoin = 'round'
  g.save()
  g.translate(1.8, 3.5)
  g.fillStyle = '#03122270'
  g.fill(contour)
  g.restore()
  g.strokeStyle = ink
  g.lineWidth = 4.6
  g.stroke(contour)
  g.fillStyle = base
  g.fill(contour)
  g.strokeStyle = sun
  g.lineWidth = 1.15
  g.stroke(contour)
  for (const sign of [-1, 1]) {
    g.save()
    g.scale(sign, 1)
    const wing = sign < 0 ? sun : base
    if (single) {
      surface(wing, 'M6 -21 L9 -11 31 8 30 14 7 16Z')
      surface(shadow, 'M8 11 L30 13 9 18Z M6 19 L18 36 7 33Z')
      surface(panel, 'M9 -9 L23 4 10 0Z M30 7 L32 2 32 17 30 15Z')
      surface(stripe, 'M25 3 L30 7 30 15 25 15Z M10 24 L17 31 17 34 10 30Z')
      surface(ink, 'M5 -12 L8 -6 9 16 5 27Z')
    } else if (heavy) {
      surface(wing, 'M13 -14 L39 2 39 10 32 14 12 15Z')
      surface(shadow, 'M12 10 L38 11 32 16 15 18Z M15 23 L24 32 24 38 10 35Z')
      surface(panel, 'M16 -10 L37 2 16 -4Z M19 2 L26 5 25 15 18 16Z')
      surface(stripe, 'M32 -2 L39 2 39 10 33 15 33 5Z M15 25 L24 32 24 35 16 30Z')
      surface(ink, 'M21 -5 L23 -1 23 15 21 18 20 13 20 -1Z')
      surface(sun, 'M21 -4 L22 0 22 11 21 13Z')
    } else {
      surface(wing, 'M8 -16 L35 8 35 14 13 19Z M8 16 L22 32 22 38 10 35Z')
      surface(shadow, 'M12 11 L35 13 14 21Z M13 -8 L32 7 13 2Z M10 21 L22 37 11 35Z')
      surface(panel, 'M15 14 L30 14 16 18Z M10 0 L20 6 13 11Z')
      surface(stripe, 'M28 2 L35 8 35 15 30 16Z M12 22 L22 32 22 35 12 28Z')
    }
    if (!single) {
      // Intake ramps, engine housings, exhaust petals and swept vertical fins.
      g.save()
      g.translate(plan.engine - 6, plan.tail - 33)
      surface(ink, 'M3 -16 L12 -20 13 -12 11 23 10 34 2 34 1 21Z')
      surface(panel, 'M3 -11 L12 -15 11 21 9 28 3 28Z')
      surface(shadow, 'M4 -10 L11 -14 9 22 4 24Z')
      surface(wing, 'M4 -10 L8 -12 6 20 4 22Z')
      surface(ink, 'M10 2 L13 6 16 30 10 25Z')
      surface(base, 'M11 4 L12 7 15 28 11 23Z')
      surface(stripe, 'M11 14 L13 17 15 27 11 22Z')
      surface('#526176', 'M2 27 H10 L9 32 H3Z')
      surface(light, 'M2 32 H10 V34 H2Z')
      g.restore()
    }
    if (side === 'player') disc(g, plan.wing, plan.tip, 1.5, sign < 0 ? '#ff5144' : '#48ffbc')
    g.restore()
  }
  if (single) {
    surface(ink, 'M-6 22 H6 L5 37 H-5Z')
    surface('#708199', 'M-5 27 H5 L4 34 H-4Z')
    surface(light, 'M-5 35 H5 V37 H-5Z')
  }
  // Longitudinal highlights and a recessed glass canopy.
  surface(shadow, 'M0 -45 Q6 -31 6 -15 L4 11 0 30 -4 11 -6 -15 Q-6 -31 0 -45Z')
  surface(sun, 'M0 -46 Q-6 -31 -5 -16 L-3 10 0 27 2 -21Z')
  surface(base, 'M0 -40 L4 -24 3 -4 0 20Z')
  surface(ink, 'M0 -34 Q6 -29 4 -15 L0 -7 -4 -15 Q-6 -29 0 -34Z')
  surface('#275373', 'M0 -32 Q5 -27 3 -17 L0 -13 -3 -17 Q-4 -26 0 -32Z')
  surface(light, 'M0 -32 Q-4 -26 -2 -18 L0 -15 2 -25Z')
  surface('#fff', 'M0 -30 L-2 -23 -1 -19 0 -25Z')
  // Metal facets catch a long highlight running down the spine.
  // Fine panel seams, wing spars and the two intake grilles.
  for (const side of [-1, 1]) {
    g.save()
    g.scale(side, 1)
    g.strokeStyle = '#102f526e'
    g.lineWidth = 0.65
    g.beginPath()
    g.moveTo(11, -4)
    g.lineTo(25, 7)
    g.lineTo(11, 6)
    g.lineTo(11, 11)
    g.stroke()
    for (let i = 0; i < 5; i++) {
      g.fillStyle = '#1f3446b5'
      g.fillRect(7, -4 + i * 1.7, 3.4, 0.86)
    }
    g.fillStyle = '#fdfeffd9'
    g.fillRect(12, 7, 5, 0.7)
    g.restore()
  }
  const sheen = g.createLinearGradient(-25, -22, 23, 18)
  sheen.addColorStop(0, '#031d4808')
  sheen.addColorStop(0.37, '#fffbd93b')
  sheen.addColorStop(0.55, '#3760900e')
  sheen.addColorStop(1, '#06113c56')
  g.fillStyle = sheen
  g.fill(contour)
  surface(panel, 'M-2 -4 H2 L1 14 H-1Z')
  surface(stripe, single ? 'M0 -2 L2 14 0 29 -2 14Z' : 'M-2 -6 H2 L0 4Z')
  g.restore()
}
