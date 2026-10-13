// src/features/read/Companion.tsx
import { CBSprite } from '../../design-system'
import { clipFor, type ClipName, type CreatureSpecies } from '../creature/species'

const DISPLAY_PX = 224

export interface CompanionProps {
  species: CreatureSpecies
  name?: string
  mood: Extract<ClipName, 'idle' | 'eat' | 'celebrate'>
  /** Bump on each right answer to replay the chomp squash. */
  chompKey: number
}

/**
 * The child's companion. Unpainted clips (Gearwolf's eat and celebrate today) fall back to idle.
 * The chomp squash runs on a wrapper that hugs the sprite and anchors at its feet: scaling the
 * full-width row widened the page and lifted the feet.
 */
export function Companion({ species, name, mood, chompKey }: CompanionProps) {
  const clip = clipFor(species, mood)
  return (
    <div className="flex justify-center">
      <div
        key={chompKey}
        className="inline-block"
        style={{ transformOrigin: '50% 100%', animation: chompKey > 0 ? 'read-chomp 0.45s ease-out' : undefined }}
      >
        <CBSprite
          clip={clip}
          fallback={species.emoji}
          alt={name ? `${name} the ${species.name}` : species.name}
          scale={Math.max(1, Math.round(DISPLAY_PX / clip.frameWidth))}
        />
      </div>
    </div>
  )
}
