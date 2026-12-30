import { stages } from '../simulation/polar'
import { useRef, type PointerEvent as ReactPointerEvent } from 'react'
import {
  ChevronUp,
  Crosshair,
  Flame,
  RotateCcw,
  HeartPulse,
  Pause,
  Rocket,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react'
import { carrierHull, focusScale, guns } from '../data/strike'
import { timecode, course, finish, raceLimit } from '../simulation/circuit'
import { integrity } from '../simulation/blackout'
import { Timer } from 'lucide-react'
import { keyName, type Action } from '../config/controls'
import { systems, CARGO_HP, ESCORT_TIME, FORTRESS_HP, regions } from '../data/operations'
import { fleet, BLITZ_GOAL, ACE_HEALTH } from '../data/flight'
import data from '../data/balance.json'
import type { Game, Snapshot } from './bridge'

type Props = { game: Game; s: Snapshot }
function Gauge({ value, color, title }: { value: number; color: string; title: string }) {
  return (
    <div className="dial">
      <svg viewBox="0 0 94 54">
        <path d="M7 47a40 40 0 1 1 80 0" stroke="#36557a" strokeWidth="7" fill="none" />
        <path
          d="M7 47a40 40 0 1 1 80 0"
          stroke={color}
          strokeWidth="7"
          pathLength={100}
          strokeDasharray={value * 100 + ' 100'}
          fill="none"
        />
      </svg>
      <b>{Math.round(value * 100)}%</b>
      <small>{title}</small>
    </div>
  )
}
function TouchPad({ game, s }: Props) {
  const stick = useRef<HTMLSpanElement>(null)
  const steer = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left - r.width / 2,
      y = e.clientY - r.top - r.height / 2
    const d = Math.hypot(x, y)
    const scale = Math.min(1, 39 / Math.max(1, d))
    stick.current!.style.transform = 'translate(' + x * scale + 'px,' + y * scale + 'px)'
    game.input.touchHeading = d > 7 ? Math.atan2(s.settings.invert ? -y : y, x) : null
    game.input.setTouch('up', d > 52)
    game.input.setTouch('down', d < 19)
  }
  const release = () => {
    if (stick.current) stick.current.style.transform = ''
    game.input.touchHeading = null
    game.input.setTouch('up', false)
    game.input.setTouch('down', false)
  }
  const touch = (action: Action) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      game.input.setTouch(action, true)
    },
    onLostPointerCapture: () => game.input.setTouch(action, false),
  })
  return (
    <div className="touch-pad">
      <div
        className="stick"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          steer(e)
        }}
        onPointerMove={steer}
        onLostPointerCapture={release}
      >
        <ChevronUp />
        <span ref={stick} />
      </div>
      {s.arena ? (
        <div className="race-touch fire-group">
          <button aria-label="Boost" {...touch('boost')}>
            <Zap />
            Boost
          </button>
          <button aria-label="Roll" {...touch('roll')}>
            <RotateCcw />
            {Math.ceil(s.arena.pilots[0].roll) || (s.arena.sport ? 'Strike' : 'Roll')}
          </button>
        </div>
      ) : s.race ? (
        <div className="race-touch fire-group">
          <button aria-label="Boost" {...touch('boost')}>
            <Zap />
            Boost
          </button>
          <button aria-label="Slow time" {...touch('focus')}>
            <Timer />
            {s.charge === 1 ? 'Focus' : Math.round(s.charge * 100) + '%'}
          </button>
        </div>
      ) : (
        <div className="fire-group">
          <button aria-label="Fire cannon" {...touch('fire')}>
            <Crosshair />
          </button>
          <button aria-label="Missile" {...touch('missile')}>
            <Rocket />
            {s.ammo}
          </button>
          <button aria-label="Flares" {...touch('flare')}>
            <Sparkles />
            {Math.ceil(s.flare) || ''}
          </button>
          <button aria-label="Boost" {...touch('boost')}>
            <Zap />
          </button>
          <button className="touch-focus" aria-label="Slow time" {...touch('focus')}>
            <Timer />
            {s.charge === 1 ? 'Focus' : Math.round(s.charge * 100) + '%'}
          </button>
          <button aria-label={systems[s.system].name} {...touch('special')} className="touch-special">
            <Shield />
            {s.specialCooldown > 0 ? Math.ceil(s.specialCooldown) : systems[s.system].short}
          </button>
          <button aria-label="Roll" className="touch-roll" {...touch('roll')}>
            <RotateCcw />
            {Math.ceil(s.rollTime) || 'Roll'}
          </button>
        </div>
      )}
    </div>
  )
}
function Task({ s }: { s: Snapshot }) {
  if (s.grid) {
    const n = s.grid.relays,
      hp = s.grid.hp / integrity
    return (
      <div className={'objective task ' + (n ? 'trace' : 'battle')}>
        <div>
          {n ? 'Fly through the relays' : 'Helix  /  ' + (hp < 0.5 ? 'Overload' : 'Exposed')}
          <strong>{n ? 3 - n + ' / 3' : Math.ceil(hp * 100) + '%'}</strong>
        </div>
        <i>
          <b style={{ width: (n ? (3 - n) / 3 : hp) * 100 + '%' }} />
        </i>
      </div>
    )
  }
  if (s.mission === 'strike') {
    const hp = Math.max(0, (s.carrier ?? 0) / carrierHull)
    return (
      <div className={'objective task ' + (s.escorts ? 'strike' : 'battle')}>
        <div>
          {s.escorts ? 'Sink the destroyers' : 'Destroy the carrier'}
          <strong>{s.escorts ? 2 - s.escorts + ' / 2' : Math.ceil(hp * 100) + '%'}</strong>
        </div>
        <i>
          <b style={{ width: (s.escorts ? (2 - s.escorts) / 2 : hp) * 100 + '%' }} />
        </i>
      </div>
    )
  }
  if (s.mission !== 'storm' && s.mission !== 'siege') return null
  const boss = s.fortress
  const cargo = s.cargo
  const value =
    boss !== undefined ? boss / FORTRESS_HP : cargo !== undefined ? cargo / CARGO_HP : undefined
  return (
    <div
      className={
        'objective task ' + (boss !== undefined ? 'battle' : cargo !== undefined ? 'escort' : 'trace')
      }
    >
      <div>
        {boss !== undefined
          ? 'Valkyrie  /  ' + (boss <= FORTRESS_HP / 2 ? 'Phase II' : 'Phase I')
          : cargo !== undefined
            ? 'Escort  /  ' + Math.max(0, Math.ceil(ESCORT_TIME - s.waveTime)) + 's'
            : 'Fly through the rings'}
        <strong>
          {value !== undefined ? Math.max(0, Math.ceil(value * 100)) + '%' : s.scanned + ' / 3'}
        </strong>
      </div>
      {value !== undefined ? (
        <i>
          <b style={{ width: Math.max(0, value * 100) + '%' }} />
        </i>
      ) : (
        <div className="ring-count">
          {[0, 1, 2].map((i) => (
            <i key={i} className={i < s.scanned ? 'lit' : ''} />
          ))}
        </div>
      )}
    </div>
  )
}
function RaceHud({ s, game }: Props) {
  const race = s.race!,
    n = race.gates,
    k = s.settings.keys
  const last = n > 0 && s.time - race.last < 1.4
  const lap = n < course.length ? 1 : 2
  return (
    <div className="hud race-hud absolute inset-0 pointer-events-none">
      <div className="race-place hud-panel">
        <strong>
          {race.place}
          <small> / 3</small>
        </strong>
        <div>
          <b>Lap {lap} / 2</b>
          <span>Gate {(Math.min(n, finish - 1) % course.length) + 1} / 9</span>
        </div>
      </div>
      <div className="race-clock hud-panel">
        <div>
          <b>{timecode(s.time)}</b>
          <span>
            {s.time > raceLimit - 20
              ? 'Limit 2:30'
              : s.bestTime
                ? 'Best ' + timecode(s.bestTime)
                : 'Neon Circuit'}
          </span>
        </div>
        <button aria-label="Pause" className="icon-button pointer-events-auto" onClick={game.pause}>
          <Pause fill="currentColor" />
        </button>
      </div>
      <div className="split-line">
        {s.warning ||
          (last
            ? race.center
              ? 'Perfect line  +300'
              : 'Gate clear  +150'
            : s.time < 4
              ? 'Follow the cyan gates'
              : n === course.length && s.time - race.last < 3
                ? 'Final lap'
                : '')}
        {last && race.split !== undefined && (
          <span style={{ color: race.split <= 0 ? '#65ffda' : '#ffac76' }}>
            {race.split >= 0 ? '+' : ''}
            {race.split.toFixed(2)}s vs best
          </span>
        )}
      </div>
      <div className="race-dash hud-panel">
        <Gauge value={s.fuel} title={'Boost · ' + keyName(k.boost)} color="#ffb855" />
        <div className="velocity">
          <b>{s.speed}</b>
          <span>M/S</span>
        </div>
        <Gauge value={s.charge} title={'Focus · ' + keyName(k.focus)} color="#6bffec" />
      </div>
      {s.settings.fps && <output className="fps">{s.fps} FPS</output>}
      <TouchPad game={game} s={s} />
    </div>
  )
}
function DuoStick({ game, s, id }: Props & { id: number }) {
  const knob = useRef<HTMLSpanElement>(null)
  const steer = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const box = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - box.left) / box.width - 0.5,
      y = (e.clientY - box.top) / box.height - 0.5
    const d = Math.hypot(x, y)
    const k = Math.min(1, 0.37 / Math.max(0.01, d))
    knob.current!.style.transform = 'translate(' + x * k * box.width + 'px,' + y * k * box.height + 'px)'
    const heading = d > 0.06 ? Math.atan2(s.settings.invert ? -y : y, x) : null
    if (id) Object.assign(game.input.partnerTouch, { heading, boost: d > 0.46 })
    else {
      game.input.touchHeading = heading
      game.input.setTouch('boost', d > 0.46)
    }
  }
  const release = () => {
    if (knob.current) knob.current.style.transform = ''
    if (id) Object.assign(game.input.partnerTouch, { heading: null, boost: false })
    else {
      game.input.touchHeading = null
      game.input.setTouch('boost', false)
    }
  }
  const roll = (active: boolean) => {
    if (id) game.input.partnerTouch.roll = active
    else game.input.setTouch('roll', active)
  }
  return (
    <div className={'duo-stick side-' + id}>
      <div
        className="stick"
        aria-label={'P' + (1 + id) + ' steer and boost'}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          steer(e)
        }}
        onPointerMove={steer}
        onLostPointerCapture={release}
      >
        <span ref={knob}>P{id + 1}</span>
      </div>
      <button
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          roll(true)
        }}
        onLostPointerCapture={() => roll(false)}
      >
        {Math.ceil(s.arena!.pilots[id].roll) || (s.arena!.sport ? 'Strike' : 'Roll')}
      </button>
    </div>
  )
}
function ArenaHud({ game, s }: Props) {
  const a = s.arena!,
    duel = !a.coop,
    local = a.crew === 'local'
  const name = (i: number) => (i ? (local ? 'P2' : 'CPU') : 'P1')
  const { sport, siege } = a
  const remain = Math.ceil(sport?.time ?? siege?.time ?? 0)
  const timer = Math.floor(remain / 60) + ':' + String(remain % 60).padStart(2, '0')
  const action = sport ? 'Strike' : 'Roll'
  const phase = siege ? 'Stage ' : duel ? 'Round ' : 'Wave '
  const hint = sport
    ? a.rest
      ? name(a.winner) + ' scores'
      : a.ready
        ? (sport.extra ? 'Golden goal' : 'Kickoff') + ' · ' + Math.ceil(a.ready)
        : ''
    : siege
      ? a.rest
        ? 'Stage cleared'
        : a.ready
          ? stages[s.wave] + ' · ' + Math.ceil(a.ready)
          : ''
      : a.rest
        ? duel
          ? name(a.winner) + ' wins the round'
          : 'Wave cleared'
        : a.ready
          ? a.tiebreak
            ? 'Sudden death'
            : (a.coop && s.wave === 3 ? 'The Warden' : phase + s.wave) + '  ·  ' + Math.ceil(a.ready)
          : ''
  const waiting = !a.engaged[0] ? 'P1' : local && !a.engaged[1] ? 'P2' : ''
  return (
    <div className="hud arena-hud absolute inset-0 pointer-events-none">
      <div className="match-bar">
        {a.pilots.map((p, i) => (
          <article key={i} className="pilot-card">
            <div>
              <b>
                {name(i)} <span>{fleet[p.frame].name}</span>
              </b>
              <strong>
                {sport
                  ? Math.round(p.fuel * 100) + '% boost'
                  : p.respawn
                    ? 'Back in ' + Math.ceil(p.respawn)
                    : Math.ceil(p.hp) + ' HP'}
              </strong>
            </div>
            <div className="health-line">
              <i
                style={{ width: sport ? p.fuel * 100 + '%' : (p.hp * 100) / fleet[p.frame].hull + '%' }}
              />
            </div>
            <div className="systems-line" hidden={!!sport}>
              <i style={{ width: p.fuel * 100 + '%' }} />
            </div>
            <small>
              {p.twin
                ? 'Twin guns'
                : p.immune
                  ? 'Shielded'
                  : p.roll
                    ? action + ' ' + Math.ceil(p.roll) + 's'
                    : action + ' ready'}{' '}
              <span>
                {sport
                  ? sport.stats[i].contacts + ' touches'
                  : duel
                    ? '●'.repeat(p.wins) + '○'.repeat(2 - p.wins)
                    : p.kills + ' kills'}
              </span>
            </small>
          </article>
        ))}
        <div className="round-name">
          <small>
            {sport || siege ? (sport?.extra ? 'OT ' : '') + timer : phase + '0' + s.wave + ' / 03'}
          </small>
          <strong>
            {siege
              ? siege.locked
                ? 'Unlock'
                : siege.hp + '%'
              : a.coop
                ? 'Relay ' + Math.ceil(a.core / 3.2) + '%'
                : a.pilots[0].wins + ' – ' + a.pilots[1].wins}
          </strong>
        </div>
        <button aria-label="Pause" className="icon-button" onClick={game.pause}>
          <Pause size={18} fill="currentColor" />
        </button>
      </div>
      {hint && (
        <div className="round-title">
          {waiting && (local || sport || siege) && a.ready
            ? waiting === 'P1'
              ? 'P1 · Turn to join'
              : 'P2 · Turn to join'
            : hint}
        </div>
      )}
      <div className="match-help">
        <span>
          A D <b>Turn</b> W <b>Boost</b> S <b>{action}</b>
        </span>
        <strong>
          {sport
            ? sport.extra
              ? 'Golden goal · Next point wins'
              : 'P1 attacks right · First to 3'
            : siege
              ? (siege.locked
                  ? 'Fly through your ring'
                  : siege.warning
                    ? 'Beam charging · Roll'
                    : siege.firing
                      ? 'Evade the beam'
                      : stages[s.wave]) +
                ' · ' +
                (siege.surge
                  ? 'Burst ' + Math.ceil(siege.surge) + 's'
                  : 'Link ' + Math.floor(siege.link * 100) + '%')
              : waiting
                ? waiting + ' · Steer to arm guns'
                : a.coop
                  ? a.left + ' hostiles · ' + s.score + ' pts'
                  : a.ring < Infinity
                    ? 'Stay inside the ring'
                    : 'Aim to fire'}
        </strong>
        {local ? (
          <span>
            ← → <b>Turn</b> ↑ <b>Boost</b> ↓ <b>{action}</b>
          </span>
        ) : (
          <span>
            {a.crew} <b>AI {duel ? 'Rival' : 'Wingman'}</b>
          </span>
        )}
      </div>
      {s.settings.fps && <output className="fps">{s.fps} FPS</output>}
      {local ? (
        <div className="touch-pad duo">
          <DuoStick game={game} s={s} id={0} />
          <DuoStick game={game} s={s} id={1} />
        </div>
      ) : (
        <TouchPad game={game} s={s} />
      )}
    </div>
  )
}
export function Hud({ game, s }: Props) {
  if (s.arena) return <ArenaHud game={game} s={s} />
  if (s.race) return <RaceHud game={game} s={s} />
  const k = s.settings.keys
  const custom = !!s.grid || s.mission === 'strike' || s.mission === 'storm' || s.mission === 'siege'
  const system = systems[s.system]
  return (
    <div className="hud absolute inset-0 pointer-events-none">
      <section className="vitals hud-panel">
        <div>
          <HeartPulse />
          <span>Hull</span>
          <strong>{s.hp}</strong>
        </div>
        <i>
          <b style={{ width: (s.hp * 100) / s.maxHull + '%' }} />
        </i>
        <div>
          <Shield />
          <span>Shield</span>
          <strong>{s.shield}</strong>
        </div>
        <i>
          <b style={{ width: (100 * s.shield) / s.maxShield + '%' }} />
        </i>
      </section>
      <div className={'focus-box hud-panel ' + (s.slowed > 0 ? 'slowed' : '')}>
        <div>
          <Timer size={16} />
          <b>
            {s.slowed > 0
              ? 'Focus ' + (s.slowed / focusScale).toFixed(1) + 's'
              : s.charge === 1
                ? 'Focus'
                : 'Focus ' + Math.floor(s.charge * 100) + '%'}
          </b>
          <kbd>{keyName(k.focus)}</kbd>
        </div>
        <i>
          <b style={{ width: s.charge * 100 + '%' }} />
        </i>
        <div className="roll-key">
          <RotateCcw size={16} />
          <b>{s.rolling ? 'Rolling' : s.rollTime ? 'Roll ' + s.rollTime.toFixed(1) + 's' : 'Roll'}</b>
          <kbd>{keyName(k.roll)}</kbd>
        </div>
        <span>{guns[s.gun].name}</span>
      </div>
      <section className="score-box hud-panel">
        <div className="flex gap-4 items-center">
          <div className="text-right">
            <span>
              {s.grid
                ? 'Blackout'
                : s.mission === 'strike'
                  ? 'Fleet Strike'
                  : s.mission === 'storm'
                    ? 'Leg 0' + s.wave + ' / 03'
                    : s.mission === 'siege'
                      ? 'Sky Siege'
                      : 'Wave ' + String(s.wave).padStart(2, '0')}
              {s.mission === 'hunt' ? ' / 03' : ''}
            </span>
            <strong>{String(s.score).padStart(6, '0')}</strong>
          </div>
          <button className="icon-button pointer-events-auto" onClick={game.pause} aria-label="Pause">
            <Pause fill="currentColor" />
          </button>
        </div>
        {s.combo > 1 && (
          <div className="combo">
            ×{s.combo} combo
            <i style={{ width: (100 * s.comboTime) / data.combo.duration + '%' }} />
          </div>
        )}
      </section>
      {s.mission === 'blitz' && (
        <div className={'objective' + (s.countdown < 15 ? ' urgent' : '')}>
          {s.kills} / {BLITZ_GOAL} kills ·{' '}
          {String(Math.floor(Math.ceil(s.countdown) / 60)).padStart(2, '0')}:
          {String(Math.ceil(s.countdown) % 60).padStart(2, '0')}
        </div>
      )}
      {s.boss !== undefined && (
        <div className="objective boss">
          Ace striker · {Math.ceil((100 * s.boss) / ACE_HEALTH)}%
          <i>
            <b style={{ width: (s.boss / ACE_HEALTH) * 100 + '%' }} />
          </i>
        </div>
      )}
      <Task s={s} />
      <div className="radio">
        {s.grid?.pulse && !s.rollTime ? (
          <div className="warning pulse">Roll now · {keyName(k.roll)}</div>
        ) : s.evaded ? (
          <div className="breach">
            Perfect dodge<small>Cannon cooled · Boost restored</small>
          </div>
        ) : s.warning ? (
          <div className="warning">
            {s.warning}
            {s.warning === 'Incoming missile' && (
              <>
                <span className="key-alert"> · {keyName(k.flare)}</span> · Flares
              </>
            )}
          </div>
        ) : s.tracking > 0 ? (
          <div className="warning tracking">Cannon tracking</div>
        ) : s.grid?.captured ? (
          <div className="breach">
            {s.grid.relays ? 'Relay offline' : 'Helix exposed'}
            <small>{s.grid.relays ? 'Boost restored' : 'Twin cannon online'}</small>
          </div>
        ) : s.breached ? (
          <div className="breach">
            Carrier exposed<small>Shields and missiles replenished</small>
          </div>
        ) : custom ? null : s.rest > 0 && s.mission !== 'blitz' ? (
          <div>
            Wave clear · +{s.wave * data.waves.bonus}
            <small>Resupplied · Next wave in {Math.ceil(s.rest)}</small>
          </div>
        ) : s.waveTime < 2.3 && s.mission !== 'blitz' && s.boss === undefined ? (
          <div>
            Wave {String(s.wave).padStart(2, '0')}
            <small>
              {s.wave === 1
                ? regions[s.zone].name
                : s.wave % 3 === 0
                  ? 'Ace striker inbound'
                  : s.count + (s.count === 1 ? ' hostile' : ' hostiles')}
            </small>
          </div>
        ) : null}
      </div>
      {(s.overdrive > 0 || s.supply) && (
        <div className="power-up">
          {s.supply && s.supply !== 'Twin cannon'
            ? s.supply
            : 'Twin cannon · ' + Math.ceil(s.overdrive) + 's'}
        </div>
      )}
      {s.time < 13 && !s.supply && s.overdrive <= 0 && (
        <div className="hints">
          {!s.hints.bank && (
            <span>
              <kbd>
                {keyName(k.left)} / {keyName(k.right)}
              </kbd>
              {s.settings.mouse ? 'or mouse to steer' : 'Turn'}
            </span>
          )}
          {!s.hints.throttle && (
            <span>
              <kbd>
                {keyName(k.up)} / {keyName(k.down)}
              </kbd>
              Throttle
            </span>
          )}
          {!s.hints.fire && (
            <span>
              <kbd>{keyName(k.fire)}</kbd>Fire
            </span>
          )}
        </div>
      )}
      <div className="instruments">
        <div className="systems hud-panel">
          <div className={s.locked && s.ammo && !s.missileCooldown ? 'ready' : ''}>
            <Rocket />
            <b>Missile {s.ammo}</b>
            <kbd>{keyName(k.missile)}</kbd>
          </div>
          <div>
            <Sparkles />
            <b>{s.flare > 0 ? s.flare.toFixed(1) + 's' : 'Flares'}</b>
            <kbd>{keyName(k.flare)}</kbd>
          </div>
        </div>
        <div className="console hud-panel">
          <Gauge value={s.throttle} title="Throttle" color="#4de3ff" />
          <div className="velocity">
            <b>{s.speed}</b>
            <span>M/S</span>
          </div>
          <Gauge value={s.heat} title="Heat" color={s.heat > 0.75 ? '#ff553e' : '#ffbe4a'} />
        </div>
        <div className="fuel hud-panel">
          <div
            className={
              'special-line ' +
              (s.specialTime > 0 ? 'engaged' : s.specialCooldown === 0 ? 'charged' : '')
            }
          >
            <Zap />
            <b>
              {system.short}{' '}
              {s.specialTime > 0
                ? Math.ceil(s.specialTime) + 's'
                : s.specialCooldown
                  ? Math.ceil(s.specialCooldown) + 's'
                  : ''}
            </b>
            <kbd>{keyName(k.special)}</kbd>
          </div>
          <div>
            <Flame />
            <b>{s.boost ? 'Burning' : 'Boost'}</b>
            <kbd>{keyName(k.boost)}</kbd>
          </div>
          <i>
            <b style={{ width: s.fuel * 100 + '%' }} />
          </i>
        </div>
      </div>
      {s.settings.fps && <output className="fps">{s.fps} FPS</output>}
      <TouchPad game={game} s={s} />
    </div>
  )
}
