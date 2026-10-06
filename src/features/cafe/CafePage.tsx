// src/features/cafe/CafePage.tsx
import { useCallback, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { usePersistentState } from '../../lib/storage'
import { CB, CBCrewDot } from '../../design-system'
import type { GameMode } from '../../lib/cafe/types'
import { isUnlocked, type UnlockRecord } from '../../lib/cafe/unlocks'
import { HomeScreen } from './HomeScreen'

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

  const isOpen = useCallback((m: GameMode) => (playerId ? isUnlocked(unlocks, playerId, m) : m === 'match'), [playerId, unlocks])

  const startMode = useCallback(
    (next: GameMode) => {
      if (!isOpen(next)) return
      setMode(next)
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
      {screen === 'shift' && <p className="font-display">SHIFT: {mode.toUpperCase()}</p>}
    </div>
  )
}
