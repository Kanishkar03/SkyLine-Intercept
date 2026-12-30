import { pitch, citadel } from './aurora'
import type { World } from '../simulation/world'
import type { Camera } from './camera'
import type { Sky } from './sky'
import type { Effects } from './effects'
import type { FleetRenderer } from './fleet'
import { disc, poly } from './aircraft'
import { glow } from './mission-layer'
import { clamp, TAU, mix } from '../simulation/physics'
import { halfX, halfY, coreHP, wardenHP } from '../simulation/arena'
type G = CanvasRenderingContext2D
const cyan = '#59f9ff',
  pink = '#ff76e9',
  green = '#73ffba',
  red = '#ff5a39'
function arc(g: G, x: number, y: number, r: number, c: string, b: number, f = 1) {
  g.beginPath()
  g.arc(x, y, r, -TAU / 4, TAU * (f - 0.25))
  g.lineWidth = b
  g.strokeStyle = c
  g.stroke()
}
function label(g: G, x: number, y: number, text: string, color: string) {
  g.font = '800 15px "Barlow Condensed", sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const w = Math.ceil(g.measureText(text).width / 2) + 7
  poly(g, '#020918ee', [x - w, y - 10, x + w + 3, y - 10, x + w, y + 10, x - w - 3, y + 10])
  g.fillStyle = color
  g.fillText(text, x, y)
}
function station(g: G, t: number, hp: number, flash: number) {
  const hue = hp > 90 ? green : '#ffb537'
  g.save()
  g.translate(2000, 2000)
  glow(g, 0, 0, 111, hue)
  disc(g, 0, 7, 56, '#03051391')
  disc(g, 0, 0, 51, '#060e21')
  arc(g, 0, 0, 54, '#0f1825', 8)
  arc(g, 0, 0, 54, hue, 4, hp / coreHP)
  for (let i = 0; i < 8; i++) {
    g.rotate(TAU / 8)
    poly(g, '#223354', [-19, -46, -10, -29, 11, -29, 18, -46, 10, -50, -10, -50], '#8ca0b8')
    poly(g, '#61749e', [-17, -46, -11, -34, -7, -33, -13, -46])
    poly(g, '#081423', [-8, -43, 8, -43, 6, -32, -6, -32])
    disc(g, 0, -37, 2, hue)
  }
  g.rotate(-t * 0.84)
  for (let i = 0; i < 3; i++) {
    g.rotate(TAU / 3)
    poly(g, '#b9d9df', [0, -31, 16, -19, 27, 8, 22, 1, 7, -15, -7, -21])
    disc(g, 2, -27, 2, hue)
  }
  arc(g, 0, 0, 18, hue, 2)
  glow(g, 0, 0, 36, hue)
  disc(g, 0, 0, 9 + Math.sin(5 * t) * 2, '#f8fff8')
  if (flash) disc(g, 0, 0, 50, '#fff9')
  g.restore()
}
function warden(
  g: G,
  x: number,
  y: number,
  a: number,
  t: number,
  hp: number,
  flash: number,
  gun: number,
) {
  g.save()
  g.translate(x, y)
  g.rotate(a + Math.PI / 2)
  const pulse = 0.5 + 0.5 * Math.sin(t * 7)
  for (const side of [1, -1]) {
    g.save()
    g.scale(side, 1)
    glow(g, 40, 44, 35, red)
    poly(
      g,
      '#080916',
      [0, -51, 32, -38, 96, 17, 90, 49, 61, 32, 43, 47, 31, 34, 18, 48, 0, 38],
      '#03081a',
    )
    poly(g, '#553a5a', [8, -39, 28, -38, 94, 18, 88, 41, 60, 23, 47, 37, 10, 12], '#bbb8d5')
    poly(g, '#e25a35', [40, -20, 92, 18, 89, 27, 72, 14, 55, 9])
    poly(g, '#fcb281', [41, -22, 92, 17, 67, 1])
    poly(g, '#172033', [36, -14, 64, 9, 56, 25, 39, 21])
    for (let i = 0; i < 4; i++)
      poly(g, '#ec673d', [44, i * 4, 57, i * 4 + 7, 56, i * 4 + 9, 44, i * 4 + 2])
    poly(g, '#152037', [19, -36, 32, -32, 50, 14, 42, 39, 31, 33, 16, 18], '#c89e9b')
    poly(g, '#8b96ad', [29, -28, 47, 14, 39, 30, 40, 12])
    poly(g, '#ff521d', [35, 36, 43, 38, 50, 55 + pulse * 13, 39, 47])
    poly(g, '#fff9c5', [35, 34, 43, 36, 43, 51])
    poly(g, '#626d89', [4, -56, 18, -43, 31, -5, 19, 30, 6, 44, 0, 38, 0, -57], '#dedbea')
    poly(g, '#20243b', [4, -53, 17, -39, 24, -6, 14, 29, 0, 35, 0, -41])
    glow(g, 12, -43, 15 + 15 * clamp(1 - gun), red)
    disc(g, 12, -43, 3, '#fffad5')
    g.restore()
  }
  disc(g, 0, 0, 20, '#050b1a')
  arc(g, 0, 0, 19, '#fd6527', 3)
  glow(g, 0, 0, 28, red)
  disc(g, 0, 0, 7 + 3 * pulse, '#fff2b2')
  if (flash) glow(g, 0, 0, 81, '#ffffff')
  g.restore()
  label(g, x, y - 73, 'WARDEN   ' + Math.ceil((100 * hp) / wardenHP) + '%', '#ffbe94')
}
function field(g: G) {
  g.save()
  g.translate(2000, 2000)
  const a = halfX + 40,
    b = halfY + 40
  g.beginPath()
  g.rect(-5000, -5000, 10000, 10000)
  g.rect(-a, -b, 2 * a, 2 * b)
  g.fillStyle = '#03091669'
  g.fill('evenodd')
  g.strokeStyle = '#efe6fc58'
  g.lineWidth = 1.25
  g.setLineDash([12, 7])
  g.strokeRect(-a, -b, 2 * a, 2 * b)
  g.setLineDash([])
  for (let i = 0; i < 4; i++) {
    g.save()
    g.scale(i & 1 ? 1 : -1, i & 2 ? 1 : -1)
    poly(g, '#ff9d5e', [
      a - 54,
      b,
      a - 18,
      b,
      a,
      b - 18,
      a,
      b - 54,
      a - 4,
      b - 54,
      a - 4,
      b - 21,
      a - 21,
      b - 4,
      a - 54,
      b - 4,
    ])
    g.restore()
  }
  g.restore()
}
export function arenaView(
  g: G,
  w: World,
  sky: Sky,
  fleet: FleetRenderer,
  fx: Effects,
  c: Camera,
  alpha: number,
  detail: boolean,
) {
  const arena = w.arena!,
    t = w.time
  const zoom = Math.min(c.width / 1220, c.height / 790)
  if (c.lens === 'Chase') {
    c.zoom = zoom * 1.82
    c.eyeX = w.p.x + w.p.vx * 0.45
    c.eyeY = w.p.y + w.p.vy * 0.45
  } else {
    c.zoom = zoom * (c.lens === 'Wide' ? 0.82 : 1)
    c.eyeX = c.eyeY = 2000
  }
  g.save()
  g.translate(c.width / 2, c.height / 2)
  g.scale(c.zoom, c.zoom)
  sky.arena(g, c, t, detail, !!(arena.sport || arena.siege))
  g.translate(-c.eyeX, -c.eyeY)
  if (!arena.sport) field(g)
  g.lineCap = 'round'
  if (isFinite(arena.ring)) {
    g.beginPath()
    g.rect(1250, 1410, 1500, 1180)
    g.moveTo(2000 + arena.ring, 2000)
    g.arc(2000, 2000, arena.ring, 0, TAU)
    g.fillStyle = '#ff180c34'
    g.fill('evenodd')
    arc(g, 2000, 2000, arena.ring, '#f7362580', 12)
    arc(g, 2000, 2000, arena.ring, '#ffd28c', 2.6)
  }
  if (arena.sport) pitch(g, w, alpha, detail)
  if (arena.siege) citadel(g, w, detail)
  else if (arena.coop && arena.core.hp) station(g, t, arena.core.hp, arena.core.flash)
  if (arena.crate) {
    const { x, y, repair } = arena.crate,
      hue = repair ? green : '#ffd154'
    glow(g, x, y, 48, hue)
    poly(g, '#081528', [x, y - 21, x + 21, y, x, y + 21, x - 21, y], hue)
    if (repair) {
      g.fillStyle = hue
      g.fillRect(x - 3, y - 11, 6, 22)
      g.fillRect(x - 11, y - 3, 22, 6)
    } else
      for (const d of [-4, 4])
        poly(g, hue, [x + d - 2, y + 9, x + d - 2, y - 5, x + d + 2, y - 10, x + d + 2, y + 9])
    label(g, x, y + 35, repair ? 'REPAIR' : 'TWIN GUNS', hue)
  }
  fx.draw(g, detail)
  if (!arena.siege)
    for (const e of arena.drones) {
      if (e.fortress) warden(g, e.x, e.y, e.a, t, e.hp, e.flash, e.gun)
      else {
        fleet.draw(g, e, e.kind, false, alpha, t, 'atlas', 'amber', detail)
        const h = e.kind === 'heavy' ? 115 : 56
        g.fillStyle = '#11091a'
        g.fillRect(e.x - 19, e.y - 46, 38, 6)
        g.fillStyle = red
        g.fillRect(e.x - 18, e.y - 45, (36 * e.hp) / h, 4)
      }
    }
  for (let i = 0; i < w.shots.count; i++) {
    const s = w.shots.items[i],
      x = mix(s.px, s.x, alpha),
      y = mix(s.py, s.y, alpha)
    const hue = s.friendly ? (s.target ? pink : cyan) : '#ff3f10'
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x - s.vx * 0.021, y - s.vy * 0.021)
    g.lineWidth = 11
    g.strokeStyle = hue + '66'
    g.stroke()
    g.lineWidth = 6
    g.strokeStyle = hue
    g.stroke()
    g.lineWidth = 2
    g.strokeStyle = s.friendly ? '#fff' : '#ffe066'
    g.stroke()
  }
  for (const { p, roll, respawn, immune } of [arena.seats[1], arena.seats[0]]) {
    const color = p.id ? pink : cyan,
      x = mix(p.px, p.x, alpha),
      y = mix(p.py, p.y, alpha)
    const id = p.id ? (arena.crew === 'local' ? 'P2' : 'CPU') : 'P1'
    if (respawn) {
      arc(g, x, y, 36, color, 4, respawn / 5)
      label(g, x, y, '+ ' + id + '   ' + Math.ceil(respawn), color)
      continue
    }
    if (!p.hp) continue
    glow(g, x, y, 64, color)
    if (immune || roll.active) {
      arc(g, x, y, 48, color, 2.5)
      disc(g, x, y, 47, color + '33')
    }
    const dx = Math.cos(p.a),
      dy = Math.sin(p.a)
    g.save()
    g.translate(x, y)
    g.rotate(p.a)
    poly(g, color, [53, -6, 64, 0, 53, 6, 56, 0], '#020918')
    g.restore()
    if (p.overdrive > 0) arc(g, x, y, 43, '#ffdb6b', 2, p.overdrive / 4.8)
    if (detail && p.boosting) glow(g, x - 42 * dx, y - 42 * dy, 47, color)
    fleet.draw(
      g,
      p,
      'player',
      p.boosting,
      alpha,
      t,
      p.frame,
      p.id ? 'violet' : 'azure',
      detail,
      roll.active,
    )
    const close = Math.hypot(w.p.x - arena.seats[1].p.x, w.p.y - arena.seats[1].p.y) < 108
    label(
      g,
      x,
      y + (p.id && close ? 60 : -59),
      id + (roll.perfect ? '  EVADE' : p.overdrive ? '  ×2' : ''),
      color,
    )
  }
  g.restore()
}
