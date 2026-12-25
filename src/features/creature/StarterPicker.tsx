import { useState } from 'react'
import { MC, CBCaption, CBDots, CBSprite, mcPanel } from '../../design-system'
import { CBSound } from '../../lib/audio'
import { STARTER_SPECIES, clipFor } from './species'
import type { Child } from '../../types'

interface StarterPickerProps {
  child: Child
  onAdopt: (speciesKey: string, name: string) => void
}

/** First-run flow: pick a starter species, name it, adopt. */
export function StarterPicker({ child, onAdopt }: StarterPickerProps) {
  const [speciesKey, setSpeciesKey] = useState<string | null>(null)
  const [name, setName] = useState('')
  const species = STARTER_SPECIES.find((s) => s.key === speciesKey)
  // A child who can't type yet still gets to adopt: the species name is the fallback.
  const finalName = name.trim() || species?.name || ''
  const canAdopt = species != null

  return (
    <div className="mx-auto max-w-3xl">
      <CBCaption color={MC.gold} rot={-2}>
        ★ A NEW FRIEND
      </CBCaption>
      <h1 className="mb-6 mt-3 font-display text-2xl uppercase leading-snug text-mc-ink sm:text-4xl">
        {child.name}, PICK YOUR <span className="text-mc-night">CREATURE!</span>
      </h1>

      <div className="mb-6 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
        {STARTER_SPECIES.map((species) => {
          const selected = speciesKey === species.key
          return (
            <button
              key={species.key}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                CBSound.play('pop')
                setSpeciesKey(species.key)
              }}
              className="cb-pop cb-lift relative flex flex-col items-center gap-2 p-4"
              style={{
                ...mcPanel(),
                transform: selected ? 'scale(1.04)' : undefined,
                transition: 'transform 150ms var(--ease-cb-out)',
                background: selected ? MC.warm : MC.paperHi,
                boxShadow: selected ? `0 0 0 4px ${MC.gold}` : undefined,
              }}
            >
              <div className="absolute inset-0 overflow-hidden">
                <CBDots color={species.color} size={12} opacity={selected ? 0.25 : 0.14} />
              </div>
              <div className="relative flex h-28 items-center text-6xl">
                <CBSprite
                  clip={clipFor(species, 'idle')}
                  fallback={species.emoji}
                  alt={species.name}
                  scale={112 / clipFor(species, 'idle').frameWidth}
                />
              </div>
              <div className="relative font-display text-sm uppercase text-mc-ink">{species.name}</div>
              <p className="relative font-body text-xs font-bold leading-tight text-mc-mute">{species.description}</p>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-end gap-4 p-5" style={mcPanel()}>
        <label className="flex flex-col gap-1 font-display text-sm uppercase tracking-wide text-mc-ink">
          Name your creature
          <input
            type="text"
            value={name}
            maxLength={16}
            onChange={(e) => setName(e.target.value)}
            placeholder={species?.name ?? 'e.g. Blaze'}
            className="rounded-xl border-2 border-mc-ink bg-mc-paper-hi px-3 py-2 font-body text-lg font-bold"
          />
        </label>
        <button
          type="button"
          disabled={!canAdopt}
          onClick={() => {
            CBSound.play('tada')
            onAdopt(species!.key, finalName)
          }}
          className="rounded-xl border-2 border-mc-ink px-6 py-3 font-display text-xl tracking-wide disabled:opacity-40 cb-raise"
          style={{ background: canAdopt ? MC.night : MC.paper, color: canAdopt ? MC.paperHi : MC.mute, boxShadow: canAdopt ? `0 4px 12px rgba(26, 35, 50, 0.12)` : 'none' }}
        >
          ADOPT!
        </button>
      </div>
    </div>
  )
}
