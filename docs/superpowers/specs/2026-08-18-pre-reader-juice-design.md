# Pre-reader visual juice — Quests + Mission Strip

**Date:** 2026-08-18 · **Status:** approved by Leon (plan confirm) · **Builds on:**
[2026-08-12 Mission Strip](2026-08-12-quests-mission-strip-design.md)

## Problem

The kid loop is already right (tap my face → rocket moves → stars go up). The
**pictures are too quiet** for kids who cannot read:

- The Mission Strip is a 96px chrome bar. Progress is a small emoji rocket plus `%`
  and `★ earned/goal`. After the overlay is dismissed, 90% and 100% look almost the
  same.
- Completing a task is a green ring + tick and a 60px `DONE!` word-stamp. The most
  common tap is the quietest beat. `pop` never plays. Avatar celebrate clips are
  wired but no sheets exist, so faces stay still.
- Full-day win is an immediate text overlay (`KA-POW! FULL STAR DAY!`) with confetti
  and no audio. The Aug 12 spec already asked for a landing beat first — it never
  shipped. The strip does not stay in a “we won” state.
- Idle life is a 4px bob and a tiny flame. Waiting does not feel like a toy.

The July 15 design review already named this: for a pre-reader, tapping faces is
the only unaided loop.

## Principles

- **Picture first.** Motion, colour, size, and sound tell the story. Comic lettering
  (`WHOOSH`, `DONE!`) is decoration, not the signal.
- **Dual-encode progress.** Rocket *position* plus a growing **wake fill** (`scaleX`,
  never `width`). Do not rely on `%`.
- **Exaggerate the delta.** Every tap changes something huge locally (the face, the
  card) *and* something huge globally (the strip).
- **Three intensity tiers.** Tap < milestone < full day. Full day must stay obvious
  after the overlay is dismissed.
- **Chrome diet stays.** One progress surface. No second tally. Grow the scene, not
  the number of boxes.
- **Comic Book invariants.** CB palette, 3.5px ink, hard shadows, `hashStr` for
  layout chaos, GPU transforms only, slap under 300ms, global reduced-motion
  still-frames that still read as done.
- **Sound stays behind the existing mute.** Wire unused cues (`pop`, `unpop`,
  `fanfare`). No audio files.

**Metaphor:** keep the rocket journey. Do not replace it with a generic fill bar.
The wake *is* the bar — pre-readers see “more yellow = more done.”

## Intensity ladder

1. **Idle** — the strip is a living toy (bob, flame, destination wink, ~8s rev).
2. **Tap** — face slam + star shards + `pop`; finished card washes green and gets a
   star stamp (not the word DONE).
3. **Flight** — rocket lunges, fat exhaust, wake fill steps forward, strip punches
   1–2px; a star flies from the face to the strip.
4. **Milestone** — newly passed 25/50/75 body pops to full colour + extra whoosh.
5. **Landing beat (400–700ms)** — rocket docks, flame out, Earth bounces, wake fills
   the panel, in-strip sparkles. Then the overlay.
6. **Win** — picture overlay (crew faces + giant ⭐ + `fanfare`) and a **victory idle
   that persists** after dismiss.

## Design

### Tap juice (task cards)

- On complete: `CBSound.play('pop')`. On undo: `unpop`.
- Tapped `CBCrewDot` slams (scale 1.25 → 1, 280ms) and throws 6 token-coloured star
  shards. Trigger is `celebrateSignal` (same bump as the avatar clip) so rocket
  portholes and the crew filter do not burst.
- All-assignees-done card washes to `CB.green`. Remaining cards stay `CB.paperHi`.
- Corner stamp is a slapped star *shape* (`★`), not the word `DONE!`. `sr-only`
  “All done!” stays for AT.

### Mission Strip (readable scene)

- Taller panel: ~144px desktop / ~112px mobile (`h-28 sm:h-36`).
- `CBDots` on the blue panel (already specified Aug 12, never shipped) and on the
  wake.
- **Wake fill:** inked yellow/orange comet trail behind the rocket, `transform:
  scaleX(x)` with `transform-origin: left`. Same 800ms overshoot as the rocket.
- SVG comic rocket (placeholder, sprite-swappable later) with 32px crew portholes.
  Flame is large enough to read as a character.
- Unreached milestones wink (opacity pulse). Passed bodies are full colour — no
  grayscale — and pop once when newly crossed (`newlyPassedMilestones` in
  `journey.ts`).
- Anticipation rev every ~8s while in flight (bigger hop + flame flare). Frozen
  under reduced motion.
- Forward progress also punches the strip 1–2px and plays `whoosh` (existing gate:
  same day/filter context only).
- A single yellow star flies from the tapped face to the strip (~400ms).

### Finale

- At 100%: play the landing beat on the strip, then mount `Celebration`. Reduced
  motion skips the delay (still-frame already landed).
- Overlay is picture-first: bouncing crew portraits, a giant ⭐, confetti, `fanfare`.
  `KA-POW!` stays as garnish. Close is a large yellow star button (`aria-label="Close"`).
  Escape / tap-anywhere / focus restore stay.
- Dismissal key is `date + crewFilter` (BAK-142). Switching filter at 100% can
  refire; switching back to an already-dismissed scope does not.
- After dismiss the strip **stays won**: yellow panel, rocket parked, crew bobbing,
  Earth large, slow looping sparkles. A kid who walks back later still sees the win.

## Out of scope

- No data-model, persistence, or star-economy changes.
- No second progress readout. No returning `RocketRail` / `HeroBanner`.
- No Framer Motion. No layout-property animations (`width` / `left`).
- Avatar pixel art remains Leon-authored; emoji/SVG/CSS fallbacks must look correct.
- Nice extras parked: sky-tint-by-pct, lucky-day sparkle field (replace the text
  chip), chapter-complete flash, page wash, streak-day stamp colours, rocket
  victory loop / flag-plant.

## Testing

- TDD `newlyPassedMilestones` (and any new `journey.ts` helpers).
- RTL: StoryPanel pop/unpop, green wash, star stamp, face burst on celebrateSignal
  only.
- RTL: MissionStrip taller scene, wake `scaleX`, whoosh/punch gates, victory
  still-frame at 100%.
- RTL: Celebration delayed by the landing beat; fanfare; dismiss key includes
  crew filter; reduced-motion stills.
- Existing QuestsPage / MissionStrip / CBRocketJourney assertions updated in place.

## Risks / notes

- Keep GPU transforms. Wake must be `scaleX`, not `width`.
- `cb-rocket-bob` / lunge / rev must not share an element with the centering
  `transform: translate(-50%, -50%)` (same trap as Aug 12).
- Overlay keyboard contract must not regress (Escape, focusable close, restore).
