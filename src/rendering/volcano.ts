import type { Camera } from './camera'
import { glow } from './mission-layer'

type G = CanvasRenderingContext2D
// Sample the basalt texture only once. Aligned hot spots provide light and rising sparks.
export class Volcano {
  private vents?: number[]
  private plate?: HTMLCanvasElement
  private halo?: HTMLCanvasElement
  private side = 0
  private pulse: HTMLCanvasElement[] = []
  private bake(map: HTMLImageElement) {
    const tiny = document.createElement('canvas')
    tiny.width = tiny.height = 256
    const g = tiny.getContext('2d')!
    g.drawImage(map, 0, 0, 256, 256)
    this.vents = []
    try {
      const px = g.getImageData(0, 0, 256, 256).data
      for (let i = 0; i < 65536; i += 3)
        if (px[4 * i] > 188 && px[4 * i + 2] < 113 && px[4 * i] - px[4 * i + 1] > 90) this.vents.push(i)
    } catch {
      /* A restricted file origin can block pixel reads. The map remains playable. */
    }
    this.halo = document.createElement('canvas')
    this.halo.width = this.halo.height = 64
    glow(this.halo.getContext('2d')!, 32, 32, 32, '#ff570d')
    // Precompute the glow sequence at map scale. Only one small texture is
    // composited per frame, independent of the number of fissures in view.
    for (let b = 0; b < 16; b++) {
      const layer = document.createElement('canvas')
      layer.width = layer.height = 256
      const ctx = layer.getContext('2d')!
      for (const i of this.vents) {
        const x = i % 256,
          y = Math.floor(i / 256)
        ctx.globalAlpha = 0.28 + 0.19 * Math.sin((b * Math.PI) / 8 - 0.16 * x - 0.32 * y)
        ctx.drawImage(this.halo, x - 2, y - 2, 5, 5)
      }
      this.pulse.push(layer)
    }
  }
  draw(g: G, map: HTMLImageElement, c: Camera, time: number, detail: boolean, arena: boolean) {
    const w = c.extentX / c.zoom,
      h = c.extentY / c.zoom
    const x = (c.eyeX - 2000) * (arena ? 0.72 : 0.34),
      y = (c.eyeY - 2000) * (arena ? 0.72 : 0.34)
    const span = arena ? Math.max(1600, w, h) : Math.max(3360, Math.max(w, h) + 1580)
    if (!map?.complete || !map.naturalWidth) {
      g.fillStyle = '#1a1c32'
      g.fillRect(-w / 2, -h / 2, w, h)
      return
    }
    if (detail && !this.vents) this.bake(map)
    const staticView = arena && c.lens !== 'Chase'
    const width = Math.round(c.width * c.dpr),
      height = Math.round(c.height * c.dpr)
    if (
      !staticView ||
      !this.plate ||
      this.plate.width !== width ||
      this.plate.height !== height ||
      this.side !== span
    ) {
      let out = g
      if (staticView) {
        this.plate = document.createElement('canvas')
        this.plate.width = width
        this.plate.height = height
        this.side = span
        out = this.plate.getContext('2d')!
        out.translate(width / 2, height / 2)
        out.scale(width / w, height / h)
      }
      out.drawImage(map, -span / 2 - x, -span / 2 - y, span, span)
      const shade = out.createRadialGradient(0, 0, h * 0.16, 0, 0, Math.hypot(w, h) * 0.55)
      shade.addColorStop(0, '#0c0d2456')
      shade.addColorStop(0.66, '#070c2664')
      shade.addColorStop(1, '#03081ad9')
      out.fillStyle = shade
      out.fillRect(-w / 2, -h / 2, w, h)
    }
    if (staticView) {
      g.save()
      g.resetTransform()
      g.drawImage(this.plate!, 0, 0)
      g.restore()
    }
    if (!detail) return
    const vents = this.vents!
    g.save()
    g.globalCompositeOperation = 'lighter'
    g.drawImage(this.pulse[Math.floor(time * 7) % 16], -span / 2 - x, -span / 2 - y, span, span)
    g.beginPath()
    for (let i = 0; i < vents.length; i += 2) {
      const index = vents[i]
      const u = (((index % 256) + 0.5) / 256 - 0.5) * span - x,
        v = ((Math.floor(index / 256) + 0.5) / 256 - 0.5) * span - y
      if (Math.abs(u) > w / 2 + 60 || Math.abs(v) > h / 2 + 60) continue

      const f = (i * 0.316 + time * (0.32 + (i % 5) * 0.06)) % 1
      const ex = u + f * (18 + Math.sin(i + time) * 15),
        ey = v - f * 66
      g.moveTo(ex, ey)
      g.lineTo(ex - 1, ey + (1 - f) * (2 + (i % 4)))
    }
    g.globalAlpha = 0.78
    g.strokeStyle = '#ffa34e'
    g.lineWidth = 1.45
    g.stroke()
    g.restore()
  }
}
