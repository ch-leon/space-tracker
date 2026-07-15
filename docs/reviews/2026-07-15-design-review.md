# Design Review — Space Tracker (2026-07-15)

Method: dual-agent critique (impeccable skill: Assessment A design review + Assessment B
deterministic detector, run as isolated sub-agents) plus an Emil Kowalski animation-craft
review. Live app exercised at 1180×820 / 820×1180 / 375×812 with seeded data.

## Design health score (Nielsen heuristics, 0–4)

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Visibility of system status | 3 | Parent-mode state is a 40px 🔒/🔓 emoji swap; lucky-day math changes numbers invisibly |
| 2 | Match system / real world | 2 | "5M/★2", "23/101 stars"; HUNGER bar where higher = more full (inverted semantics) |
| 3 | User control and freedom | 2 | Task un-tap is good undo; every star spend is one-tap, instant, unconfirmed |
| 4 | Consistency and standards | 3 | Strong CB vocabulary; ★ glyph means three different quantities on three pages |
| 5 | Error prevention | 1 | One tap can drain the family bank; first-ever lock tap **sets** the PIN; future days can be completed early |
| 6 | Recognition rather than recall | 2 | Days game: placed stickers drop their day label — checking the answer becomes pure recall |
| 7 | Flexibility and efficiency | 3 | Day tabs, crew filter, parent SKIP on Focus |
| 8 | Aesthetic and minimalist design | 3 | Identity strong; duplicate branding; phone shows the same tally twice |
| 9 | Error recovery | 2 | "Wrong PIN — try again", "NOT IN ORDER YET", "NEED ★16" are all good |
| 10 | Help and documentation | 1 | Zero onboarding; the Days game gives no instruction at all |
| | **Total** | **22/40** | Acceptable — significant improvements needed |

## Anti-patterns verdict

Not AI slop — the Comic Book identity is executed with conviction (deterministic
`hashStr` rotations, hard offset shadows, burst stamps, Ben-Day dots, real token
discipline). The conviction is uneven: OS emoji as the entire iconography (fatally, a
static 160px emoji as the Creature centerpiece), browser-default focus rings,
`window.confirm` for deletes, and Focus/Days collapsing into generic centered columns.

Deterministic detector: 4 findings (1 false positive — the CBBubble tail). Confirmed:
layout-property transitions in HeroBanner/RocketRail (+ FocusPage, which the detector
missed), an 11px white-on-orange caption at **2.32:1** contrast, off-palette `#d9cdb4`
in ShopPage, widespread literal `#fff`, and border-width / rounded-corner deviations
from the repo's own invariants.

Animation review verdict: **Block** —
1. **Real bug:** `cb-slap` keyframes rotate to `var(--r, -12deg)` but `--r` is never
   set; with `fill-mode: both` every slapped burst (DONE!, KA-POW!, YES!!) lands at
   −12° regardless of its `rot` prop, with the text counter-rotated against a rotation
   that isn't there. The app's hero moment renders wrong on every fire.
2. Layout-property animations on the longest-running motion (Focus rocket `left`,
   25 min of 250ms re-layouts) and the most-fired (progress `width`/`height`).
3. 420ms slap on a ~10×/day stamp (budget: <300ms); `transition-transform` on nav
   links animating one of four changing properties; no press feedback anywhere on a
   touch-first kid app; dialogs/celebration hard-cut in; denial shakes don't retrigger
   under rapid taps; six of nine keyframes are dead prototype ports.

## What's working

1. Reduced motion honoured for real — global CSS clamp plus `CBSprite`'s independent JS
   check. A test asserts the rule exists.
2. The completion interaction model is right for the audience: tap your own face, get a
   ✓, the rocket climbs, tap again to undo — with honest semantics underneath
   (`aria-pressed`, `role="progressbar"`, `sr-only` announcements).
3. Afford / can't-afford is one shared visual grammar across Shop and Creature.

## Priority issues

