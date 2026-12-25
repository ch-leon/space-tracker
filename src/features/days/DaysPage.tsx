import { useEffect, useMemo, useRef, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useStars } from '../../hooks/useStars'
import { usePersistentState } from '../../lib/storage'
import { dowOf, fullDayName, todayIso, yesterdayTodayTomorrow } from '../../lib/date'
import { CBSound } from '../../lib/audio'
import { speak, stopSpeaking } from '../../lib/speech'
import { MC, MC_BLOCKS, CBBurst, CBCaption, CBConfetti, CBCrewDot, CBDots, mcPanel, textOn } from '../../design-system'
import { resolveStickerSet } from './dayStickers'
import type { DayOfWeek } from '../../types'

type SlotId = 'yesterday' | 'today' | 'tomorrow'
const SLOTS: { id: SlotId; label: string }[] = [
  { id: 'yesterday', label: 'YESTERDAY' },
  { id: 'today', label: 'TODAY' },
  { id: 'tomorrow', label: 'TOMORROW' },
]

const WIN_STARS = 5

// Fixed 3-letter months for the postcard stamp — ICU short months vary by runtime ("SEPT").
const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const

// Pre-reader onboarding (issue #86): a short Yesterday/Today/Tomorrow tutorial, spoken
// once per child profile. Exported so the test suite can assert on the exact text.
export const DAYS_TUTORIAL_TEXT = 'Put the days in order! Yesterday, today, tomorrow. Tap a sticker, then tap a box.'

