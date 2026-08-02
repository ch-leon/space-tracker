import { useEffect, useRef, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { useStarLedger } from '../../contexts/StarLedgerContext'
import { useStars } from '../../hooks/useStars'
import { useCreature } from '../../hooks/useCreature'
import { CARE_COSTS, LOW_STAT_THRESHOLD, STAT_FOR_ACTION, STAT_MAX, moodFor, type CreatureMood } from '../../lib/creature'
import { availableCharges, returnAtIso } from '../../lib/adventure'
import { todayIso, dowOf } from '../../lib/date'
import { CBSound } from '../../lib/audio'
import { CB, CBCaption, CBCrewDot, CBDots, CBSprite, cbPanel } from '../../design-system'
import { StarterPicker } from './StarterPicker'
import { DestinationPicker } from './DestinationPicker'
import { Postcard } from './Postcard'
import { KeepsakeShelf } from './KeepsakeShelf'
import { destinationFor } from './destinations'
import { clipFor, speciesFor, type ClipName } from './species'
import type { CareAction } from '../../types'

const MOOD_CLIP: Record<CreatureMood, ClipName> = { happy: 'idle', hungry: 'sad', dirty: 'sad', tired: 'sleep' }
const ACTION_CLIP: Record<CareAction, ClipName> = { feed: 'eat', clean: 'clean', train: 'train' }
const ACTION_SOUND: Record<CareAction, 'pop' | 'whoosh' | 'tada'> = { feed: 'pop', clean: 'whoosh', train: 'tada' }
const MOOD_LABEL: Record<CreatureMood, string> = { happy: 'FEELING GREAT!', hungry: 'SO HUNGRY…', dirty: 'NEEDS A BATH!', tired: 'SO SLEEPY…' }

const ACTIONS: { action: CareAction; label: string; icon: string; color: string }[] = [
  { action: 'feed', label: 'FEED', icon: '🍎', color: CB.red },
  { action: 'clean', label: 'CLEAN', icon: '🫧', color: CB.blue },
  { action: 'train', label: 'TRAIN', icon: '🏋️', color: CB.green },
]

interface StatBarProps {
  label: string
  value: number
  color: string
}

function StatBar({ label, value, color }: StatBarProps) {
  return (
    <div>
      <div className="mb-1 flex justify-between font-display text-sm uppercase tracking-wide text-cb-ink">
        <span>{label}</span>
        <span>{Math.round(value)}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={STAT_MAX}
        className="h-5 border-[3px] border-cb-ink bg-cb-paper-hi"
      >
        <div className="h-full" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  )
}

export function CreaturePage() {
  const { children: crew, activities, completions } = useFamily()
  const { addCareSpend } = useStarLedger()
  const stars = useStars()
  const { creatureFor, adopt, logCare, statsFor, depart, activeTripFor, pendingPostcardFor, markPostcardSeen, adventures, nowIso } = useCreature()

  const [heroId, setHeroId] = useState<string | null>(crew[0]?.id ?? null)
  const [transientClip, setTransientClip] = useState<ClipName | null>(null)
  const [denied, setDenied] = useState<CareAction | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const clipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (clipTimerRef.current) clearTimeout(clipTimerRef.current)
  }, [])

  // Switching heroes must not carry an in-flight eat/celebrate animation over to the
  // next child's creature.
  useEffect(() => {
    if (clipTimerRef.current) clearTimeout(clipTimerRef.current)
    setTransientClip(null)
  }, [heroId])

  const hero = crew.find((c) => c.id === heroId) ?? crew[0]
  if (!hero) {
    return (
      <div className="p-6 font-body font-bold text-cb-mute" style={cbPanel()}>
        Add a hero in Family HQ first — creatures need someone to look after them!
      </div>
    )
  }

  const creature = creatureFor(hero.id)
  if (!creature) {
    return <StarterPicker child={hero} onAdopt={(speciesKey, name) => adopt(hero.id, speciesKey, name)} />
  }

  const species = speciesFor(creature.speciesKey)
  const stats = statsFor(creature)
  const mood = moodFor(stats)
  const clipName = transientClip ?? MOOD_CLIP[mood]
  const trip = activeTripFor(creature)
  const postcard = pendingPostcardFor(creature)
  const charges = availableCharges(activities, completions, hero.id, todayIso(), dowOf(), adventures, creature.id)
  const canSend = charges > 0 && !trip

  const care = (action: CareAction) => {
    const cost = CARE_COSTS[action]
    if (!stars.canAfford(cost)) {
      CBSound.play('nope')
      setDenied(action)
      return
    }
    addCareSpend(action, cost)
    CBSound.play(ACTION_SOUND[action])
    logCare(creature.id, action)
    // Predict post-action stats here: statsFor inside the timeout would be a stale
    // closure over pre-action events. The acted stat is full by construction.
    const after = { ...stats, [STAT_FOR_ACTION[action]]: STAT_MAX }
    const allGood = after.hunger > LOW_STAT_THRESHOLD && after.cleanliness > LOW_STAT_THRESHOLD && after.energy > LOW_STAT_THRESHOLD
    if (clipTimerRef.current) clearTimeout(clipTimerRef.current)
    setTransientClip(ACTION_CLIP[action])
    clipTimerRef.current = setTimeout(() => {
      if (allGood) {
        setTransientClip('celebrate')
        clipTimerRef.current = setTimeout(() => setTransientClip(null), 1000)
      } else {
        setTransientClip(null)
      }
    }, 1500)
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <CBCaption color={CB.yellow} rot={-2}>
            ★ MY CREATURE
          </CBCaption>
          <h1 className="font-display text-4xl uppercase leading-[0.9] text-cb-ink">
            {creature.name} <span className="text-cb-mute text-2xl">the {species.name}</span>
          </h1>
        </div>
        {crew.length > 1 && (
          <div className="flex gap-2" role="group" aria-label="Whose creature">
            {crew.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setHeroId(c.id)}
                aria-pressed={c.id === hero.id}
                title={c.name}
                className="cb-bump"
              >
                <CBCrewDot child={c} size={44} ring={c.id === hero.id ? CB.yellow : undefined} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Sprite panel — the creature's comic frame (or the away scene mid-adventure) */}
      {trip ? (
        <div className="relative flex flex-col items-center gap-2 overflow-hidden px-6 py-8" style={cbPanel()}>
          <CBDots color={destinationFor(trip.destinationKey).color} size={12} opacity={0.14} />
          <div className="relative text-7xl">{destinationFor(trip.destinationKey).emoji}</div>
          <div className="relative font-display text-lg tracking-wide text-cb-ink">
            {creature.name} IS ON AN ADVENTURE!
          </div>
          <div className="relative font-body text-sm font-bold text-cb-mute">
            Exploring {destinationFor(trip.destinationKey).name} — back at{' '}
            {new Date(returnAtIso(trip)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </div>
        </div>
      ) : (
        <div className="relative flex flex-col items-center gap-2 overflow-hidden px-6 py-8" style={cbPanel()}>
          <CBDots color={species.color} size={12} opacity={0.14} />
          <div className="relative">
            <CBSprite clip={clipFor(species, clipName)} fallback={species.emoji} alt={`${creature.name} the ${species.name}, ${mood}`} scale={5} />
          </div>
          <div className="relative font-display text-lg tracking-wide" style={{ color: mood === 'happy' ? CB.green : CB.red }}>
            {MOOD_LABEL[mood]}
          </div>
        </div>
      )}

      {/* Stat bars */}
      <div className="flex flex-col gap-3 p-5" style={cbPanel()}>
        <StatBar label="Hunger" value={stats.hunger} color={CB.red} />
        <StatBar label="Cleanliness" value={stats.cleanliness} color={CB.blue} />
        <StatBar label="Energy" value={stats.energy} color={CB.green} />
      </div>

      {/* Adventure meter — finish a whole time block to charge a voyage */}
      <div className="flex items-center justify-between gap-3 px-5 py-3" style={cbPanel()}>
        <span className="font-body text-sm font-bold text-cb-mute">
          {trip
            ? `${creature.name} is away adventuring…`
            : charges > 0
              ? `${charges} adventure${charges > 1 ? 's' : ''} ready!`
              : 'Finish all tasks in a time block to charge an adventure.'}
        </span>
        <button
          type="button"
          disabled={!canSend}
          onClick={() => setPickerOpen(true)}
          className="border-[3.5px] border-cb-ink px-4 py-2 font-display text-lg tracking-wide cb-raise disabled:opacity-40"
          style={{
            background: canSend ? CB.purple : CB.paper,
            color: canSend ? CB.paperHi : CB.mute,
            boxShadow: canSend ? `3px 3px 0 0 ${CB.ink}` : 'none',
            textShadow: canSend ? `1.5px 1.5px 0 ${CB.ink}` : 'none',
          }}
        >
          🚀 SEND OFF
        </button>
      </div>

      {/* Actions + star bank */}
      {!trip && (
        <div className="flex items-stretch gap-3">
          {ACTIONS.map(({ action, label, icon, color }) => {
            const cost = CARE_COSTS[action]
            const afford = cost <= stars.available
            return (
              // Green can't carry white text at AA (2.65:1) — TRAIN gets ink instead.
              <button
                key={action}
                type="button"
                onClick={() => care(action)}
                onAnimationEnd={() => setDenied((d) => (d === action ? null : d))}
                className={`flex flex-1 flex-col items-center gap-1 border-[3.5px] border-cb-ink py-3 font-display text-lg tracking-wide cb-raise ${
                  denied === action ? 'animate-[cb-shake_0.4s]' : ''
                }`}
                style={{
                  background: afford ? color : CB.paper,
                  color: afford ? (color === CB.green ? CB.ink : CB.paperHi) : CB.mute,
                  boxShadow: afford ? `3px 3px 0 0 ${CB.ink}` : 'none',
                  textShadow: afford && color !== CB.green ? `1.5px 1.5px 0 ${CB.ink}` : 'none',
                }}
              >
                <span className="text-2xl">{icon}</span>
                <span>{afford ? `${label} ★${cost}` : `NEED ★${cost - stars.available}`}</span>
              </button>
            )
          })}
        </div>
      )}

      <div className="flex items-center gap-3 px-5 py-3" style={cbPanel({ background: CB.paperHi })}>
        <span className="text-2xl">⭐</span>
        <span className="font-body text-sm font-bold text-cb-mute">
          Star bank: <span className="text-cb-ink">{stars.available}</span> — caring for {creature.name} spends the same stars as the Shop.
        </span>
      </div>

      <KeepsakeShelf adventures={adventures} creatureId={creature.id} nowIso={nowIso} />

      <DestinationPicker
        open={pickerOpen}
        creatureName={creature.name}
        onClose={() => setPickerOpen(false)}
        onPick={(destination) => {
          CBSound.play('whoosh')
          depart(creature.id, destination.key, destination.durationHours)
        }}
      />

      <Postcard
        adventure={postcard}
        creatureName={creature.name}
        onClose={() => {
          if (postcard) {
            CBSound.play('tada')
            markPostcardSeen(postcard.id)
          }
        }}
      />
    </div>
  )
}
