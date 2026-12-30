import type { Profile } from './profile'
import type { Mission, Result } from '../data/flight'

export const ranks = [
  ['Cadet', 0],
  ['Pilot', 500],
  ['Lieutenant', 2000],
  ['Captain', 5000],
  ['Major', 10000],
  ['Commander', 20000],
  ['Air Marshal', 40000],
] as const
export const rankFor = (xp: number) =>
  ranks.reduce((idx, [, threshold], i) => (xp >= threshold ? i : idx), 0)
export const newLog = () => ({
  xp: 0,
  sorties: 0,
  kills: 0,
  seconds: 0,
  combo: 0,
  systems: 0,
  pickups: 0,
  perfect: 0,
})
export type Career = ReturnType<typeof newLog>
export function awards(log: Career, wins: Profile['victories']) {
  return [
    ['First contact', 'Shoot down a hostile', log.kills >= 1],
    ['Formation leader', 'Use special systems 10 times', log.systems >= 10],
    ['Hot streak', 'Chain four kills', log.combo >= 4],
    ['Clean flight', 'Win with a full hull', log.perfect >= 1],
    ['Storm rider', 'Complete Stormfront', wins.storm >= 1],
    [
      'Grand tour',
      'Win Stormfront, Sky Siege, Ace Hunt and Blitz',
      !!(wins.storm && wins.siege && wins.hunt && wins.blitz),
    ],
    ['Fleet breaker', 'Destroy the carrier', wins.strike > 0],
    ['Grid breaker', 'Destroy Helix in Blackout', wins.blackout > 0],
    ['Pole position', 'Finish Neon Circuit in first place', wins.circuit > 0],
    ['Ring master', 'Win Rival Wings as P1', wins.duel > 0],
    ['Last line', 'Defend the relay in Last Stand', wins.stand > 0],
    ['Icebreaker', 'Destroy Borealis in Polar Siege', wins.polar > 0],
    ['Golden wing', 'Win Skyball as P1', wins.ball > 0],
    ['Sea wolf', 'Win Fleet Strike five times', wins.strike >= 5],
  ] as const
}
type Flight = {
  total: number
  kills: number
  bestCombo: number
  seconds: number
  systems: number
  pickups: number
  mode: Mission
  outcome: Result
  wave: number
  pristine: boolean
}
export function logFlight(p: Profile, f: Flight): Profile {
  const won = f.outcome === 'victory'
  const xp = Math.floor(f.total / 10) + (won ? 250 : 0)
  const prev = p.career
  const next = {
    ...p,
    career: {
      xp: prev.xp + xp,
      sorties: prev.sorties + 1,
      kills: prev.kills + f.kills,
      seconds: prev.seconds + Math.floor(f.seconds),
      combo: Math.max(prev.combo, f.bestCombo),
      systems: prev.systems + f.systems,
      pickups: prev.pickups + f.pickups,
      perfect: prev.perfect + Number(won && f.pristine),
    },
  }
  if (f.mode === 'patrol') {
    next.best = Math.max(next.best, f.total)
    next.wave = Math.max(next.wave, f.wave)
  } else {
    next[f.mode] = Math.max(next[f.mode], f.total)
    if (won) next.victories = { ...p.victories, [f.mode]: p.victories[f.mode] + 1 }
  }
  return next
}
