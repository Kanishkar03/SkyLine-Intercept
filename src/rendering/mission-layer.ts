import { BEAM_LENGTH, BEAM_WIDTH, CARGO_HP, EMP_RADIUS, GATE_RADIUS } from '../data/operations'
import type { World } from '../simulation/world'
import type { Jet } from '../simulation/entities'
import { angle, clamp, distance, mix, wrap, TAU } from '../simulation/physics'
import type { Camera } from './camera'
import { disc, poly } from './aircraft'

type G = CanvasRenderingContext2D
export function glow(g: G, x: number, y: number, r: number, color: string) {
  const halo = g.createRadialGradient(x, y, 0, x, y, r)
  halo.addColorStop(0, color + 'bc')
  halo.addColorStop(0.4, color + '43')
  halo.addColorStop(1, color + '00')
  g.fillStyle = halo
  g.fillRect(x - r, y - r, r * 2, r * 2)
}
function frame(g: G, j: Jet, alpha: number) {
  g.save()
  g.translate(mix(j.px, j.x, alpha), mix(j.py, j.y, alpha))
  g.rotate(j.pa + wrap(j.a - j.pa) * alpha + Math.PI / 2)
}
function ring(g: G, x: number, y: number, r: number, color: string, width: number) {
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.strokeStyle = color
  g.lineWidth = width
  g.stroke()
}
export function objectives(g: G, w: World, alpha: number) {
  const { gate, cargo, beam, boss } = w.op
  const t = w.time
  if (gate) {
    const r = GATE_RADIUS
    g.save()
    g.translate(gate.x, gate.y)
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, r)
    fade.addColorStop(0, '#00ffff08')
    fade.addColorStop(0.81, '#2efcff13')
    fade.addColorStop(1, '#31fffb82')
    g.fillStyle = fade
    g.beginPath()
    g.arc(0, 0, r, 0, TAU)
    g.fill()
    ring(g, 0, 0, r, '#001e30b0', 7)
    ring(g, 0, 0, r, '#67fff1', 3)
    ring(g, 0, 0, r * (0.6 + (t % 1.6) / 4), '#beffff84', 1.5)
    g.fillStyle = '#041828e8'
    g.fillRect(-55, -14, 110, 28)
    g.fillStyle = '#8dfff6'
    g.textAlign = 'center'
    g.font = '700 17px "Barlow Condensed",sans-serif'
    g.fillText('SIGNAL  0' + (w.op.scanned + 1), 0, 6)
    g.rotate(-t * 0.45)
    g.setLineDash([20, 13])
    ring(g, 0, 0, r + 8, '#f2ffffaf', 2.4)
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2)
      poly(g, '#baffff', [-11, -142, 0, -134, 11, -142, 11, -147, 0, -140, -11, -147])
    }
    g.restore()
  }
  if (cargo) {
    g.save()
    g.strokeStyle = '#84ffc189'
    g.lineWidth = 2
    g.setLineDash([9, 15])
    g.lineDashOffset = t * 50
    g.beginPath()
    g.moveTo(2000, 725)
    g.lineTo(2000, cargo.y)
    g.stroke()
    g.restore()
    frame(g, cargo, alpha)
    if (cargo.flash) glow(g, 0, 0, 120, '#ff4521')
    const dark = '#07192c'
    g.lineJoin = 'round'
    for (const side of [-1, 1]) {
      g.save()
      g.scale(side, 1)
      poly(g, '#9bb9c0', [0, -23, 81, 7, 78, 18, 0, 5], dark)
      poly(g, '#e8fcff', [5, -21, 79, 7, 8, -5])
      poly(g, '#00bb97', [69, 3, 81, 7, 78, 18, 68, 16])
      for (const x of [25, 46]) {
        const y = x === 25 ? -16 : -8
        g.fillStyle = dark
        g.fillRect(x - 5, y, 10, 23)
        g.fillStyle = '#d5fff7'
        g.fillRect(x - 4, y + 4, 6, 15)
        glow(g, x, y + 24, 9, '#0fe1ff')
      }
      poly(g, '#88a9bb', [0, 36, 36, 53, 36, 60, 0, 54], dark)
      g.restore()
    }
    poly(
      g,
      '#b9cbd5',
      [0, -62, 8, -55, 11, -39, 10, 20, 4, 51, 0, 62, -4, 51, -10, 20, -11, -39, -8, -55],
      dark,
    )
    poly(g, '#fcffff', [0, -60, -7, -50, -9, 20, 0, 54])
    poly(g, dark, [-8, -40, -5, -47, 0, -50, 5, -47, 8, -40, 0, -43])
    g.fillStyle = '#009376'
    g.fillRect(-10, 3, 20, 10)
    g.fillRect(-5, -2, 10, 20)
    g.fillStyle = '#062737'
    g.fillRect(-55, -82, 110, 8)
    g.fillStyle = '#79ffbf'
    g.fillRect(-53, -80, (106 * cargo.hp) / CARGO_HP, 4)
    g.restore()
  }
  if (boss && boss.hp > 0 && (beam.tracking > 0 || beam.flash > 0)) {
    g.save()
    g.translate(boss.x, boss.y)
    g.rotate(beam.heading)
    const firing = beam.flash > 0
    const warning = beam.tracking <= 0.95
    const color = warning ? '#ff4b34' : '#ffb449'
    g.fillStyle = color + (firing ? 'cf' : warning ? '55' : '22')
    g.fillRect(0, -BEAM_WIDTH / 2, BEAM_LENGTH, BEAM_WIDTH)
    g.strokeStyle = color
    g.lineWidth = firing ? 5 : 2
    if (!warning) g.setLineDash([13, 12])
    g.strokeRect(0, -BEAM_WIDTH / 2, BEAM_LENGTH, BEAM_WIDTH)
    g.fillStyle = firing ? '#fffde1' : color
    g.fillRect(0, firing ? -11 : -1, BEAM_LENGTH, firing ? 22 : 2)
    g.restore()
  }
}

