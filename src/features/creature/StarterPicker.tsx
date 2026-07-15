import { useState } from 'react'
import { CB, CBCaption, CBDots, CBSprite, cbPanel } from '../../design-system'
import { CBSound } from '../../lib/audio'
import { hashStr } from '../../lib/hash'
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
  const canAdopt = speciesKey != null && name.trim().length > 0

  return (
    <div className="mx-auto max-w-3xl">
      <CBCaption color={CB.yellow} rot={-2}>
        ★ A NEW FRIEND
      </CBCaption>
      <h1 className="mb-6 font-display text-5xl uppercase leading-[0.9] text-cb-ink">
        {child.name}, PICK YOUR <span className="text-cb-red">CREATURE!</span>
      </h1>

      <div className="mb-6 grid grid-cols-2 gap-5 sm:grid-cols-4">
        {STARTER_SPECIES.map((species) => {
          const selected = speciesKey === species.key
          const rot = ((hashStr(species.key) % 100) / 100 - 0.5) * 2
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
                ...cbPanel(),
                transform: `rotate(${rot}deg) ${selected ? 'scale(1.04)' : ''}`,
                transition: 'transform 150ms var(--ease-cb-out)',
                background: selected ? species.color : CB.paperHi,
              }}
            >
              <div className="absolute inset-0 overflow-hidden">
                <CBDots color={species.color} size={12} opacity={selected ? 0.25 : 0.14} />
              </div>
              <div className="relative">
                <CBSprite clip={clipFor(species, 'idle')} fallback={species.emoji} alt={species.name} scale={2} />
              </div>
              <div className="relative font-display text-xl uppercase text-cb-ink">{species.name}</div>
              <p className="relative font-body text-xs font-bold leading-tight text-cb-mute">{species.description}</p>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-end gap-4 p-5" style={cbPanel()}>
        <label className="flex flex-col gap-1 font-display text-sm uppercase tracking-wide text-cb-ink">
          Name your creature
          <input
            type="text"
            value={name}
            maxLength={16}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Blaze"
            className="border-[3.5px] border-cb-ink bg-cb-paper-hi px-3 py-2 font-body text-lg font-bold"
          />
        </label>
        <button
          type="button"
          disabled={!canAdopt}
          onClick={() => {
            CBSound.play('tada')
            onAdopt(speciesKey!, name.trim())
          }}
          className="border-[3.5px] border-cb-ink px-6 py-3 font-display text-xl tracking-wide disabled:opacity-40 cb-raise"
          style={{ background: canAdopt ? CB.red : CB.paper, color: canAdopt ? CB.paperHi : CB.mute, boxShadow: canAdopt ? `3px 3px 0 0 ${CB.ink}` : 'none' }}
        >
          ADOPT!
        </button>
      </div>
    </div>
  )
}
