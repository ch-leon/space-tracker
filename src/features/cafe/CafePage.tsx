import { useCallback, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { usePersistentState } from '../../lib/storage'
import { CBCrewDot } from '../../design-system'
import { useStars } from '../../hooks/useStars'
import { dowOf, todayIso } from '../../lib/date'
import type { GameMode, Ticket } from '../../lib/cafe/types'
import { isUnlocked, newlyUnlocked, unlockAfterShift, type UnlockRecord } from '../../lib/cafe/unlocks'
import { pickShift } from '../../lib/cafe/rules'
import { MATCH_TICKETS, RECIPE_TICKETS, SHIFT_LENGTH } from '../../lib/cafe/tickets'
import { HomeScreen } from './HomeScreen'
import { ShiftScreen } from './ShiftScreen'
import { SummaryScreen } from './SummaryScreen'

type Screen = 'home' | 'shift' | 'summary'

const WIN_STARS = 5

export function CafePage() {
  const { children: crew } = useFamily()
  const [selectedId, setSelectedId] = useState<string | null>(crew[0]?.id ?? null)
  // Fall back to the first child if the selected one has been removed from the crew.
  const player = crew.find((c) => c.id === selectedId) ?? crew[0]
  const playerId = player?.id ?? null
  const [unlocks, setUnlocks] = usePersistentState<UnlockRecord>('st_cafe_unlocks', {})
  const { addBonusStars } = useStars()
  const [wins, setWins] = usePersistentState<Record<string, string[]>>('st_cafe_wins', {})
  const [summary, setSummary] = useState<{ served: number; earned: number; justUnlocked: GameMode | null; starsAwarded: number } | null>(null)
  const [screen, setScreen] = useState<Screen>('home')
  const [mode, setMode] = useState<GameMode>('match')
  const [shiftKey, setShiftKey] = useState(0)
  const [tickets, setTickets] = useState<readonly Ticket[]>([])
  const goHome = useCallback(() => setScreen('home'), [])

  const isOpen = useCallback((m: GameMode) => (playerId ? isUnlocked(unlocks, playerId, m) : m === 'match'), [playerId, unlocks])

  const startMode = useCallback(
    (next: GameMode) => {
      if (!isOpen(next)) return
      setMode(next)
      setTickets(pickShift(next === 'recipe' ? RECIPE_TICKETS : MATCH_TICKETS, SHIFT_LENGTH))
      setShiftKey((k) => k + 1)
      setScreen('shift')
    },
    [isOpen],
  )

  const finishShift = useCallback(
    (served: number, earned: number) => {
      const now = new Date()
      const date = todayIso(now)
      let starsAwarded = 0
      let justUnlocked: GameMode | null = null
      if (playerId) {
        const alreadyWon = (wins[date] ?? []).includes(playerId)
        if (!alreadyWon) {
          addBonusStars(playerId, WIN_STARS, dowOf(now), date)
          setWins((prev) => ({ ...prev, [date]: [...(prev[date] ?? []), playerId] }))
          starsAwarded = WIN_STARS
        }
        justUnlocked = newlyUnlocked(unlocks, playerId, mode)
        setUnlocks((prev) => unlockAfterShift(prev, playerId, mode))
      }
      setSummary({ served, earned, justUnlocked, starsAwarded })
      setScreen('summary')
    },
    [addBonusStars, mode, playerId, setUnlocks, setWins, unlocks, wins],
  )

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center gap-4 p-1" role="group" aria-label="Player">
        <span className="font-body text-sm font-bold">Playing as:</span>
        {crew.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedId(c.id)}
            aria-pressed={playerId === c.id}
            title={c.name}
            aria-label={c.name}
            disabled={screen !== 'home'}
            className="cb-bump flex flex-col items-center gap-1 disabled:opacity-60"
          >
            {/* Small during a shift, where the picker is locked and the food tray needs the height. */}
            <CBCrewDot child={c} size={screen === 'home' ? 52 : 36} selected={playerId === c.id} />
            {screen === 'home' && <span className="mt-1 font-body text-xs font-bold">{c.name}</span>}
          </button>
        ))}
      </div>

      {screen === 'home' && <HomeScreen isOpen={isOpen} onPick={startMode} />}
      {screen === 'shift' && <ShiftScreen key={shiftKey} mode={mode} tickets={tickets} onExit={goHome} onFinish={finishShift} />}
      {screen === 'summary' && summary && (
        <SummaryScreen
          served={summary.served}
          earned={summary.earned}
          mode={mode}
          justUnlocked={summary.justUnlocked}
          starsAwarded={summary.starsAwarded}
          onPlayAgain={() => startMode(mode)}
          onHome={goHome}
        />
      )}
    </div>
  )
}
