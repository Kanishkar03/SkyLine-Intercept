import {
  chapters,
  regions,
  routes,
  paints,
  colors,
  systems,
  options,
  type Paint,
  type System,
} from '../data/operations'
import { guns, gunIds, type Gun } from '../data/strike'
import { paintAirframe } from '../rendering/aircraft'
import { useEffect, useRef, useState } from 'react'
import {
  Snowflake,
  CircleDot,
  Swords,
  ShieldHalf,
  Orbit,
  Flag,
  Zap,
  Video,
  Check,
  Crosshair,
  Timer,
  Infinity as Endless,
  ScanLine,
  Warehouse,
  Plane,
  Trophy,
  ShieldCheck,
  RadioTower,
  PlaneTakeoff,
  Route,
  Skull,
  Ship,
  MapPin,
} from 'lucide-react'
import { fleet, frames, missions, shared, modes, type Airframe, type Mission } from '../data/flight'
import { timecode } from '../simulation/circuit'
import { keyName } from '../config/controls'
import type { Game, Snapshot } from './bridge'

type Props = { game: Game; s: Snapshot }
const missionIcons = {
  polar: Snowflake,
  ball: CircleDot,
  duel: Swords,
  stand: ShieldHalf,
  blackout: Orbit,
  circuit: Flag,
  strike: Ship,
  storm: Route,
  siege: Skull,
  patrol: Endless,
  blitz: Timer,
  hunt: Crosshair,
}
export function FlightDeck({ game, s }: Props) {
  const jet = fleet[s.frame]
  return (
    <>
      <div className="menu-art" aria-hidden="true">
        {frames.map((f) => (
          <div key={f} className={'scene ' + f + (f === s.frame ? ' selected' : '')} />
        ))}
      </div>
      <section className="identity">
        <button
          className="airframe-name"
          onClick={() => game.open('hangar')}
          title="View aircraft specifications"
        >
          <span>
            {jet.role} <span className="track-number">0{jet.index + 1} / 03</span>
          </span>
          <strong>
            {jet.code} {jet.name}
          </strong>
        </button>
        <div className="jet-switch" aria-label="Select aircraft">
          {frames.map((f) => (
            <button
              key={f}
              onClick={(event) => {
                game.choose({ frame: f })
                // Release pointer focus so Enter launches. Keep keyboard focus for tab navigation.
                if (event.detail > 0) event.currentTarget.blur()
              }}
              aria-pressed={s.frame === f}
              title={fleet[f].name}
              aria-label={'Select ' + fleet[f].name}
            >
              <i />
            </button>
          ))}
        </div>
      </section>
    </>
  )
}
export function DeckActions({ game }: { game: Game }) {
  return (
    <div className="options">
      <button onClick={() => game.open('missions')}>
        <ScanLine />
        Missions
      </button>
      <button onClick={() => game.open('hangar')}>
        <Warehouse />
        Hangar
      </button>
    </div>
  )
}
function JetImage({ id, paint }: { id: Airframe; paint: Paint }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = ref.current!,
      g = el.getContext('2d')!
    g.resetTransform()
    g.clearRect(0, 0, el.width, el.height)
    const scale = id === 'atlas' ? 3.15 : 3.5
    g.setTransform(scale, 0, 0, scale, 140, 215)
    paintAirframe(g, id, 'player', paint)
  }, [id, paint])
  return <canvas ref={ref} width={280} height={400} aria-label={fleet[id].name} />
}
export function Hangar({ game, s }: Props) {
  const [choice, select] = useState<Airframe>(s.frame)
  const [paint, change] = useState<Paint>(s.paint)
  const [kit, equip] = useState<System>(s.system)
  const [weapon, setGun] = useState<Gun>(s.gun)
  const jet = fleet[choice]
  const stats = [
    ['Top speed', jet.top + ' m/s', jet.top / 425],
    ['Turn rate', Math.round(jet.turn * 100) + '%', jet.turn / 1.36],
    ['Hull', jet.hull, jet.hull / 140],
    ['Shields', jet.shield, jet.shield / 85],
    ['Missiles', jet.ammo, jet.ammo / 6],
    [
      'Damage per shot',
      Math.round(jet.damage * guns[weapon].mult) * guns[weapon].count,
      (Math.round(jet.damage * guns[weapon].mult) * guns[weapon].count) / 105,
    ],
  ] as const
  return (
    <>
      <div className="hangar-grid">
        <div>
          <div className="lineup">
            {frames.map((f) => (
              <button key={f} onClick={() => select(f)} aria-pressed={choice === f}>
                <JetImage id={f} paint={paint} />
                <span>{fleet[f].code}</span>
                <strong>{fleet[f].name}</strong>
                {s.frame === f && <Check className="equipped" size={17} />}
              </button>
            ))}
          </div>
          <div className="subhead">
            <Plane size={18} />
            {jet.role}
          </div>
          <p className="description">{jet.brief}</p>
          <div className="jet-stats">
            {stats.map(([name, value, fraction]) => (
              <div key={name}>
                <span>
                  {name}
                  <strong>{value}</strong>
                </span>
                <i>
                  <b style={{ width: fraction * 100 + '%' }} />
                </i>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="ops-title">Wing markings</div>
          <div className="paint-row">
            {colors.map((c) => (
              <button key={c} onClick={() => change(c)} aria-pressed={paint === c}>
                <i style={{ background: paints[c].color }} />
                {paints[c].name}
              </button>
            ))}
          </div>
          <div className="ops-title">Special system · {s.settings.keys.special.replace('Key', '')}</div>
          <div className="kit-list">
            {options.map((k) => {
              const Icon = { wing: PlaneTakeoff, pulse: RadioTower, aegis: ShieldCheck, arc: Zap }[k]
              return (
                <button key={k} onClick={() => equip(k)} aria-pressed={kit === k}>
                  <Icon />
                  <div>
                    <strong>{systems[k].name}</strong>
                    <small>{systems[k].cooldown}s</small>
                    <p>{systems[k].text}</p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <div className="gun-selector">
        <div className="ops-title">
          <Crosshair size={17} /> Primary weapon
        </div>
        <div className="gun-choices">
          {gunIds.map((id) => (
            <button key={id} aria-pressed={weapon === id} onClick={() => setGun(id)}>
              <strong>{guns[id].name}</strong>
              <span>
                {Math.round(jet.damage * guns[id].mult)} DMG {guns[id].count > 1 ? ' ×5' : ''}
              </span>
            </button>
          ))}
        </div>
        <p className="description">{guns[weapon].desc}</p>
      </div>
      <button
        className="done"
        onClick={() => {
          game.choose({ frame: choice, paint, system: kit, gun: weapon })
          game.open(null)
        }}
      >
        Select {jet.name}
      </button>
    </>
  )
}
export function Missions({ game, s }: Props) {
  const [choice, select] = useState<Mission>(
    s.panel === 'arena' && !shared(s.mission) ? 'polar' : s.mission,
  )
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = list.current
    const active = el?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (el && active && el.scrollHeight > el.clientHeight)
      el.scrollTop = active.offsetTop - el.offsetTop - 50
  }, [])
  const [crew, setCrew] = useState(s.crew)
  const [first, setFirst] = useState(s.frame)
  const [second, setSecond] = useState(s.second)
  const arena = shared(choice)
  const [zone, choose] = useState(s.region)
  const campaign = choice === 'storm'
  const strike = choice === 'strike'
  const urban = choice === 'blackout' || choice === 'circuit'
  const region =
    choice === 'ball' || choice === 'polar'
      ? 'polar'
      : arena
        ? 'caldera'
        : urban
          ? 'city'
          : campaign
            ? 'lagoon'
            : strike
              ? 'rift'
              : zone
  const wins = choice === 'patrol' ? null : s.victories[choice]
  return (
    <>
      <div className="ops-layout">
        <div className="ops-modes" ref={list}>
          {modes.map((m) => {
            const Icon = missionIcons[m]
            return (
              <button key={m} onClick={() => select(m)} aria-pressed={choice === m}>
                <Icon />
                <span>
                  <strong>{missions[m].name}</strong>
                  <small>{missions[m].type}</small>
                </span>
                {choice === m && <Check size={16} />}
              </button>
            )
          })}
        </div>
        <div className="ops-brief">
          <div className={'stage-shot ' + region}>
            <span>
              <MapPin size={15} />
              {campaign ? 'Three combat zones' : regions[region].name + ' · ' + regions[region].light}
            </span>
            <strong>{missions[choice].name}</strong>
          </div>
          <p className="description">{missions[choice].brief}</p>
          {arena ? (
            <div className="crew-settings">
              <div className="crew-options">
                {(['rookie', 'veteran', 'local'] as const).map((v, i) => (
                  <button key={v} onClick={() => setCrew(v)} aria-pressed={crew === v}>
                    {['Rookie AI', 'Veteran AI', 'Local 2P'][i]}
                  </button>
                ))}
              </div>
              <div className="seats">
                {([first, second] as const).map((f, i) => (
                  <div className="seat" key={i}>
                    <JetImage id={f} paint={i ? 'violet' : 'azure'} />
                    <div>
                      <label>
                        {i ? (crew === 'local' ? 'Player 2' : 'AI pilot') : 'Player 1'}
                        <select
                          value={f}
                          onChange={(e) => (i ? setSecond : setFirst)(e.target.value as Airframe)}
                        >
                          {frames.map((id) => (
                            <option value={id} key={id}>
                              {fleet[id].name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <small>
                        {i
                          ? crew === 'local'
                            ? '← →  /  ↑  /  ↓'
                            : choice === 'stand' || choice === 'polar'
                              ? 'Wingman'
                              : 'Rival'
                          : 'A D  /  W  /  S'}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
              <p>
                {choice === 'ball'
                  ? 'Turn / boost / power shot. P1 attacks right.'
                  : 'Turn / boost / roll. Steer to arm automatic fire.'}{' '}
                {crew === 'local'
                  ? 'Share a keyboard, two gamepads or one touchscreen. Drag a stick to its edge to boost.'
                  : 'Mouse steering also works.'}
              </p>
            </div>
          ) : urban ? (
            <div className="strike-plan">
              <div className="ops-title">{choice === 'blackout' ? 'Flight plan' : 'Race rules'}</div>
              {choice === 'blackout' ? (
                <>
                  <div className="steps">
                    <span>
                      <b>01</b>Cross the relays
                    </span>
                    <span>
                      <b>02</b>Destroy Helix
                    </span>
                  </div>
                  <p>
                    Each relay restores your boost, adds up to 20 shield points and reloads one missile.
                    Press <b>{keyName(s.settings.keys.roll)}</b> as a red wave reaches your jet. A
                    successful roll clears cannon heat.
                  </p>
                </>
              ) : (
                <>
                  <div className="steps">
                    <span>
                      <b>02</b>Laps
                    </span>
                    <span>
                      <b>18</b>Gates
                    </span>
                  </div>
                  <p>
                    Weapons are off. Hold <b>{keyName(s.settings.keys.boost)}</b> on straights and tap{' '}
                    <b>{keyName(s.settings.keys.focus)}</b> to slow the race before tight turns. Finish
                    within 2 min 30 s.
                  </p>
                  <p className="time-trial">
                    Personal best &nbsp; <b>{s.bestTime ? timecode(s.bestTime) : 'No finish yet'}</b>
                  </p>
                </>
              )}
            </div>
          ) : strike ? (
            <div className="strike-plan">
              <div className="ops-title">Attack sequence</div>
              <div className="steps">
                <span>
                  <b>01</b>Sink both destroyers
                </span>
                <span>
                  <b>02</b>Destroy the carrier
                </span>
              </div>
              <p>
                Press <b>{s.settings.keys.focus.replace('Key', '')}</b> for three seconds of slow motion.
                Destroying both escorts restores up to 30 shield points and two missiles.
              </p>
            </div>
          ) : (
            <>
              <div className="ops-title">{campaign ? 'Flight plan' : 'Combat zone'}</div>
              <div className={campaign ? 'zone-row' : 'zone-row open-zones'}>
                {(campaign ? chapters.map((c) => c.zone) : routes).map((r, i) => {
                  const label = (
                    <>
                      <strong>{regions[r].name}</strong>
                      <small>{campaign ? chapters[i].title : regions[r].weather}</small>
                    </>
                  )
                  return campaign ? (
                    <div key={r} className={r}>
                      {label}
                    </div>
                  ) : (
                    <button className={r} key={r} onClick={() => choose(r)} aria-pressed={r === zone}>
                      {label}
                    </button>
                  )
                })}
              </div>
            </>
          )}
          {(choice === 'blackout' || choice === 'circuit' || arena) && (
            <button className="demo-button" onClick={() => game.demo(choice)}>
              <Video size={18} /> Watch flight demo
            </button>
          )}
          <p className="ops-best">
            <Trophy size={15} />
            Best {String(s.records[choice]).padStart(6, '0')} ·{' '}
            {wins === null ? 'Wave ' + s.recordWave : wins + (wins === 1 ? ' win' : ' wins')}
          </p>
        </div>
      </div>
      <button
        className="done"
        onClick={() => {
          game.choose({
            mission: choice,
            region: zone,
            ...(arena ? { crew, frame: first, second } : {}),
          })
          game.open(null)
        }}
      >
        Select {missions[choice].name}
      </button>
    </>
  )
}
