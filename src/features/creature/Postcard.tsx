import { MC, MC_BLOCKS, CBBurst, CBCaption, CBDialog, CBDots, mcPanel } from '../../design-system'
import { souvenirFor, storyFor } from '../../lib/adventure'
import { destinationFor } from './destinations'
import type { CreatureAdventure, SouvenirRarity } from '../../types'

interface PostcardProps {
  adventure: CreatureAdventure | undefined
  creatureName: string
  onClose: () => void
}

const RARITY_LABEL: Record<SouvenirRarity, string> = { common: 'FOUND!', uncommon: 'NICE FIND!', rare: 'RARE FIND!!' }
const RARITY_COLOR: Record<SouvenirRarity, string> = { common: MC_BLOCKS.afternoon, uncommon: MC.core, rare: MC.gold }

/** The return moment: story + souvenir reveal. Content derives from the trip's seed. */
export function Postcard({ adventure, creatureName, onClose }: PostcardProps) {
  const destination = adventure ? destinationFor(adventure.destinationKey) : undefined
  const souvenir = adventure && destination ? souvenirFor(destination, adventure.seed) : undefined
  return (
    <CBDialog
      open={Boolean(adventure)}
      label="Adventure postcard"
      onClose={onClose}
      panelClassName="my-8 w-full max-w-lg"
      panelStyle={mcPanel({ padding: 24, background: MC.paperHi })}
    >
      {(close) =>
        adventure && destination && souvenir ? (
          <div className="relative">
            <CBCaption color={destination.color} rot={-2}>
              {destination.emoji} POSTCARD FROM {destination.name.toUpperCase()}
            </CBCaption>
            <p className="my-4 font-body text-lg font-bold leading-snug text-mc-ink">{storyFor(destination, adventure.seed, creatureName)}</p>
            <div className="relative flex items-center gap-4 p-4" style={mcPanel({ background: MC.paperHi })}>
              <div className="absolute inset-0 overflow-hidden">
                <CBDots color={RARITY_COLOR[souvenir.rarity]} size={11} opacity={0.16} />
              </div>
              <span className="relative text-5xl">{souvenir.emoji}</span>
              <span className="relative">
                <span className="block font-display text-xl uppercase text-mc-ink">{souvenir.name}</span>
                <span className="block font-body text-xs font-bold text-mc-mute">{souvenir.flavor}</span>
              </span>
              <div className="absolute -right-3 -top-4">
                <CBBurst size={72} fill={RARITY_COLOR[souvenir.rarity]} text={RARITY_LABEL[souvenir.rarity]} textColor={MC.ink} rot={10} fontSize={11} slap />
              </div>
            </div>
            <button
              type="button"
              onClick={close}
              className="mt-5 w-full rounded-xl border-2 border-mc-ink py-3 font-display text-xl tracking-wide cb-raise"
              style={{ background: MC.night, color: MC.paperHi, boxShadow: `0 4px 12px rgba(26, 35, 50, 0.12)` }}
            >
              WELCOME HOME!
            </button>
          </div>
        ) : null
      }
    </CBDialog>
  )
}
