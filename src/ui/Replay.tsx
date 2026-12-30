import { Camera, Aperture, Play, Pause, RotateCcw, X, Video } from 'lucide-react'
import { missions } from '../data/flight'
import { STEP } from '../core/game-loop'
import type { Game, Snapshot } from './bridge'

const clock = (frame: number) => {
  const n = Math.floor(frame * STEP)
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}
export function Replay({ game, s }: { game: Game; s: Snapshot }) {
  const end = s.replayCursor === s.replayFrames
  const Icon = end ? RotateCcw : s.replayPaused ? Play : Pause
  return (
    <section className="playback">
      <div className="review-title">
        <Video size={19} /> {s.demoFlight ? 'Demo' : 'Replay'}{' '}
        <span>{missions[s.replayMission!].name}</span>
      </div>
      <button className="exit-watch" onClick={game.home}>
        <X size={18} /> Exit replay
      </button>
      <div className="review-bar">
        <div className="lens-row">
          <button onClick={game.cycleLens} title="Switch camera">
            <Aperture size={17} />
            {s.lens} cam
          </button>
          <button
            className="take-over"
            onClick={game.practice}
            disabled={!s.canPractice}
            title={
              s.canPractice
                ? 'Practice from this point without affecting your record'
                : 'Seek to a point during flight'
            }
          >
            Practice here
          </button>
          <button onClick={game.saveFrame} title="Download current frame as PNG">
            <Camera size={17} /> Save frame
          </button>
        </div>
        <div className="review-top">
          <span>
            {s.arena
              ? s.arena.siege
                ? 'Stage ' + s.wave + ' / 3'
                : s.arena.sport
                  ? 'Goals ' + s.arena.pilots.map((p) => p.wins).join('–')
                  : s.arena.coop
                    ? 'Wave ' + s.wave + ' · ' + s.arena.left + ' left'
                    : 'Rounds ' + s.arena.pilots.map((p) => p.wins).join('–')
              : s.race
                ? 'Gate ' + s.race.gates + '/18'
                : s.kills + ' kills'}{' '}
            · {s.score.toLocaleString()} pts
          </span>
          {s.highlights.length > 0 && !s.replayClipped ? (
            <select
              className="chapters"
              aria-label="Jump to highlight"
              value=""
              onChange={(e) => {
                if (e.target.value === '') return
                game.pause()
                game.seek(Number(e.target.value))
              }}
            >
              <option value="" disabled>
                Highlights
              </option>
              {s.highlights.map(({ label, frame }) => (
                <option key={frame} value={frame}>
                  {clock(frame)} · {label}
                </option>
              ))}
            </select>
          ) : (
            <span>
              {s.replayClipped
                ? 'First 15 minutes'
                : end
                  ? 'End of recording'
                  : s.replayPaused
                    ? 'Paused'
                    : 'Flight time'}
            </span>
          )}
          <time>
            {clock(s.replayCursor)} / {clock(s.replayFrames)}
          </time>
        </div>
        <div className="review-controls">
          <button
            className="resume-review"
            onClick={game.playPause}
            aria-label={end ? 'Replay again' : s.replayPaused ? 'Play replay' : 'Pause replay'}
          >
            <Icon size={20} />
          </button>
          <input
            aria-label="Replay timeline"
            type="range"
            min="0"
            max={s.replayFrames}
            value={s.replayCursor}
            onChange={(e) => game.seek(e.currentTarget.valueAsNumber)}
          />
          {[0.5, 1, 2].map((n) => (
            <button key={n} aria-pressed={s.replayRate === n} onClick={() => game.rate(n)}>
              {n}×
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
