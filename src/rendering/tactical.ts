import type { World } from '../simulation/world'
import type { Camera } from './camera'
import { TAU, clamp, type Point } from '../simulation/physics'
import { disc, poly } from './aircraft'
import type { SupplyKind } from '../simulation/supplies'

type G = CanvasRenderingContext2D
const coarse = matchMedia('(pointer:coarse)')
const colors: Record<SupplyKind, string> = { repair: '#63ffba', overdrive: '#d7a6ff', reload: '#75d9ff' }
export function supplyMarkers(g: G, w: World) {
  for (const drop of w.supplies.active) {
    const color = colors[drop.kind]
    g.save()
    g.translate(drop.x, drop.y)
    const k = 1 + Math.cos(w.time * 5) * 0.07
    g.scale(k, k)
    g.globalAlpha = clamp(drop.ttl)
    disc(g, 0, 0, 26, '#071926ca')
    g.strokeStyle = color
    g.lineWidth = 2.6
    g.beginPath()
    g.arc(0, 0, 26, -Math.PI / 2, (TAU * drop.ttl) / 14 - Math.PI / 2)
    g.stroke()
    g.fillStyle = color
    if (drop.kind === 'repair') {
      g.fillRect(-3, -11, 6, 22)
      g.fillRect(-11, -3, 22, 6)
    } else if (drop.kind === 'overdrive') {
      poly(g, color, [-2, -14, -10, 2, -1, 2, -4, 15, 11, -3, 2, -3, 6, -14])
    } else {
      for (let i = -1; i <= 1; i++)
        poly(g, color, [i * 7 - 2, 9, i * 7 - 2, -4, i * 7, -10, i * 7 + 2, -4, i * 7 + 2, 9])
    }
    g.restore()
  }
}
export function scope(g: G, c: Camera, w: World) {
  if (c.width < 970 || c.height < 540 || coarse.matches) return
  const r = clamp(c.width * 0.055, 56, 92)
  const pad = c.width * 0.022
  g.save()
  g.translate(r + pad, c.height - r - pad)
  disc(g, 0, 0, r, '#041522b9')
  g.strokeStyle = '#c4faff36'
  g.lineWidth = 1
  for (const radius of [r * 0.33, r * 0.67, r]) {
    g.beginPath()
    g.arc(0, 0, radius, 0, TAU)
    g.stroke()
  }
  for (let i = 0; i < 36; i++) {
    g.rotate(TAU / 36)
    g.beginPath()
    g.moveTo(0, r)
    g.lineTo(0, i % 9 === 0 ? 9 : r - 3)
    g.stroke()
  }
  g.save()
  g.rotate(w.p.a)
  g.fillStyle = '#63e4ff16'
  g.beginPath()
  g.moveTo(0, 0)
  g.arc(0, 0, r, -0.7, 0.7)
  g.fill()
  poly(g, '#a7f7ff', [8, 0, -6, -5, -3, 0, -6, 5])
  g.restore()
  const radar = (item: Point, color: string, size: number) => {
    const x = item.x - w.p.x,
      y = item.y - w.p.y,
      scale = (r - 4) / Math.max(1360, Math.hypot(x, y))
    disc(g, x * scale, y * scale, size, color)
  }
  for (const e of w.enemies)
    radar(
      e,
      e.protected
        ? '#7bf6ff'
        : e.ship
          ? '#ff9d49'
          : e.fortress
            ? '#ff3957'
            : e.kind === 'ace'
              ? '#ffbd3d'
              : '#ff6b52',
      e.fortress || e.ship ? 6.5 : e.kind === 'scout' ? 3 : 4.5,
    )
  if (w.grid) for (const relay of w.grid.live) radar(relay, '#61ffce', 5.5)
  if (w.op.gate) radar(w.op.gate, '#6dffed', 5)
  if (w.op.cargo) radar(w.op.cargo, '#92ffb0', 5)
  for (const d of w.support.drones) radar(d, '#40ecff', 2.5)
  for (const d of w.supplies.active) radar(d, colors[d.kind], 3)
  for (let i = 0; i < w.shots.count; i++) {
    const s = w.shots.items[i]
    if (!s.friendly && s.homing) radar(s, '#fff8bd', 2.2)
  }
  g.rotate(w.time * 1.7)
  g.strokeStyle = '#90eaff7a'
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(r, 0)
  g.stroke()
  g.restore()
}
