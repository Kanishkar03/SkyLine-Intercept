import { frames } from '../data/flight'
import { finish, raceLimit, type Ghost } from '../simulation/circuit'
const KEY = 'skyline.circuit.course1'
export function decodeGhost(raw: string | null): Ghost | undefined {
  try {
    if (!raw || raw.length > 50000) return
    const g = JSON.parse(raw)
    if (
      !frames.includes(g.frame) ||
      !Array.isArray(g.splits) ||
      !Array.isArray(g.trace) ||
      g.splits.length !== finish
    )
      return
    if (
      !g.splits.every(
        (x: number, i: number) =>
          Number.isFinite(x) && x > (i ? g.splits[i - 1] : 0) && x <= raceLimit + 0.01,
      )
    )
      return
    if (g.trace.length !== 3 * (1 + Math.floor(10 * g.splits[finish - 1] + 0.00001))) return
    if (!g.trace.every((x: number) => Number.isSafeInteger(x) && Math.abs(x) < 6000)) return
    return g as Ghost
  } catch {
    return
  }
}
export function loadGhost() {
  try {
    return decodeGhost(localStorage.getItem(KEY))
  } catch {
    return
  }
}
export function saveGhost(g: Ghost) {
  try {
    localStorage.setItem(KEY, JSON.stringify(g))
    return true
  } catch {
    return false
  }
}
