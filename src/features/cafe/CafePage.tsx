// src/features/cafe/CafePage.tsx
import { useCallback, useMemo, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { usePersistentState } from '../../lib/storage'
import { CB, CBCrewDot } from '../../design-system'
import type { GameMode } from '../../lib/cafe/types'
import { isUnlocked, type UnlockRecord } from '../../lib/cafe/unlocks'
import { pickShift } from '../../lib/cafe/rules'
import { MATCH_TICKETS, RECIPE_TICKETS, SHIFT_LENGTH } from '../../lib/cafe/tickets'
import { HomeScreen } from './HomeScreen'
import { ShiftScreen } from './ShiftScreen'

type Screen = 'home' | 'shift' | 'summary'

export function CafePage() {
  const { children: crew } = useFamily()
  const [selectedId, setSelectedId] = useState<string | null>(crew[0]?.id ?? null)
  // Fall back to the first child if the selected one has been removed from the crew.
  const player = crew.find((c) => c.id === selectedId) ?? crew[0]
  const playerId = player?.id ?? null
  const [unlocks] = usePersistentState<UnlockRecord>('st_cafe_unlocks', {})
  const [screen, setScreen] = useState<Screen>('home')
  const [mode, setMode] = useState<GameMode>('match')
  const [shiftKey, setShiftKey] = useState(0)
  const tickets = useMemo(
    () => pickShift(mode === 'recipe' ? RECIPE_TICKETS : MATCH_TICKETS, SHIFT_LENGTH),
    // shiftKey is the deliberate re-deal trigger
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, shiftKey],
  )
  const goHome = useCallback(() => setScreen('home'), [])
  const finishShift = useCallback(() => {
    setScreen('home') // Task 11 replaces this with the summary
  }, [])

  const isOpen = useCallback((m: GameMode) => (playerId ? isUnlocked(unlocks, playerId, m) : m === 'match'), [playerId, unlocks])

  const startMode = useCallback(
    (next: GameMode) => {
      if (!isOpen(next)) return
      setMode(next)
      setShiftKey((k) => k + 1)
      setScreen('shift')
    },
    [isOpen],
  )

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center gap-2" role="group" aria-label="Player">
        <span className="font-body text-sm font-bold">Playing as:</span>
        {crew.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedId(c.id)}
            aria-pressed={playerId === c.id}
            title={c.name}
            className="cb-bump"
          >
            <CBCrewDot child={c} size={36} ring={playerId === c.id ? CB.yellow : undefined} />
          </button>
        ))}
      </div>

      {screen === 'home' && <HomeScreen isOpen={isOpen} onPick={startMode} />}
      {screen === 'shift' && <ShiftScreen key={shiftKey} mode={mode} tickets={tickets} onExit={goHome} onFinish={finishShift} />}
    </div>
  )
}
