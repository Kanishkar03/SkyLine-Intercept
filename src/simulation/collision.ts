import type { Jet, Shot } from './entities'
import data from '../data/balance.json'

/** First normalized contact time for two moving circles, or Infinity for a miss. */
export function impact(s: Pick<Shot, 'px' | 'py' | 'x' | 'y'>, j: Jet, radius = 1) {
  const x = s.px - j.px,
    y = s.py - j.py
  const dx = s.x - j.x - x,
    dy = s.y - j.y - y
  const c = x * x + y * y - (j.radius + radius) ** 2
  if (c <= 0) return 0
  const a = dx * dx + dy * dy,
    b = x * dx + y * dy
  if (a === 0 || b >= 0) return Infinity
  const d = b * b - a * c
  if (d < 0) return Infinity
  const t = (-b - Math.sqrt(d)) / a
  return t <= 1 ? t : Infinity
}

// Fixed partitions are reused every tick. A swept box crossing a split stays in
// its parent. Traversal visits every intersecting quadrant without duplicates.
export class Quadtree<T extends Jet> {
  private readonly nodes: Quadtree<T>[] = []
  private readonly jets: T[] = []
  private readonly mx: number
  private readonly my: number
  constructor(x = -1000, y = -1000, size = data.world.size + 2000, depth = 4) {
    const half = size / 2
    this.mx = x + half
    this.my = y + half
    if (depth > 0)
      for (let i = 0; i < 4; i++)
        this.nodes.push(new Quadtree<T>(x + (i % 2) * half, y + (i >> 1) * half, half, depth - 1))
  }
  clear() {
    this.jets.length = 0
    for (const n of this.nodes) n.clear()
  }
  insert(j: T) {
    if (this.nodes.length) {
      const left = Math.max(j.x, j.px) + j.radius < this.mx
      const top = Math.max(j.y, j.py) + j.radius < this.my
      if (
        (left || Math.min(j.x, j.px) - j.radius > this.mx) &&
        (top || Math.min(j.y, j.py) - j.radius > this.my)
      ) {
        this.nodes[(left ? 0 : 1) + (top ? 0 : 2)].insert(j)
        return
      }
    }
    this.jets.push(j)
  }
  query(x1: number, y1: number, x2: number, y2: number, out: T[]) {
    for (const jet of this.jets) out.push(jet)
    for (let i = 0; i < this.nodes.length; i++) {
      if (i % 2 ? x2 < this.mx : x1 > this.mx) continue
      if (i >= 2 ? y2 < this.my : y1 > this.my) continue
      this.nodes[i].query(x1, y1, x2, y2, out)
    }
    return out
  }
}
