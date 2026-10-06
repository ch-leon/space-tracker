// src/features/cafe/CafePage.tsx
import { useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { CB, CBCaption, CBCrewDot } from '../../design-system'

export function CafePage() {
  const { children: crew } = useFamily()
  const [playerId, setPlayerId] = useState<string | null>(crew[0]?.id ?? null)

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center gap-2" role="group" aria-label="Player">
        <span className="font-body text-sm font-bold">Playing as:</span>
        {crew.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setPlayerId(c.id)}
            aria-pressed={playerId === c.id}
            title={c.name}
            className="cb-bump"
          >
            <CBCrewDot child={c} size={36} ring={playerId === c.id ? CB.yellow : undefined} />
          </button>
        ))}
      </div>
      <CBCaption rot={-1.5}>LITTLE CAFE</CBCaption>
    </div>
  )
}
