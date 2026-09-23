import { useEffect, useRef, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useStars } from '../../hooks/useStars'
import { useCreature } from '../../hooks/useCreature'
import { usePersistentState } from '../../lib/storage'
import { dowOf, todayIso } from '../../lib/date'
import { CBSound } from '../../lib/audio'
import { CB, CBBurst, CBCaption, CBConfetti, CBCrewDot, CBSprite, cbPanel } from '../../design-system'
import { hashStr } from '../../lib/hash'
import { RocketArt } from '../quests/RocketArt'
import { clipFor, speciesFor } from '../creature/species'
import { formatClock, MISSION_MODES, type MissionMode } from './modes'

const MODE_ICON_SIZES = ['text-2xl', 'text-3xl', 'text-4xl', 'text-5xl']

type Phase = 'idle' | 'running' | 'paused' | 'done'

interface LogEntry {
  pilotId: string
  modeId: MissionMode['id']
  minutes: number
  stars: number
  at: string
}

export function FocusPage() {
  const { children: crew } = useFamily()
  const { parentMode } = useAppSettings()
  const stars = useStars()
  const { creatureFor } = useCreature()

  const [pilotId, setPilotId] = useState<string | null>(crew[0]?.id ?? null)
  const [modeId, setModeId] = useState<MissionMode['id']>('quick')
  const [phase, setPhase] = useState<Phase>('idle')
  const [remainingMs, setRemainingMs] = useState(0)
  const [showConfetti, setShowConfetti] = useState(false)
  const [wins, setWins] = useState<Record<string, number>>({})
  const [log, setLog] = usePersistentState<LogEntry[]>('st_focus_log', [])

  const endsAtRef = useRef<number | null>(null)
  const pausedRemainingRef = useRef(0)
  const firedRef = useRef(false)

  const mode = MISSION_MODES.find((m) => m.id === modeId)!
  const pilot = crew.find((c) => c.id === pilotId)
  const buddy = pilotId ? creatureFor(pilotId) : undefined
  const buddySpecies = buddy ? speciesFor(buddy.speciesKey) : undefined
  const displayMs = phase === 'idle' ? mode.minutes * 60_000 : remainingMs
  const elapsedFraction = 1 - displayMs / (mode.minutes * 60_000)
  // Explicit rather than trusting elapsedFraction to land exactly on 1 once remainingMs
  // hits 0 — the wake's completeness must never be ambiguous.
  const fill = phase === 'done' ? 1 : Math.min(1, Math.max(0, elapsedFraction))
  const fillPercent = Math.round(fill * 100)

  const finish = () => {
    if (firedRef.current) return
    firedRef.current = true
    endsAtRef.current = null
    setRemainingMs(0)
    setPhase('done')
    CBSound.play('fanfare')
    if (pilotId) {
      setWins((w) => ({ ...w, [pilotId]: (w[pilotId] ?? 0) + 1 }))
      stars.addBonusStars(pilotId, mode.stars, dowOf(), todayIso())
      setLog((prev) =>
        [{ pilotId, modeId, minutes: mode.minutes, stars: mode.stars, at: new Date().toISOString() }, ...prev].slice(0, 6),
      )
    }
    setShowConfetti(true)
  }

  // The 250ms tick — only runs while a mission is actually counting down.
  useEffect(() => {
    if (phase !== 'running') return
    const tick = () => {
      if (endsAtRef.current == null) return
      const remaining = endsAtRef.current - Date.now()
      if (remaining <= 0) {
        setRemainingMs(0)
        finish()
      } else {
        setRemainingMs(remaining)
      }
    }
    tick()
    const id = window.setInterval(tick, 250)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- finish is stable enough for this effect's purpose; re-running it on every finish identity change would restart the interval unnecessarily
  }, [phase])

  useEffect(() => {
    if (!showConfetti) return
    const t = window.setTimeout(() => setShowConfetti(false), 1500)
    return () => window.clearTimeout(t)
  }, [showConfetti])

  function launch() {
    if (!pilotId) return
    firedRef.current = false
    endsAtRef.current = Date.now() + mode.minutes * 60_000
    setRemainingMs(mode.minutes * 60_000)
    setPhase('running')
    CBSound.play('whoosh')
  }

  function pause() {
    if (endsAtRef.current == null) return
    pausedRemainingRef.current = Math.max(0, endsAtRef.current - Date.now())
    endsAtRef.current = null
    setPhase('paused')
  }

  function resume() {
    endsAtRef.current = Date.now() + pausedRemainingRef.current
    setPhase('running')
    CBSound.play('whoosh')
  }

  function reset() {
    endsAtRef.current = null
    firedRef.current = false
    setRemainingMs(0)
    setPhase('idle')
    CBSound.play('unpop')
  }

  function selectMode(id: MissionMode['id']) {
    if (phase !== 'idle') return
    setModeId(id)
  }

  return (
    <div className="mx-auto max-w-xl">
      <fieldset className="mb-4 disabled:opacity-50" disabled={phase !== 'idle'}>
        <legend className="mb-1 font-body text-sm font-bold">Pilot</legend>
        <div className="flex gap-2" role="group" aria-label="Pilot">
          {crew.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setPilotId(c.id)}
              aria-pressed={pilotId === c.id}
              title={c.name}
              className="cb-bump"
            >
              <CBCrewDot
                child={c}
                size={44}
                ring={pilotId === c.id ? CB.yellow : undefined}
                celebrateSignal={wins[c.id] ?? 0}
              />
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mb-4 disabled:opacity-50" disabled={phase !== 'idle'}>
        <legend className="mb-1 font-body text-sm font-bold">Mission</legend>
        <div className="flex gap-2" role="group" aria-label="Mission">
          {MISSION_MODES.map((m, i) => {
            const selected = modeId === m.id
            const tilt = (hashStr(m.id) % 5) - 2
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => selectMode(m.id)}
                aria-pressed={selected}
                aria-label={`${m.label} mission, ${m.minutes} minutes, ${m.stars} stars`}
                data-mode={m.id}
                style={{
                  ...cbPanel({ background: m.color, padding: '10px 6px' }),
                  transform: `rotate(${tilt}deg)${selected ? ' scale(1.06)' : ''}`,
                  // A boxShadow ring (not outline) so it never masks the native
                  // :focus-visible outline; keeps cbPanel's own offset shadow as the
                  // last layer so the panel doesn't go flat when selected.
                  boxShadow: selected
                    ? `0 0 0 4px ${CB.paperHi}, 0 0 0 8px ${CB.ink}, 5px 5px 0 0 ${CB.ink}`
                    : undefined,
                  // Only dim unselected modes while idle — once a mission is running,
                  // dimming comes solely from disabled:opacity-40, so the selected
                  // mode never ends up fainter than the ones you can't pick anymore.
                  opacity: !selected && phase === 'idle' ? 0.82 : undefined,
                }}
                className="relative flex flex-1 flex-col items-center gap-1 font-display disabled:opacity-40 cb-raise"
              >
                <span aria-hidden className={`leading-none ${MODE_ICON_SIZES[i]}`}>
                  {m.icon}
                </span>
                <CBBurst
                  size={40 + i * 6}
                  fill={CB.paperHi}
                  textColor={CB.ink}
                  text={`★${m.stars}`}
                  fontSize={12 + i}
                  spikes={8 + i * 2}
                  rot={-6 + i * 4}
                />
                <span className="text-[10px] tracking-wide text-cb-ink">
                  {m.label} · {m.minutes}m
                </span>
              </button>
            )
          })}
        </div>
      </fieldset>

      <div className="relative overflow-hidden text-center" style={cbPanel({ background: CB.blue, padding: 24 })}>
        <div className="flex items-center justify-center gap-4">
          <p className="font-display text-6xl text-white">{formatClock(displayMs)}</p>
          {buddy && buddySpecies && (
            <div
              data-testid="focus-buddy"
              data-species={buddySpecies.key}
              aria-label={`${buddy.name} the ${buddySpecies.name} is keeping you company`}
              role="img"
              className="shrink-0"
              style={{ imageRendering: 'pixelated' }}
            >
              <CBSprite
                clip={clipFor(buddySpecies, 'idle')}
                fallback={buddySpecies.emoji}
                alt=""
                scale={clipFor(buddySpecies, 'idle').frameWidth >= 128 ? 0.5 : 2}
              />
            </div>
          )}
        </div>
        <div
          className="relative mx-auto mt-4 h-4 w-full max-w-xs border-[3px] border-cb-ink"
          style={{ background: `${CB.paperHi}33` }}
          role="progressbar"
          aria-label="Mission progress"
          aria-valuenow={fillPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuetext={`${fillPercent} percent`}
        >
          {/* Wake fill — dual-encodes progress with the rocket's position so a pre-reader
              can read "more yellow = more done" without the MM:SS digits. scaleX (never
              width/left) composites on the GPU; transition collapses under
              prefers-reduced-motion via the global rule, so the fill still snaps to the
              correct state instead of animating. */}
          <div
            data-testid="focus-wake"
            aria-hidden
            className="absolute inset-y-0 left-0 w-full origin-left"
            style={{
              background: `linear-gradient(90deg, ${CB.orange}, ${CB.yellow})`,
              transform: `scaleX(${fill})`,
              transition: 'transform 250ms linear',
            }}
          />
          {/* translateX(pct%) of the full-width wrapper composites on the GPU — this
              transition runs every 250ms tick for up to 25 minutes, so no layout props. */}
          <div
            className="pointer-events-none absolute inset-x-0 -top-5"
            style={{
              transform: `translateX(${Math.min(100, Math.max(0, elapsedFraction * 100))}%)`,
              transition: 'transform 250ms linear',
            }}
          >
            <div className="absolute -left-[13px]">
              <RocketArt size={26} />
            </div>
          </div>
        </div>

        {phase === 'done' && pilot && (
          <div className="mt-4 flex flex-col items-center gap-1" data-testid="focus-complete-stamp">
            <CBBurst size={124} fill={CB.yellow} textColor={CB.ink} text={`★+${mode.stars}`} fontSize={30} rot={-7} spikes={14} slap />
            <p className="font-display text-lg text-white">MISSION COMPLETE, {pilot.name.toUpperCase()}!</p>
          </div>
        )}

        <div className="mt-5 flex justify-center gap-2">
          {phase === 'idle' && (
            <button
              type="button"
              onClick={launch}
              disabled={!pilotId}
              className="border-[3px] border-cb-ink bg-cb-yellow px-6 py-2 font-display disabled:opacity-40 cb-raise"
            >
              🚀 LAUNCH
            </button>
          )}
          {phase === 'running' && (
            <>
              <button type="button" onClick={pause} className="border-[3px] border-cb-ink bg-cb-paper-hi px-4 py-2 font-display cb-raise">
                ⏸ PAUSE
              </button>
              <button type="button" onClick={reset} className="border-[3px] border-cb-ink bg-cb-paper-hi px-4 py-2 font-display cb-raise">
                ↺ RESET
              </button>
              {parentMode && (
                <button
                  type="button"
                  onClick={finish}
                  title="Skip (parent mode demo affordance)"
                  className="border-[3px] border-cb-ink bg-cb-paper-hi px-4 py-2 font-display cb-raise"
                >
                  ⏩ SKIP
                </button>
              )}
            </>
          )}
          {phase === 'paused' && (
            <>
              <button type="button" onClick={resume} className="border-[3px] border-cb-ink bg-cb-yellow px-4 py-2 font-display cb-raise">
                ▶ RESUME
              </button>
              <button type="button" onClick={reset} className="border-[3px] border-cb-ink bg-cb-paper-hi px-4 py-2 font-display cb-raise">
                ↺ RESET
              </button>
            </>
          )}
          {phase === 'done' && (
            <button type="button" onClick={reset} className="border-[3px] border-cb-ink bg-cb-yellow px-6 py-2 font-display cb-raise">
              🚀 LAUNCH AGAIN
            </button>
          )}
        </div>
      </div>

      {log.length > 0 && (
        <div className="mt-4">
          <CBCaption rot={-1}>MISSION LOG</CBCaption>
          <ul className="mt-2 flex flex-col gap-1">
            {log.map((entry, i) => {
              const entryPilot = crew.find((c) => c.id === entry.pilotId)
              return (
                <li key={i} className="font-body text-sm" style={cbPanel({ padding: '8px 12px', background: CB.paperHi })}>
                  {entryPilot?.name ?? 'Someone'} · {entry.minutes}m · ★{entry.stars}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {showConfetti && <CBConfetti />}
    </div>
  )
}