1. **[P0] Celebration overlay keyboard-inaccessible** — `Celebration.tsx`: full-screen
   dialog dismissed only by click; no Escape, no focusable element, no focus trap. A
   keyboard/switch user who hits 100% is hard-locked out.
2. **[P0] Unconfirmed communal spending + economy holes** — Shop/Creature spend a
   family-wide bank instantly with no confirm, no attribution, no undo; nothing stops
   completing future days early; first-ever lock tap sets the PIN. (Confirm step
   shipped now; wallets/attribution/date-guard/PIN-at-setup are product decisions —
   see follow-ups.)
3. **[P1] Core kid touch targets 32px** — crew dots on quest cards (the primary
   interaction) are 32px; Apple HIG floor is 44px, and the audience is 4–9.
4. **[P1] No focus system** — zero `focus-visible` styles in the codebase; UA hairline
   is invisible next to 3.5px ink borders.
5. **[P1] Days game teaches nothing and hides its own state** — no instruction, and
   placed stickers drop their day name (emoji-only recall).
6. **[P1] Creature shipped without its reason to exist** — no sprites; every mood and
   care action renders the same static emoji; "HUNGER 96" means *full*. (Sprite art is
   Leon's; interim reactions + relabel recommended.)
7. **[P2] Star math illegible** — lucky-day multiplier applied silently; card promises
   +5, kid receives 8.
8. **[P2] Parent-mode visibility + contrast failures** — 🔒/🔓-only state; STAR BANK
   yellow-on-blue ≈3.3:1 at 12px; white-on-green ≈2.65:1; IN PROGRESS white-on-orange
   2.32:1 at 11px.

## Persona red flags

- **Jordan (pre-reader):** the Days game is literally word ordering with no audio; the
  StarterPicker requires *typing* a name to adopt; day-tab labels and star numerals are
  unreadable. What works unaided: tapping faces on cards (the main loop).
- **Sam (accessibility):** locked out by the Celebration overlay; no visible focus
  anywhere; 32px targets; `role="tablist"` without arrow keys; icon-only header buttons.
  Positives: reduced-motion, progressbar/pressed-state semantics.
- **Casey (distracted parent):** can't tell at a glance if the app is unlocked; can't
  see who spent stars; `window.confirm` breaks the register; parent mode silently drops
  on reload.

## Fixed in this pass (see PR)

Motion: `--r` slap bug, slap 420→280ms, GPU transforms for all four progress/timer
animations, nav transition removed, global press feedback (`scale(0.97)`/120ms),
dialog + celebration entrances (`@starting-style`, 200ms, instant exit), shake
retrigger via `onAnimationEnd`, StarterPicker/Days easing, dead keyframes deleted.
A11y/UX: Celebration Escape + focusable close + focus restore, global `:focus-visible`
system, 44px touch targets (crew dots, header controls), contrast fixes (IN PROGRESS,
STAR BANK, TRAIN, off-palette hexes → tokens), rounded corners removed from progress
bars, Days instruction + day names on placed stickers + slap-burst win, Shop two-tap
confirm, visible PARENT MODE chip, day-aware mission title, fieldset disabled dimming,
`aria-label`s on icon-only header buttons.

## Recommended follow-ups (product decisions, not shipped)

1. Per-child wallets with attribution ("I spend *my* stars" per PRD) or an honest
   family-jar framing — the current design quietly teaches kids the ledger is unfair.
2. Lock non-today days for completion (or view-only outside parent mode) — the economy
   has a bankable time hole.
3. Set the parent PIN during family setup, not on first lock tap.
4. Creature interim reaction system (bounce/burst/hearts from existing primitives)
   until sprite art lands; rename HUNGER → TUMMY/FOOD.
5. Audio for the Days game (spoken day names) — it's a word game aimed at pre-readers.
6. Replace `window.confirm` deletes with `CBDialog`.
7. Lucky-day moment: show the multiplier as a celebration, round goals to friendly
   numbers.
8. Phone: 6-item bottom nav at 375px clips; day-tab row overflows with no affordance.
