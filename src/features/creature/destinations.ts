import { MC, MC_BLOCKS } from '../../design-system'
import type { Souvenir } from '../../types'

/**
 * Static adventure catalog — authored, kid-safe, in code (the rewards.ts/species.ts
 * pattern). Stories are short postcard lines with a {name} slot for the creature.
 */
export interface Destination {
  key: string
  name: string
  emoji: string
  /** CB palette accent for the destination's cards/scene. */
  color: string
  durationHours: number
  stories: readonly string[]
  souvenirs: readonly Souvenir[]
}

// ⚠️ Each destination's `stories` and `souvenirs` arrays are APPEND-ONLY. ⚠️
// lib/adventure.ts's storyFor/souvenirFor pick by INDEX into these arrays, derived
// from the trip's seed — a permanent value already baked into every logged
// CreatureAdventure and every souvenir already sitting on a kid's keepsake shelf.
// Reordering or deleting an entry in a `stories`/`souvenirs` array shifts every index
// after it, silently rewriting what past trips' postcards and souvenirs resolve to.
// Only ever ADD new entries at the end of a destination's stories/souvenirs; never
// reorder or remove existing ones. (New destinations can be added freely — they're
// looked up by `key`, not position.)
export const DESTINATIONS: readonly Destination[] = [
  {
    key: 'crystal-caves',
    name: 'Crystal Caves',
    emoji: '💎',
    color: MC_BLOCKS.bedtime,
    durationHours: 2,
    stories: [
      '{name} squeezed through a gap and found a cavern that sang in echoes!',
      '{name} made friends with a glow-worm who lit the way home.',
      'Every wall sparkled! {name} tried to count the crystals and lost track at 100.',
      '{name} slid down a crystal chute — three times, because once was not enough.',
      'A drip-drip-drip turned out to be a tiny waterfall. {name} had a shower!',
      '{name} whispered a secret to the deepest cave, and the cave whispered it back.',
    ],
    souvenirs: [
      { key: 'cave-pebble', name: 'Singing Pebble', emoji: '🪨', flavor: 'Hums when you hold it to your ear.', rarity: 'common' },
      { key: 'glow-moss', name: 'Glow Moss', emoji: '🌿', flavor: 'Still glowing, somehow.', rarity: 'common' },
      { key: 'amethyst-shard', name: 'Amethyst Shard', emoji: '🔮', flavor: 'It caught the torchlight just right.', rarity: 'uncommon' },
      { key: 'geode-heart', name: 'Geode Heart', emoji: '💜', flavor: 'Cracked open — pure sparkle inside.', rarity: 'rare' },
    ],
  },
  {
    key: 'comet-fields',
    name: 'Comet Fields',
    emoji: '☄️',
    color: MC.core,
    durationHours: 4,
    stories: [
      '{name} raced a comet and ALMOST won. Rematch tomorrow!',
      'The meteor shower tickled! {name} giggled the whole way through.',
      '{name} caught a falling star in a jam jar, then let it go — stars need to fly.',
      'Zero gravity means infinite somersaults. {name} did forty-two.',
      '{name} surfed a comet tail and got stardust in every fold of fur.',
      'A shooting star granted {name} a wish. It is a secret, but it involves snacks.',
    ],
    souvenirs: [
      { key: 'stardust-jar', name: 'Jar of Stardust', emoji: '✨', flavor: 'Shake it and it snows upward.', rarity: 'common' },
      { key: 'meteor-chip', name: 'Meteor Chip', emoji: '🌑', flavor: 'Still faintly warm.', rarity: 'common' },
      { key: 'comet-ribbon', name: 'Comet Ribbon', emoji: '🎗️', flavor: 'A strip of genuine comet tail.', rarity: 'uncommon' },
      { key: 'wish-spark', name: 'Wish Spark', emoji: '🌠', flavor: 'One wish, gently used.', rarity: 'rare' },
    ],
  },
  {
    key: 'robot-bazaar',
    name: 'Robot Bazaar',
    emoji: '🤖',
    color: MC_BLOCKS.morning,
    durationHours: 4,
    stories: [
      '{name} haggled a rusty bot down from twelve bolts to three. Born trader!',
      'A tea-serving robot taught {name} the secret robot handshake.',
      '{name} got a tune-up at the polish stall and came out extra shiny.',
      'The gears-and-springs band let {name} play the triangle. Ding!',
      '{name} judged the annual Shiniest Antenna contest. Very serious business.',
      'A tiny sweeper-bot followed {name} around all day. New best friend.',
    ],
    souvenirs: [
      { key: 'brass-bolt', name: 'Lucky Brass Bolt', emoji: '🔩', flavor: 'Traded fair and square.', rarity: 'common' },
      { key: 'gear-charm', name: 'Gear Charm', emoji: '⚙️', flavor: 'Spins when nobody is looking.', rarity: 'common' },
      { key: 'circuit-ticket', name: 'Circuit Ticket', emoji: '🎫', flavor: 'Admits one (1) to the Bazaar, forever.', rarity: 'uncommon' },
      { key: 'heart-battery', name: 'Heart Battery', emoji: '🔋', flavor: 'Powered by good deeds, allegedly.', rarity: 'rare' },
    ],
  },
  {
    key: 'nebula-reef',
    name: 'Nebula Reef',
    emoji: '🪼',
    color: MC.warm,
    durationHours: 6,
    stories: [
      '{name} swam with cloud-jellyfish through a sea of seven colors.',
      'The reef turtles gave {name} a slow, stately tour. No rushing allowed.',
      '{name} found a current that loops forever and rode it eleven times.',
      'A choir of bubble-fish sang while {name} floated on a pink cloud.',
      '{name} helped a lost starfish find its constellation. Group hug!',
      'The nebula changed colors when {name} laughed. So {name} kept laughing.',
    ],
    souvenirs: [
      { key: 'cloud-shell', name: 'Cloud Shell', emoji: '🐚', flavor: 'Holds a tiny piece of nebula-sea.', rarity: 'common' },
      { key: 'bubble-pearl', name: 'Bubble Pearl', emoji: '🫧', flavor: 'Never pops. Tested extensively.', rarity: 'common' },
      { key: 'jelly-lantern', name: 'Jelly Lantern', emoji: '🏮', flavor: 'A gift from the cloud-jellyfish.', rarity: 'uncommon' },
      { key: 'seven-color-drop', name: 'Seven-Color Drop', emoji: '🌈', flavor: 'One drop of the whole reef.', rarity: 'rare' },
    ],
  },
  {
    key: 'moon-garden',
    name: 'Moon Garden',
    emoji: '🌙',
    color: MC.gold,
    durationHours: 8,
    stories: [
      '{name} planted a moonflower and it bloomed by morning. Overnight magic!',
      'The garden gnomes of the Moon only wake at midnight. {name} kept watch.',
      '{name} napped in a crater hammock under three shooting stars.',
      'Moon rabbits showed {name} where the silver carrots grow.',
      '{name} watered the star-seedlings and two of them winked back.',
      'The Man in the Moon told {name} a bedtime story. It was about you!',
    ],
    souvenirs: [
      { key: 'moon-pebble', name: 'Moon Pebble', emoji: '🌕', flavor: 'Faintly glows at bedtime.', rarity: 'common' },
      { key: 'silver-carrot', name: 'Silver Carrot', emoji: '🥕', flavor: 'The moon rabbits insisted.', rarity: 'common' },
      { key: 'moonflower', name: 'Moonflower', emoji: '🌸', flavor: 'Blooms only in the dark.', rarity: 'uncommon' },
      { key: 'crater-crown', name: 'Crater Crown', emoji: '👑', flavor: 'For the bravest overnight explorer.', rarity: 'rare' },
    ],
  },
]

/** Lookup by key; unknown keys fall back to the first destination (defensive for old logs). */
export function destinationFor(key: string): Destination {
  return DESTINATIONS.find((d) => d.key === key) ?? DESTINATIONS[0]
}
