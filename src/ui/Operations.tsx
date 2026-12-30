import { useEffect } from 'react'
import {
  Award,
  ChevronsUp,
  Check,
  ChevronLeft,
  RadioTower,
  Target,
  Crosshair,
  Snowflake,
  LockKeyhole,
  Signal,
} from 'lucide-react'
import { chapters, fields, upgrades, regions } from '../data/operations'
import { rankFor, ranks, awards } from '../persistence/career'
import type { Game, Snapshot } from './bridge'
type Props = { game: Game; s: Snapshot }

export function RankButton({ s, game }: Props) {
  const rank = rankFor(s.career.xp)
  return (
    <button
      className="rank-button"
      aria-label="Pilot log"
      title="Pilot log"
      onClick={() => game.open('career')}
    >
      <ChevronsUp />
      <span>
        <small>Pilot log</small>
        {ranks[rank][0]}
      </span>
    </button>
  )
}
export function Logbook({ game, s }: Props) {
  const log = s.career
  const rank = rankFor(log.xp)
  const next = ranks[rank + 1],
    current = ranks[rank]
  const progress = next ? (log.xp - current[1]) / (next[1] - current[1]) : 1
  const medals = awards(log, s.victories)
  return (
    <>
      <section className="rank-strip">
        <div>
          <ChevronsUp />
          <strong>{current[0]}</strong>
          <b>{log.xp.toLocaleString()} XP</b>
        </div>
        <i>
          <b style={{ width: progress * 100 + '%' }} />
        </i>
        <span>
          {next ? (next[1] - log.xp).toLocaleString() + ' XP to ' + next[0] : 'Highest rank achieved'}
        </span>
      </section>
      {s.replayFrames > 0 && (
        <button className="replay-button" onClick={game.watch}>
          Watch last flight · {Math.round(s.replayFrames / 60)}s
        </button>
      )}
      <div className="log-summary">
        {[
          ['Flights', log.sorties],
          ['Kills', log.kills],
          ['Best chain', '×' + log.combo],
          ['Air time', Math.floor(log.seconds / 60) + 'm ' + (log.seconds % 60) + 's'],
        ].map(([key, value]) => (
          <div key={key}>
            <span>{key}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <h3 className="ops-title">
        <Award size={18} /> Decorations · {medals.filter((m) => m[2]).length} / {medals.length}
      </h3>
      <div className="award-board">
        {medals.map(([name, condition, won]) => (
          <section className={won ? 'won' : ''} key={name}>
            {won ? <Award /> : <LockKeyhole />}
            <div>
              <strong>{name}</strong>
              <p>{condition}</p>
            </div>
          </section>
        ))}
      </div>
      <p className="description log-note">
        Earn 1 XP for every 10 points and 250 XP for a victory. Your log is saved in this browser.
      </p>
    </>
  )
}
const icons = { reactor: RadioTower, seeker: Target, cannon: Crosshair, coolant: Snowflake }
export function Refit({ game, s }: Props) {
  const chapter = chapters[s.wave]
  const choices = fields.filter((k) => !s.fitted.includes(k))
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return
      const item = choices[Number(e.key) - 1]
      if (item) {
        e.preventDefault()
        game.refit(item)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choices, game])
  return (
    <div className="shade">
      <section className="sheet refit">
        <div className="ops-title">
          <Check />
          Leg 0{s.wave} complete · Stormfront
        </div>
        <h2>Choose an upgrade</h2>
        <p className="description">
          Full shields and ammunition restored on launch. Your crew will repair up to 25 hull points.
        </p>
        <div className="fit-grid">
          {choices.map((f, i) => {
            const Icon = icons[f]
            return (
              <button
                key={f}
                className={s.refitIndex === i ? 'highlight' : ''}
                onClick={() => game.refit(f)}
              >
                <kbd>{i + 1}</kbd>
                <Icon />
                <strong>{upgrades[f].name}</strong>
                <p>{upgrades[f].text}</p>
              </button>
            )
          })}
        </div>
        <div className={'stage-shot ' + chapter.zone}>
          <span>
            <Signal size={17} />
            Next · {regions[chapter.zone].name}
          </span>
          <strong>{chapter.title}</strong>
          <p>{chapter.goal}</p>
        </div>
        <button className="text-button" onClick={game.home}>
          <ChevronLeft size={16} />
          End flight
        </button>
      </section>
    </div>
  )
}