export function DaysPage() {
  const { children: crew } = useFamily()
  const { soundEnabled, stickerSeason } = useAppSettings()
  const stars = useStars()
  const set = useMemo(() => resolveStickerSet(stickerSeason), [stickerSeason])
  const [playerId, setPlayerId] = useState<string | null>(crew[0]?.id ?? null)
  const [daysWins, setDaysWins] = usePersistentState<Record<string, string[]>>('st_days_wins', {})
  // First-run spoken tutorial (issue #86): once per child profile, never re-spoken once
  // it has actually been queued. Keyed by playerId rather than date/session so each kid
  // gets their own onboarding regardless of who played last.
  const [tutorialSpoken, setTutorialSpoken] = usePersistentState<Record<string, true>>('st_days_tutorial_spoken', {})

  const [slots, setSlots] = useState<Record<SlotId, DayOfWeek | null>>({ yesterday: null, today: null, tomorrow: null })
  const [held, setHeld] = useState<DayOfWeek | null>(null)
  const [status, setStatus] = useState<'idle' | 'wrong' | 'won'>('idle')
  // Drives the shake class; cleared by onAnimationEnd so a repeat wrong answer
  // restarts the keyframes without remounting (and blurring) the slot buttons.
  const [shaking, setShaking] = useState(false)
  // Freezes the "already won today" verdict for the win-message JSX at the moment of
  // THIS check. Without this, the message would re-derive from `alreadyWonToday` on
  // re-render — which by then reflects the win this very check just recorded — so a
  // genuine first win would incorrectly read back as "already earned".
  const [wonWithoutNewStars, setWonWithoutNewStars] = useState(false)

  const answer = useMemo(() => yesterdayTodayTomorrow(), [])
  // The postcard's date stamp — computed once so it doesn't drift across a re-render
  // mid-session (e.g. a check that lands right on a local-midnight boundary).
  const dateStamp = useMemo(() => {
    const now = new Date()
    return `${dowOf(now).toUpperCase()} · ${now.getDate()} ${MONTHS_SHORT[now.getMonth()]}`
  }, [])
  const date = todayIso()
  const alreadyWonToday = playerId ? (daysWins[date] ?? []).includes(playerId) : false

  // Tracks {playerId -> soundEnabled} pairs already attempted this mount, so a dependency
  // change that doesn't actually alter enablement (e.g. a re-render sandwiched around the
  // setTutorialSpoken update below) can't fire `speak` twice for the same child before the
  // persisted flag has had a chance to land. Deliberately NOT reset per playerId once sound
  // toggles on, since a fresh soundEnabled value is a legitimate retry (mute -> unmute).
  const tutorialAttemptRef = useRef<Map<string, boolean>>(new Map())

  useEffect(() => {
    if (!playerId) return
    if (tutorialSpoken[playerId]) return
    if (tutorialAttemptRef.current.get(playerId) === soundEnabled) return
    tutorialAttemptRef.current.set(playerId, soundEnabled)
    // Burn the flag only when the browser actually STARTS speaking (`onStart`), never on
    // queueing: sound off / speech unavailable / an utterance silently dropped outside a user
    // gesture (iOS, Chrome without activation) must not mark the tutorial as delivered, so it
    // still plays once on a later visit (the "skip/mute via sound toggle" behaviour).
    speak(DAYS_TUTORIAL_TEXT, {
      enabled: soundEnabled,
      onStart: () => setTutorialSpoken((prev) => ({ ...prev, [playerId]: true })),
    })
  }, [playerId, soundEnabled, tutorialSpoken, setTutorialSpoken])

  // Leaving the Days page mid-utterance shouldn't keep talking over whatever screen
  // comes next. Clearing the attempt map lets a remount retry — this is what makes the
  // tutorial audible under StrictMode's dev double-invoke (mount → cleanup → mount).
  useEffect(() => {
    return () => {
      stopSpeaking()
      tutorialAttemptRef.current.clear()
    }
  }, [])

  function checkBoard(next: Record<SlotId, DayOfWeek | null>) {
    if (!next.yesterday || !next.today || !next.tomorrow) return // not full yet
    const correct = next.yesterday === answer.yesterday && next.today === answer.today && next.tomorrow === answer.tomorrow
    if (correct) {
      const alreadyWonBeforeThisCheck = alreadyWonToday // read before any state mutation below
      setStatus('won')
      setWonWithoutNewStars(alreadyWonBeforeThisCheck)
      CBSound.play('tada')
      speak(`${fullDayName(next.yesterday)}, ${fullDayName(next.today)}, ${fullDayName(next.tomorrow)}!`, { enabled: soundEnabled })
      if (playerId && !alreadyWonBeforeThisCheck) {
        stars.addBonusStars(playerId, WIN_STARS, dowOf(), date)
        setDaysWins((prev) => ({ ...prev, [date]: [...(prev[date] ?? []), playerId] }))
      }
    } else {
      setStatus('wrong')
      setShaking(true)
      CBSound.play('nope')
    }
  }

  function tapTray(day: DayOfWeek) {
    if (status === 'won') return
    const next = held === day ? null : day // tapping the held one again cancels
    setHeld(next)
    if (next) speak(fullDayName(next), { enabled: soundEnabled })
  }

  function tapSlot(slotId: SlotId) {
    if (status === 'won') return
    const current = slots[slotId]
    if (held) {
      // Place — if the slot was already occupied, its day goes back to "held" (swap).
      const next = { ...slots, [slotId]: held }
      setSlots(next)
      setHeld(current ?? null)
      setStatus('idle')
      CBSound.play('pop')
      speak(fullDayName(held), { enabled: soundEnabled })
      checkBoard(next)
    } else if (current) {
      // Nothing held — tapping a filled slot lifts it back out (a pick, so say its name).
      setSlots((prev) => ({ ...prev, [slotId]: null }))
      setHeld(current)
      setStatus('idle')
      speak(fullDayName(current), { enabled: soundEnabled })
    }
  }

  function reset() {
    setSlots({ yesterday: null, today: null, tomorrow: null })
    setHeld(null)
    setStatus('idle')
  }

  const placedDays = new Set(Object.values(slots).filter((d): d is DayOfWeek => d !== null))
  const tray = set.stickers.filter((s) => !placedDays.has(s.day))

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center gap-4 p-1" role="group" aria-label="Player">
        <span className="font-body text-sm font-bold">Playing as:</span>
        {crew.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setPlayerId(c.id)}
            aria-pressed={playerId === c.id}
            title={c.name}
            aria-label={c.name}
            className="cb-bump flex flex-col items-center gap-1"
          >
            <CBCrewDot child={c} size={52} selected={playerId === c.id} />
            <span className="mt-1 font-body text-xs font-bold">{c.name}</span>
          </button>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <CBCaption rot={-1.5}>PUT THE DAYS IN ORDER!</CBCaption>
        <span className="font-body text-sm font-bold text-mc-mute">Tap a sticker, then tap a box.</span>
      </div>

      <div
        className={`grid grid-cols-3 gap-3 ${shaking ? 'animate-[cb-shake_0.5s]' : ''}`}
        onAnimationEnd={() => setShaking(false)}
        style={mcPanel({ padding: 20, background: MC.core })}
      >
        {SLOTS.map(({ id, label }) => {
          const dayInSlot = slots[id]
          const sticker = dayInSlot ? set.stickers.find((s) => s.day === dayInSlot) : undefined
          return (
            <button
              key={id}
              type="button"
              onClick={() => tapSlot(id)}
              aria-label={`${label} slot${sticker ? `, ${sticker.day}` : ', empty'}`}
              className={`flex h-28 flex-col items-center justify-center gap-1 rounded-xl border-2 cb-lift ${id === 'today' ? 'border-mc-gold' : 'border-white/60'}`}
              style={{ background: sticker ? sticker.color : `${MC.paperHi}26` }}
            >
              <span className="font-display text-xs" style={{ color: sticker ? textOn(sticker.color) : MC.ink }}>
                {label}
              </span>
              <span className="text-3xl">{sticker?.emoji ?? ''}</span>
              {/* Keep the day name on the placed sticker — checking the answer must be
                  recognition, not recall of an arbitrary emoji↔day pairing. */}
              {sticker && (
                <span className="font-body text-xs font-bold" style={{ color: textOn(sticker.color) }}>
                  {sticker.day.toUpperCase()}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {status === 'wrong' && (
        <p role="alert" className="mt-3 text-center font-display text-lg text-mc-night">
          NOT IN ORDER YET
        </p>
      )}

      {status === 'won' && (
        <div className="mt-3 flex flex-col items-center text-center">
          {wonWithoutNewStars ? (
            // Replay win: already earned today's stars — a smaller, non-slapped burst so
            // it doesn't re-fire the big first-win beat (no postcard, no confetti either).
            <CBBurst size={72} fill={MC.core} textColor={MC.paperHi} text={'NICE\nREPLAY!'} fontSize={13} rot={3} />
          ) : (
            <>
              {/* The game's climax gets the same slap-burst weight as a completed quest —
                  it shouldn't celebrate more quietly than the routine's smallest beat. */}
              <CBBurst size={110} fill={MC_BLOCKS.afternoon} textColor={MC.ink} text={`AMAZING!\n★ +${WIN_STARS}`} fontSize={16} rot={-4} slap />
              <div
                data-testid="days-postcard"
                className="relative mt-3 inline-flex flex-col items-center gap-1"
                style={mcPanel({ padding: 14, background: MC.gold })}
              >
                <CBDots />
                <CBCaption rot={-2}>TIME EXPLORER!</CBCaption>
                <div className="relative flex items-center gap-3">
                  {(['yesterday', 'today', 'tomorrow'] as const).map((slotId) => {
                    const day = answer[slotId]
                    const sticker = set.stickers.find((s) => s.day === day)
                    return (
                      <span key={slotId} className="relative flex flex-col items-center">
                        <span className="text-2xl">{sticker?.emoji}</span>
                        <span
                          className={`font-display text-[10px] ${slotId === 'today' ? 'border-b-2 border-mc-ink' : ''}`}
                        >
                          {fullDayName(day).toUpperCase()}
                        </span>
                      </span>
                    )
                  })}
                </div>
                <span className="relative font-body text-xs font-bold text-mc-ink">{dateStamp}</span>
                <div className="absolute -right-3 -top-3">
                  <CBBurst size={54} fill={MC.night} text="★" fontSize={22} rot={12} slap />
                </div>
              </div>
            </>
          )}
          {wonWithoutNewStars && (
            <p className="mt-1 font-body text-xs text-mc-mute">(Already earned today's stars — nice replay though!)</p>
          )}
        </div>
      )}

      <div className="mt-3 flex justify-center">
        <CBCaption rot={1.5} color={MC.paperHi}>
          {set.emoji} {set.label} STICKERS
        </CBCaption>
      </div>

      <div className="mt-3 flex flex-wrap justify-center gap-3" role="group" aria-label="Day tray" data-sticker-set={set.id}>
        {tray.map((s) => (
          <button
            key={s.day}
            type="button"
            onClick={() => tapTray(s.day)}
            aria-pressed={held === s.day}
            title={s.day}
            className="flex h-16 w-16 flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-mc-ink text-xs font-bold cb-lift"
            style={{
              background: s.color,
              color: textOn(s.color),
              transform: held === s.day ? 'translateY(-8px) scale(1.08)' : undefined,
              transition: 'transform 150ms var(--ease-cb-out)',
            }}
          >
            <span className="text-2xl">{s.emoji}</span>
            {s.day.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="mt-6 flex justify-center">
        <button type="button" onClick={reset} className="rounded-xl border-2 border-mc-ink bg-mc-paper-hi px-4 py-2 font-display cb-raise">
          ↺ RESET
        </button>
      </div>

      {/* Confetti fires only on a genuine first win — a replay stays quieter, matching the
          smaller burst above, and doesn't re-fire the big beat. */}
      {status === 'won' && !wonWithoutNewStars && <CBConfetti />}
    </div>
  )
}
