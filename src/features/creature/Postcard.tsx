import { CB, CBBurst, CBCaption, CBDialog, CBDots, cbPanel } from '../../design-system'
import { souvenirFor, storyFor } from '../../lib/adventure'
import { destinationFor } from './destinations'
import type { CreatureAdventure, SouvenirRarity } from '../../types'

interface PostcardProps {
  adventure: CreatureAdventure | undefined
  creatureName: string
  onClose: () => void
}

const RARITY_LABEL: Record<SouvenirRarity, string> = { common: 'FOUND!', uncommon: 'NICE FIND!', rare: 'RARE FIND!!' }
const RARITY_COLOR: Record<SouvenirRarity, string> = { common: CB.green, uncommon: CB.blue, rare: CB.yellow }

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
      panelStyle={cbPanel({ padding: 24, background: CB.paperHi })}
    >
      {(close) =>
        adventure && destination && souvenir ? (
          <div className="relative">
            <CBCaption color={destination.color} rot={-2}>
              {destination.emoji} POSTCARD FROM {destination.name.toUpperCase()}
            </CBCaption>
            <p className="my-4 font-body text-lg font-bold leading-snug text-cb-ink">{storyFor(destination, adventure.seed, creatureName)}</p>
            <div className="relative flex items-center gap-4 p-4" style={cbPanel({ background: CB.paperHi })}>
              <div className="absolute inset-0 overflow-hidden">
                <CBDots color={RARITY_COLOR[souvenir.rarity]} size={11} opacity={0.16} />
              </div>
              <span className="relative text-5xl">{souvenir.emoji}</span>
              <span className="relative">
                <span className="block font-display text-xl uppercase text-cb-ink">{souvenir.name}</span>
                <span className="block font-body text-xs font-bold text-cb-mute">{souvenir.flavor}</span>
              </span>
              <div className="absolute -right-3 -top-4">
                <CBBurst size={72} fill={RARITY_COLOR[souvenir.rarity]} text={RARITY_LABEL[souvenir.rarity]} textColor={CB.ink} rot={10} fontSize={11} slap />
              </div>
            </div>
            <button
              type="button"
              onClick={close}
              className="mt-5 w-full border-[3.5px] border-cb-ink py-3 font-display text-xl tracking-wide cb-raise"
              style={{ background: CB.red, color: CB.paperHi, boxShadow: `3px 3px 0 0 ${CB.ink}`, textShadow: `1.5px 1.5px 0 ${CB.ink}` }}
            >
              WELCOME HOME!
            </button>
          </div>
        ) : null
      }
    </CBDialog>
  )
}
