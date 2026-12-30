import data from './balance.json'

export const fleet = {
  specter: {
    code: 'F-27',
    name: 'Specter',
    role: 'Multirole',
    index: 0,
    brief: 'Balanced handling and fast missile locks for close encounters.',
    top: data.player.top,
    boost: data.player.boostTop,
    turn: 1,
    hull: data.player.hp,
    shield: data.player.shield,
    ammo: data.missile.ammo,
    lock: data.missile.lockTime,
    damage: data.cannon.damage,
    cooldown: 1,
  },
  kestrel: {
    code: 'XF-9',
    name: 'Kestrel',
    role: 'Interceptor',
    index: 1,
    brief: 'Tighter turns and a faster afterburner. Light armor rewards evasive flying.',
    top: 384,
    boost: 555,
    turn: 1.23,
    hull: 80,
    shield: 42,
    ammo: 3,
    lock: 0.39,
    damage: 16,
    cooldown: 1.32,
  },
  atlas: {
    code: 'A-12',
    name: 'Atlas',
    role: 'Gunship',
    index: 2,
    brief: 'Reinforced hull, heavy cannon and six missiles. Start your turns early.',
    top: 278,
    boost: 409,
    turn: 0.81,
    hull: 135,
    shield: 80,
    ammo: 6,
    lock: 0.46,
    damage: 23,
    cooldown: 0.86,
  },
} as const

export type Airframe = keyof typeof fleet
export const crewTypes = ['rookie', 'veteran', 'local'] as const
export type Crew = (typeof crewTypes)[number]
export const missions = {
  polar: {
    name: 'Polar Siege',
    type: '1–2P · Co-op raid',
    brief:
      'Destroy the orbiting shields, ion cannons and reactor in 80 seconds. Fly close together to charge twin guns and clear incoming fire. Roll through red beams.',
  },
  ball: {
    name: 'Skyball',
    type: '1–2P · Jet sport',
    brief:
      'Score in the opposite goal. First to three or ahead after 90 seconds wins. Boost into the ball or roll nearby to launch it along your nose. Ties go to sudden death.',
  },
  duel: {
    name: 'Rival Wings',
    type: '1–2P · Duel',
    brief:
      'Win two dogfights. Turn toward your rival to open fire. Roll through incoming shots and stay inside the shrinking ring.',
  },
  stand: {
    name: 'Last Stand',
    type: '1–2P · Co-op',
    brief:
      'Protect the relay through three waves. Bring down the Warden before the relay falls. Fly over a downed partner to revive them.',
  },
  blackout: {
    name: 'Blackout',
    type: 'Reactor raid',
    brief:
      'Fly through three cyan relays in any order to cut power to the Helix shield. Strike the exposed reactor and roll through its shockwaves.',
  },
  circuit: {
    name: 'Neon Circuit',
    type: 'Air race',
    brief:
      'Beat two rivals through two laps of nine gates. Cut through each gold center for extra boost. Your fastest finish returns as a ghost.',
  },
  strike: {
    name: 'Fleet Strike',
    type: 'Naval assault',
    brief:
      'Sink both destroyers to break the carrier shield. Dodge the red flak circles and finish the carrier before its fighters overwhelm you.',
  },
  storm: {
    name: 'Stormfront',
    type: 'Campaign',
    brief:
      'Trace three signals, escort a transport and take down the Valkyrie. Choose an upgrade after each crossing.',
  },
  siege: {
    name: 'Sky Siege',
    type: 'Boss duel',
    brief:
      'Take on the Valkyrie and its escorts. Break away from the red firing lane and use flares against its missiles.',
  },
  patrol: {
    name: 'Endless Patrol',
    type: 'Survival',
    brief: 'Face an Ace every third wave. Chain kills within six seconds to build your multiplier.',
  },
  hunt: {
    name: 'Ace Hunt',
    type: '3 waves',
    brief:
      'Clear two waves, then take down the Ace and its escorts. At half health, the Ace fires twin missiles.',
  },
  blitz: {
    name: 'Blitz',
    type: '90 seconds',
    brief: 'Destroy eight aircraft in 90 seconds. Earn 25 points for each second left.',
  },
} as const
export const shared = (m: Mission): m is 'polar' | 'ball' | 'stand' | 'duel' =>
  m === 'polar' || m === 'ball' || m === 'stand' || m === 'duel'
export type Mission = keyof typeof missions
export type Result = 'flying' | 'victory' | 'timeout' | 'placed' | 'destroyed' | 'lost'
export const BLITZ_TIME = 90
export const BLITZ_GOAL = 8
export const ACE_HEALTH = 410
export const frames = Object.keys(fleet) as Airframe[]
export const modes = Object.keys(missions) as Mission[]
