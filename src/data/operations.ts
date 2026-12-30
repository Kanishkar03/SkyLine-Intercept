export const regions = {
  polar: { name: 'Aurora Sound', light: 'Blue hour', weather: 'Polar winds' },
  caldera: { name: 'Cinder Basin', light: 'Twilight', weather: 'Volcanic ash' },
  city: { name: 'Nova City', light: 'Midnight', weather: 'Neon haze' },
  lagoon: { name: 'Coral Strait', light: 'Daylight', weather: 'Trade winds' },
  fjord: { name: 'North Fjord', light: 'Dusk', weather: 'Cloud banks' },
  rift: { name: 'Rift Coast', light: 'Sunset', weather: 'Ocean swell' },
  harbor: { name: 'Port Meridian', light: 'Night', weather: 'Rain' },
} as const
export type Region = keyof typeof regions
export const routes = Object.keys(regions) as Region[]
export const chapters = [
  {
    title: 'Signal trace',
    goal: 'Fly through the three cyan rings in order. The scouts will try to cut you off.',
    zone: 'lagoon',
  },
  {
    title: 'Safe passage',
    goal: 'Escort the transport for 30 seconds. Intercept the fighters diving toward it.',
    zone: 'fjord',
  },
  {
    title: 'Eye of the storm',
    goal: 'Destroy the Valkyrie. When the red firing lane stops tracking you, turn hard to escape.',
    zone: 'harbor',
  },
] as const
export const systems = {
  wing: {
    name: 'Wingmen',
    short: 'Wingmen',
    text: 'Call two drones to track and fire on nearby hostiles for 10 seconds.',
    cooldown: 26,
    duration: 10,
  },
  pulse: {
    name: 'EMP burst',
    short: 'EMP',
    text: 'Clear hostile fire and disable enemy weapons within 680 m for 5 seconds.',
    cooldown: 17,
    duration: 5,
  },
  aegis: {
    name: 'Aegis shield',
    short: 'Aegis',
    text: 'Block all damage to your jet for 4 seconds. Cover the transport by flying into enemy fire.',
    cooldown: 19,
    duration: 4,
  },
  arc: {
    name: 'Arc storm',
    short: 'Arc',
    text: 'Chain three electrical bursts through up to four enemies. Start within 650 m of a target.',
    cooldown: 21,
    duration: 2.4,
  },
} as const
export type System = keyof typeof systems
export const options = Object.keys(systems) as System[]
export const upgrades = {
  cannon: { name: 'Heavy rounds', text: 'Add 8 damage to every cannon round.' },
  seeker: { name: 'Fast lock', text: 'Lock missiles twice as fast and carry two extra missiles.' },
  reactor: { name: 'Rapid recharge', text: 'Reduce special system cooldowns by 40%.' },
  coolant: { name: 'Heat sinks', text: 'Generate 40% less cannon heat.' },
} as const
export type Upgrade = keyof typeof upgrades
export const fields = Object.keys(upgrades) as Upgrade[]
export const FORTRESS_HP = 1180
export const CARGO_HP = 156
export const ESCORT_TIME = 30
export const EMP_RADIUS = 680
export const GATE_RADIUS = 126
export const BEAM_LENGTH = 1650
export const BEAM_WIDTH = 54
export const paints = {
  amber: { name: 'Solar', color: '#ff591e', light: '#3deeff' },
  azure: { name: 'Glacier', color: '#0089ff', light: '#47ffdd' },
  violet: { name: 'Orchid', color: '#cc36fa', light: '#ffbdff' },
} as const
export type Paint = keyof typeof paints
export const colors = Object.keys(paints) as Paint[]
