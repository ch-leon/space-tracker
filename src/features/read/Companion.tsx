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

/** The child's companion. Unpainted clips (Gearwolf's eat and celebrate today) fall back to idle. */
export function Companion({ species, name, mood, chompKey }: CompanionProps) {
  const clip = clipFor(species, mood)
  return (
    <div key={chompKey} className="flex justify-center" style={{ animation: chompKey > 0 ? 'read-chomp 0.45s ease-out' : undefined }}>
      <CBSprite
        clip={clip}
        fallback={species.emoji}
        alt={`${name ?? species.name} the ${species.name}`}
        scale={Math.max(1, Math.round(DISPLAY_PX / clip.frameWidth))}
      />
    </div>
  )
}
