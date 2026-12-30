import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import {
  AudioLines,
  ChevronLeft,
  CornerDownLeft,
  Crosshair,
  Expand,
  Gamepad2,
  Keyboard,
  Maximize2,
  Minimize,
  Play,
  RotateCcw,
  Settings2,
  Settings,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { actions, defaults, keyName, labels, type Action } from '../config/controls'
import { initial } from '../persistence/profile'
import type { Game, Snapshot } from './bridge'
import { FlightDeck, DeckActions, Missions, Hangar } from './FlightDeck'
import { Replay } from './Replay'
import { Users, Video } from 'lucide-react'
import { Logbook, Refit, RankButton } from './Operations'
import { regions, systems, upgrades } from '../data/operations'
import { fleet, missions } from '../data/flight'
import { timecode, finish } from '../simulation/circuit'
import { Hud } from './Hud'

type Props = { game: Game; s: Snapshot }
export const points = (value: number) => String(value).padStart(6, '0')
function Wings() {
  return (
    <svg viewBox="0 0 100 52" className="wings" aria-hidden="true">
      <g fill="currentColor">
        <path d="M0 10h36l-5 7H8zm12 11h16l-5 7h-4zM100 10H64l5 7h23zM88 21H72l5 7h4z" />
        <path d="m50 1 27 39-27-12-27 12z" />
      </g>
      <path d="m50 34 13 6-13 10-13-10z" fill="#ff712d" />
    </svg>
  )
}
function Utility({ s, game }: Props) {
  return (
    <div className="flex gap-2.5">
      <button
        className="icon-button"
        title={s.settings.muted ? 'Unmute sound' : 'Mute sound'}
        aria-label={s.settings.muted ? 'Unmute sound' : 'Mute sound'}
        onClick={() => game.configure({ muted: !s.settings.muted })}
      >
        {s.settings.muted ? <VolumeX /> : <Volume2 />}
      </button>
      {document.fullscreenEnabled && (
        <button
          className="icon-button"
          title={s.full ? 'Exit fullscreen' : 'Fullscreen'}
          aria-label={s.full ? 'Exit fullscreen' : 'Fullscreen'}
          onClick={game.fullscreen}
        >
          {s.full ? <Minimize /> : <Expand />}
        </button>
      )}
    </div>
  )
}
function StartButton({ game, children }: { game: Game; children: ReactNode }) {
  return (
    <button className="launch" onClick={game.start}>
      <span>
        <Play fill="currentColor" strokeWidth={2.5} />
        {children}
      </span>
      <kbd>
        Enter <CornerDownLeft size={15} />
      </kbd>
    </button>
  )
}
function Options({ game }: { game: Game }) {
  return (
    <div className="options">
      <button onClick={() => game.open('controls')}>
        <Gamepad2 />
        Controls
      </button>
      <button onClick={() => game.open('settings')}>
        <Settings />
        Settings
      </button>
    </div>
  )
}
function MainMenu({ game, s }: Props) {
  return (
    <main className="menu absolute inset-0">
      <FlightDeck game={game} s={s} />
      <header className="menu-top flex justify-between items-center">
        <div className="record flex items-center">
          <Wings />
          <div>
            <div className="record-label">Best score</div>
            <strong>{points(s.best)}</strong>
          </div>
        </div>
        <div className="flex gap-3 items-center">
          <RankButton game={game} s={s} />
          <Utility game={game} s={s} />
        </div>
      </header>
      <section className="hero">
        <div className="active-operation">
          <button className="operation" onClick={() => game.open('missions')} title="Change mission">
            <i />
            {missions[s.mission].name}
          </button>
          <button
            className="new-operation"
            title="Configure the shared arena"
            onClick={() => game.open('arena')}
          >
            <Users size={16} />{' '}
            {s.mission === 'duel' ||
            s.mission === 'stand' ||
            s.mission === 'ball' ||
            s.mission === 'polar'
              ? s.crew === 'local'
                ? 'Local 2P'
                : 'Solo + AI'
              : 'Arena · 1–2P'}
          </button>
        </div>
        <h1 aria-label="Skyline Intercept">
          <span>Skyline</span>
          <span>Intercept</span>
        </h1>
        <div className="actions">
          <StartButton game={game}>Launch mission</StartButton>
          <DeckActions game={game} />
        </div>
      </section>
      <nav className="utility-links" aria-label="Game preferences">
        <button onClick={() => game.open('controls')}>
          <Gamepad2 />
          Controls
        </button>
        <i />
        <button onClick={() => game.open('settings')}>
          <Settings />
          Settings
        </button>
      </nav>
    </main>
  )
}
function Debrief({ game, s }: Props) {
  const paused = s.phase === 'paused'
  return (
    <div className="shade">
      <section className="sheet debrief">
        <div className="flex justify-between gap-4 items-center">
          <span className="eyebrow">
            <Wings />
            {s.arena || s.grid || s.race
              ? missions[s.mission].name
              : s.mission === 'storm'
                ? 'Leg ' + s.wave + ' / 3'
                : s.mission === 'strike'
                  ? 'Fleet Strike'
                  : s.mission === 'siege'
                    ? 'Sky Siege'
                    : 'Wave ' + String(s.wave).padStart(2, '0')}
          </span>
          <Utility s={s} game={game} />
        </div>
        <h2>
          {paused
            ? 'Flight paused'
            : s.arena
              ? s.arena.siege
                ? s.outcome === 'victory'
                  ? 'Borealis down'
                  : 'Time expired'
                : s.arena.coop
                  ? s.outcome === 'victory'
                    ? 'Relay secured'
                    : 'Relay destroyed'
                  : s.arena.winner === -1
                    ? 'Match drawn'
                    : (s.arena.winner === 0
                        ? 'Player 1'
                        : s.arena.crew === 'local'
                          ? 'Player 2'
                          : 'CPU') + ' wins'
              : s.race && s.outcome !== 'timeout'
                ? ['', 'First place', 'Second place', 'Third place'][s.race.place]
                : s.outcome === 'victory'
                  ? 'Mission complete'
                  : s.outcome === 'lost'
                    ? 'Transport lost'
                    : s.outcome === 'timeout'
                      ? 'Time expired'
                      : 'Flight over'}
        </h2>
        <p className="run-status">
          {missions[s.mission].name} · {regions[s.zone].name} ·{' '}
          {s.arena
            ? s.crew === 'local'
              ? 'Local 2P'
              : s.crew + ' AI'
            : s.race
              ? 'Time trial'
              : systems[s.system].name}
          {s.fitted.length > 0 && (
            <span className="fitted">{s.fitted.map((f) => upgrades[f].name).join(' · ')}</span>
          )}
          {s.practice ? (
            <span className="earned"> · Practice · No XP</span>
          ) : (
            !paused && <span className="earned"> +{s.earned} XP</span>
          )}
        </p>
        {s.arena ? (
          <div className="match-report">
            {s.arena.pilots.map((p, i) => (
              <article key={i}>
                <h3>
                  {i === 0 ? 'P1' : s.crew === 'local' ? 'P2' : 'CPU'} · {fleet[p.frame].name}
                </h3>
                <strong>
                  {s.arena!.sport
                    ? p.wins + (p.wins === 1 ? ' goal' : ' goals')
                    : s.arena!.coop
                      ? p.kills + ' kills'
                      : p.wins + (p.wins === 1 ? ' round' : ' rounds')}
                </strong>
                <p>
                  {s.arena!.sport
                    ? s.arena!.sport.stats[i].contacts +
                      ' touches · ' +
                      s.arena!.sport.stats[i].saves +
                      ' saves'
                    : p.damage + ' damage · ' + p.dodges + ' dodged'}
                </p>
                <p>
                  {s.arena!.sport
                    ? s.arena!.sport.stats[i].strikes + ' power shots'
                    : (p.shots ? Math.round((p.hits / p.shots) * 100) : 0) + '% accuracy'}{' '}
                  {s.arena!.coop ? '· ' + p.revives + ' revives' : ''}
                </p>
              </article>
            ))}
            <footer>
              {s.arena.coop ? 'Team' : 'P1'} score {points(s.score)} · {Math.floor(s.time)}s{' '}
              {s.arena.siege
                ? ' · ' + s.arena.siege.pulses + ' link bursts'
                : s.arena.coop
                  ? ' · Relay ' + Math.ceil(s.arena.core / 3.2) + '%'
                  : ''}
            </footer>
          </div>
        ) : (
          <>
            <div className="results">
              <div>
                <span>{s.race ? 'Race time' : 'Score'}</span>
                <strong>{s.race ? timecode(s.time) : points(s.score)}</strong>
              </div>
              <div>
                <span>
                  {s.race
                    ? s.newTime
                      ? 'New best'
                      : 'Best time'
                    : s.newRecord
                      ? 'New best'
                      : 'Best score'}
                </span>
                <strong>
                  {s.race
                    ? s.bestTime
                      ? timecode(s.bestTime)
                      : '—'
                    : points(s.practice ? s.best : Math.max(s.score, s.best))}
                </strong>
              </div>
            </div>
            {s.outcome === 'victory' && (
              <div className="reward">
                <Trophy size={15} />{' '}
                {s.mission === 'blitz' ? 'Time bonus' : missions[s.mission].name + ' bonus'} +{s.bonus}
              </div>
            )}
            <div className="stats grid grid-cols-4 text-center">
              {(s.race
                ? [
                    ['Gates', s.race.gates + '/' + finish],
                    ['Perfect', s.race.perfect],
                    ['Lap 1', s.race.lap ? timecode(s.race.lap) : '—'],
                    ['Lap 2', s.race.gates === finish ? timecode(s.time - s.race.lap) : '—'],
                  ]
                : [
                    ['Kills', s.kills],
                    ['Accuracy', s.accuracy + '%'],
                    ['Combo', '×' + s.bestCombo],
                    [
                      'Time',
                      Math.floor(s.time / 60) + ':' + String(Math.floor(s.time % 60)).padStart(2, '0'),
                    ],
                  ]
              ).map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <b>{v}</b>
                </div>
              ))}
            </div>
            {s.race ? (
              <div className="extra-stat">
                Score {points(s.score)} ·{' '}
                {s.race.gates === finish
                  ? s.newTime
                    ? 'New ghost recorded'
                    : 'Race finished'
                  : 'Gate ' + (s.race.gates + 1) + ' of ' + finish}
              </div>
            ) : (
              s.dodges > 0 && <div className="extra-stat">Successful dodges · {s.dodges}</div>
            )}
          </>
        )}
        <StartButton game={game}>
          {paused ? 'Resume' : s.practice ? 'Retry checkpoint' : 'Fly again'}
        </StartButton>
        {!paused && !s.practice && s.replayFrames > 0 && (
          <button className="replay-button" onClick={game.watch}>
            <Video size={19} />
            Watch replay
          </button>
        )}
        {paused && <Options game={game} />}
        <div className="flex items-center justify-between pt-5">
          <button className="text-button" onClick={game.home}>
            <ChevronLeft size={18} />
            Main menu
          </button>
          {paused ? (
            <button className="text-button" onClick={game.restart}>
              <RotateCcw size={17} />
              {s.practice ? 'Retry checkpoint' : 'Restart'}
            </button>
          ) : (
            <span className="text-button">
              <Trophy size={17} />
              {s.mission === 'patrol' ? 'Best wave ' + s.recordWave : 'Wins ' + s.victories[s.mission]}
            </span>
          )}
        </div>
      </section>
    </div>
  )
}
function ControlsPanel({ game, s }: Props) {
  const [binding, setBinding] = useState<Action | null>(null)
  const [tab, setTab] = useState<'keys' | 'pad' | 'touch'>(
    matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys',
  )
  const [error, setError] = useState('')
  const keys = s.settings.keys
  useEffect(() => {
    if (!binding) return
    function listen(e: KeyboardEvent) {
      if (!binding) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.code === 'Escape') {
        setBinding(null)
        setError('')
        return
      }
      if (
        !/^(Key[A-Z]|Digit[0-9]|ShiftLeft|Space|Comma|Period|Slash|Semicolon|Quote|BracketLeft|BracketRight|Minus|Equal)$/.test(
          e.code,
        ) ||
        e.code === 'KeyP'
      ) {
        setError(
          'Choose a letter, number, punctuation key, Space or left Shift. P is reserved for pause.',
        )
        return
      }
      const old = actions.find((a) => keys[a] === e.code)
      const next = { ...keys }
      if (old) next[old] = keys[binding]
      next[binding] = e.code
      game.configure({ keys: next })
      setBinding(null)
      setError('')
    }
    window.addEventListener('keydown', listen, true)
    return () => window.removeEventListener('keydown', listen, true)
  }, [game, keys, binding])
  return (
    <>
      <p className="arena-info">
        <strong>Shared arenas</strong> · Fixed arena controls
        <br />
        P1 turns with A/D, boosts with W and rolls with S. P2 uses ←/→, ↑ and ↓. Steer to arm the
        automatic cannon. In Skyball, roll near the ball for a power shot. On each gamepad, use the left
        stick, LT and RB. Connect a second controller for P2. Other missions use the bindings below.
      </p>
      <div className="tabs flex">
        {(['keys', 'pad', 'touch'] as const).map((t, i) => (
          <button
            key={t}
            className={t === tab ? 'selected' : ''}
            onClick={() => {
              setTab(t)
              setBinding(null)
              setError('')
            }}
          >
            {['Keyboard & mouse', 'Gamepad', 'Touch'][i]}
          </button>
        ))}
      </div>
      {tab === 'keys' ? (
        <>
          <p className="description">
            Move the mouse to steer. Left click fires the cannon. Right click launches a locked missile.
            Select a key to rebind it.
          </p>
          <div className="key-list">
            {actions.map((a) => (
              <div key={a}>
                {labels[a]}
                <button
                  className={binding === a ? 'waiting' : ''}
                  aria-label={'Rebind ' + labels[a]}
                  onClick={() => {
                    setBinding(binding === a ? null : a)
                    setError('')
                  }}
                >
                  {binding === a ? 'Press key' : keyName(keys[a])}
                </button>
              </div>
            ))}
          </div>
          <p className="description">
            {error ||
              (binding
                ? 'Esc cancels. Reusing a key swaps its assignment.'
                : 'Arrow keys also steer and adjust throttle. Esc or P pauses the flight.')}
          </p>
          <button
            className="text-button"
            onClick={() => {
              game.configure({ keys: { ...defaults } })
              setBinding(null)
              setError('')
            }}
          >
            <RotateCcw size={16} />
            Reset keys
          </button>
        </>
      ) : (
        <p className="description">
          {tab === 'pad'
            ? 'Use a standard gamepad. Press A to start. Aim with the left stick and adjust throttle with the D-pad. RT fires, LT boosts, A launches a missile, B releases flares, X activates your special system and Y triggers Focus. RB rolls through incoming fire. Use the D-pad and A for upgrades. Press Start to pause or resume.'
            : 'Use the left stick to point your jet. Drag farther from the center to increase throttle. Hold the crosshair to fire. The smaller buttons trigger a missile, flares, boost, roll, Focus and the special system. Landscape gives you a wider view.'}
        </p>
      )}
      <div className="brief">
        <Crosshair size={21} />
        <p>
          Aim for the cyan lead circle. Fire short bursts to manage heat. A green lock means your missile
          is ready. Use flares against missiles. Fly through green, violet or blue markers for repairs,
          twin cannons or a resupply. Equip a special system in the hangar. Your current system is{' '}
          {systems[s.system].name}. {systems[s.system].text} Focus slows time for three seconds. It
          recharges in 16 seconds of flight and every kill restores another 15%. Roll just before impact
          to avoid damage, cool your cannon and recover boost. In Neon Circuit, line up with the center
          of the gold gates. Only steering, throttle, boost and Focus are active.
        </p>
      </div>
    </>
  )
}
function SettingsPanel({ game, s }: Props) {
  const prefs = s.settings
  return (
    <>
      <div className="subhead">
        <AudioLines size={19} />
        Audio
      </div>
      {(['master', 'engine', 'effects'] as const).map((key, i) => (
        <label className="slider-row" key={key}>
          <span>{['Master', 'Jet engine', 'Effects'][i]}</span>
          <input
            type="range"
            min="0"
            max="100"
            value={Math.round(prefs[key] * 100)}
            onChange={(e) => game.configure({ [key]: Number(e.target.value) / 100, muted: false })}
          />
          <b>{Math.round(prefs[key] * 100)}%</b>
        </label>
      ))}
      <div className="subhead">
        <Settings2 size={19} />
        Flight
      </div>
      {(['mouse', 'invert', 'shake', 'detail', 'fps', 'ghost'] as const).map((key, i) => (
        <label className="toggle-row" key={key}>
          {
            [
              'Mouse steering',
              'Invert vertical aim',
              'Camera shake',
              'Weather, lighting and city detail',
              'Show frame rate',
              'Race against best ghost',
            ][i]
          }
          <input
            type="checkbox"
            checked={prefs[key]}
            onChange={(e) => game.configure({ [key]: e.target.checked })}
          />
        </label>
      ))}
      <div className="mt-6 flex flex-wrap justify-between gap-4">
        <button
          className="text-button"
          onClick={() => game.configure({ ...initial().settings, keys: prefs.keys })}
        >
          <RotateCcw size={16} />
          Restore defaults
        </button>
        {document.fullscreenEnabled && (
          <button className="text-button" onClick={game.fullscreen}>
            <Maximize2 size={16} />
            {s.full ? 'Exit fullscreen' : 'Fullscreen'}
          </button>
        )}
      </div>
    </>
  )
}
function Panel({ game, s }: Props) {
  const controls = s.panel === 'controls'
  const title =
    s.panel === 'career'
      ? 'Pilot log'
      : s.panel === 'hangar'
        ? 'Hangar'
        : s.panel === 'missions' || s.panel === 'arena'
          ? 'Missions'
          : controls
            ? 'Controls'
            : 'Settings'
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className={'sheet panel panel-' + (s.panel === 'arena' ? 'missions' : s.panel)}
      aria-label={title}
      onCancel={() => game.open(null)}
      onClick={(e) => {
        if (e.target === dialog.current) {
          const rect = dialog.current.getBoundingClientRect()
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            game.open(null)
        }
      }}
    >
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-3">
          {controls ? <Keyboard /> : s.panel === 'settings' ? <Settings /> : <Wings />}
          {title}
        </h2>
        <button className="icon-button" aria-label="Close" onClick={() => game.open(null)}>
          <X />
        </button>
      </div>
      {s.panel === 'career' ? (
        <Logbook s={s} game={game} />
      ) : s.panel === 'hangar' ? (
        <Hangar game={game} s={s} />
      ) : s.panel === 'missions' || s.panel === 'arena' ? (
        <Missions game={game} s={s} />
      ) : (
        <>
          {controls ? <ControlsPanel s={s} game={game} /> : <SettingsPanel s={s} game={game} />}
          <button className="done" onClick={() => game.open(null)}>
            Done
          </button>
        </>
      )}
    </dialog>
  )
}
export function App({ game }: { game: Game }) {
  const s = useSyncExternalStore(game.subscribe, game.getSnapshot)
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (s.phase === 'replay') {
        if (e.repeat) return
        if (e.code === 'Escape') game.home()
        if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault()
          game.playPause()
        }
        return
      }
      if (e.repeat || s.panel || s.phase === 'playing' || s.phase === 'refit') return
      if (s.phase === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
        game.start()
        return
      }
      if (e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
      if (e.code === 'Enter') {
        e.preventDefault()
        game.start()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [game, s.phase, s.panel])
  return (
    <>
      {s.phase === 'menu' ? (
        <MainMenu game={game} s={s} />
      ) : s.phase === 'replay' ? (
        <Replay s={s} game={game} />
      ) : s.phase === 'refit' ? (
        <Refit game={game} s={s} />
      ) : s.phase === 'playing' ? (
        <Hud game={game} s={s} />
      ) : (
        <Debrief game={game} s={s} />
      )}
      {s.practice && s.phase === 'playing' && <div className="practice-tag">Practice</div>}
      {s.panel && <Panel game={game} s={s} />}
      {(s.notice || !s.persisted) && (
        <div className="toast">
          <Shield size={16} />
          {s.notice || 'Storage unavailable. Records will last for this tab only.'}
        </div>
      )}
    </>
  )
}