// Four-engine flying wing with an independently tracking dorsal gun.
export function drawFortress(g: G, j: Jet, w: World, alpha: number) {
  const hot = j.flash > 0
  const ink = '#060f24',
    trim = hot ? '#fff0bc' : '#eb6338'
  frame(g, j, alpha)
  g.lineJoin = 'round'
  if (hot) glow(g, 0, 0, 162, '#ff4f1b')
  for (const side of [-1, 1]) {
    g.save()
    g.scale(side, 1)
    const skin = g.createLinearGradient(0, -80, 45, 65)
    skin.addColorStop(0, '#a4b4c8')
    skin.addColorStop(0.34, '#56687d')
    skin.addColorStop(1, '#111b30')
    const wing = [0, -93, 20, -68, 44, -44, 128, 9, 137, 42, 90, 32, 64, 45, 38, 37, 17, 63, 0, 49]
    g.save()
    g.translate(6 * side, 10)
    poly(g, '#03081785', wing)
    g.restore()
    poly(g, ink, wing, ink)
    g.fillStyle = skin
    g.fill()
    poly(g, '#9aaabe', [0, -92, 19, -68, 127, 9, 128, 12, 46, -31, 20, -50])
    poly(g, '#15243b', [68, -21, 119, 12, 128, 35, 77, 21], ink)
    poly(g, trim, [79, -19, 128, 10, 136, 41, 124, 34, 116, 12])
    poly(g, '#edcbc1', [102, -4, 125, 11, 128, 19])
    poly(g, '#242a3f', [19, -56, 70, -16, 64, 43, 24, 25], ink)
    for (const x of [34, 59]) {
      const y = x === 34 ? -46 : -23
      const end = x === 34 ? 54 : 40
      g.fillStyle = ink
      g.fillRect(x - 10, y, 20, end - y)
      const grad = g.createLinearGradient(x - 9, 0, x + 9, 0)
      grad.addColorStop(0, '#1e3150')
      grad.addColorStop(0.35, '#8b9aab')
      grad.addColorStop(1, '#172138')
      g.fillStyle = grad
      g.fillRect(x - 8, y + 8, 16, end - y - 15)
      g.fillStyle = '#0a162b'
      for (let k = 0; k < 4; k++) g.fillRect(x - 6, y + 14 + k * 4, 12, 2)
      g.fillStyle = trim
      g.fillRect(x - 8, end - 18, 16, 5)
      const burn = 21 + 4 * Math.sin(w.time * 33 + x)
      glow(g, x, end, 26, '#ff530a')
      poly(g, '#ff592ab7', [x - 8, end - 3, x + 8, end - 3, x, end + burn])
      poly(g, '#fff6bd', [x - 6, end - 3, x + 6, end - 3, x, end + burn * 0.52])
    }
    poly(g, ink, [13, 7, 22, 17, 31, 60, 15, 49])
    poly(g, trim, [16, 18, 21, 26, 27, 54, 20, 42])
    for (const x of [88, 95, 102]) disc(g, x, 12, 1.8, '#ffb972')
    glow(g, 130, 28, 13, '#ff3523')
    disc(g, 130, 28, 2.3, '#fff0c9')
    g.restore()
  }
  poly(g, '#53617a', [0, -93, 17, -62, 22, 10, 0, 49, -22, 10, -17, -62], ink)
  poly(g, '#27364c', [0, -89, 17, -53, 20, 10, 0, 46])
  poly(g, ink, [0, -75, 12, -55, 8, -34, -8, -34, -12, -55])
  poly(g, trim, [0, -69, 9, -52, 6, -44, 0, -48, -6, -44, -9, -52])
  disc(g, 0, 0, 24, ink)
  ring(g, 0, 0, 20, '#a4acbe', 2)
  const b = w.op.beam
  g.rotate((b.tracking || b.flash ? b.heading : angle(j, w.p)) - j.a - Math.PI / 2)
  poly(g, '#788b9f', [0, -9, 41, -6, 41, 6, 0, 9], ink)
  g.fillStyle = ink
  g.fillRect(0, -3, 41, 6)
  disc(g, 0, 0, 15, '#2c3952')
  disc(g, 0, 0, 9, trim)
  glow(g, 0, 0, b.tracking ? 42 : 23, '#ff281a')
  disc(g, 0, 0, 5, '#ffedd4')
  g.restore()
}
export function supportFX(g: G, w: World, alpha: number) {
  const s = w.support
  if (s.shield) {
    const { x, y } = w.p
    const dome = g.createRadialGradient(x, y, 25, x, y, 65)
    dome.addColorStop(0, '#62e2ff00')
    dome.addColorStop(1, '#59ffe666')
    g.fillStyle = dome
    g.beginPath()
    g.arc(x, y, 65, 0, TAU)
    g.fill()
    ring(g, x, y, 65, '#a3ffdf', 2.5)
  }
  if (s.id === 'pulse' && s.remaining > 4.25) {
    const f = (5 - s.remaining) / 0.75
    g.save()
    g.globalAlpha = 1 - f
    ring(g, s.origin.x, s.origin.y, EMP_RADIUS * Math.sqrt(f), '#76faff', 5)
    ring(g, s.origin.x, s.origin.y, EMP_RADIUS * Math.sqrt(f) * 0.88, '#b2aaff', 2)
    g.restore()
  }
  for (const e of w.enemies) {
    if (e.disabled) {
      g.save()
      g.setLineDash([4, 6])
      g.lineDashOffset = -w.time * 80
      ring(g, e.x, e.y, e.radius + 8, '#86ffff', 2.5)
      g.restore()
    }
  }
  for (const d of s.drones) {
    frame(g, d, alpha)
    glow(g, 0, 14, 16, '#27ffff')
    poly(g, '#44e4f9', [0, -19, 6, -3, 19, 9, 18, 14, 0, 8, -18, 14, -19, 9, -6, -3], '#021126')
    poly(g, '#edffff', [0, -16, 5, 3, 0, 15, -5, 3], '#143550')
    disc(g, 0, -3, 3, '#006c84')
    g.restore()
  }
}
export function objectiveArrow(g: G, w: World, c: Camera) {
  const target = w.race?.gate ?? w.grid?.target(w.p) ?? w.op.gate ?? w.op.cargo
  if (!target) return
  const x = c.screenX(target.x),
    y = c.screenY(target.y)
  if (x > 55 && x < c.width - 55 && y > (c.width < 700 ? 148 : 92) && y < c.height - 125) return
  const bearing = angle(w.p, target)
  const r = clamp(Math.min(c.width, c.height) * 0.23, 84, 185)
  const label =
    (w.race
      ? 'GATE '
      : w.grid
        ? w.grid.core.protected
          ? 'LINK '
          : 'HELIX '
        : w.op.gate
          ? 'SIGNAL '
          : 'ESCORT ') +
    Math.round(distance(w.p, target)) +
    ' m'
  g.save()
  g.translate(
    clamp(c.screenX(w.p.x) + Math.cos(bearing) * r, 62, c.width - 62),
    clamp(c.screenY(w.p.y) + Math.sin(bearing) * r, 90, c.height - 100),
  )
  g.save()
  g.rotate(bearing)
  poly(g, '#61ffdf', [16, 0, -9, -11, -4, 0, -9, 11], '#021727')
  g.restore()
  g.fillStyle = '#051b26e6'
  g.fillRect(-53, 17, 106, 21)
  g.textAlign = 'center'
  g.fillStyle = '#95ffec'
  g.font = '700 14px "Barlow Condensed",sans-serif'
  g.fillText(label, 0, 32)
  g.restore()
}
