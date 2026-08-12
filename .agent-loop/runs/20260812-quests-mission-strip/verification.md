# Verification — 20260812-quests-mission-strip

## Local checks (all exit 0, run at 852dced)

- `npm run typecheck` — clean
- `npm run lint` — clean, zero warnings
- `npx vitest run` — **43 files, 381/381 tests pass**
  (baseline before branch: 363; new: journey 5, CBAvatar 6, CBRocketJourney 8,
  MissionStrip 8, gallery avatars 1; removed: shapePlan tests)
- `npm run build` — clean (tsc + vite + PWA precache)

## Fresh-context review round 1 → BLOCKED → fixed (852dced)

Reviewer empirically confirmed two blockers, both invisible to jsdom:
1. `cb-rocket-bob` animates the CSS `translate` property, overriding Tailwind's
   translate utilities on the same element — rocket group rendered un-centred in
   normal mode and at a *different* position under reduced motion. Fixed:
   centering via the `transform` property on a dedicated element, bob on an inner
   wrapper; locked by a new test.
2. Starfield degenerate: hashStr is linear so sequential star keys clumped; signed
   `>>` pushed ~half the stars off-panel (near layer 100% invisible). Fixed: new
   `mixHash` (murmur3 fmix32) + unsigned field extraction; node-verified dispersion
   (13-14 distinct positions per layer); bounds+dispersion now tested.

Non-blocking findings taken in the same commit: landing-planet double vertical
shift; whoosh/puffs firing on day/filter switches (scene now remounts per board
context + guarded effect); strip aria-label follows its caption; CBAvatar probe
cache (no per-mount 404 re-probes) + celebrate-only-when-sheet-exists (no emoji
flash). Not taken (documented tradeoffs): strip h-24 both breakpoints; mobile
first-card 342px vs ~250px aspiration.

## Browser verification (dev server, Browser pane)

Desktop 1280×800, clean localStorage:
- ONE progress surface: MissionStrip with caption chip, %+★ readout, 3 milestone
  emoji (dimmed until passed), landing planet, rocket + flame + crew pod of 3
  static avatar heads (sprite sheets not yet authored — fallback path).
- Completed Brush Teeth ×3 + Homework(Leo) live: rocket glided to
  `translateX(18.5185%)` (matches 25/135 = 18.52%), readout 19% ★25/135,
  DONE! burst on the card, IN PROGRESS on Homework, **sibling cards did not
  inflate** (auto-rows-fr gone).
- Crew filter → Leo: caption "LEO'S JAR!", exactly 1 journey-passenger, scoped
  stats ★15/50 (30%).
- Drove Leo to 50/50: rocket at `translateX(100%)`, `data-landed="true"`,
  Celebration overlay fired ("KA-POW! FULL STAR DAY!").
- Crew completion buttons now have accessible names ("Leo did Brush Teeth") and
  aria-pressed state — closes the a11y gap flagged in the measurement pass.

Mobile 375×812, clean localStorage:
- First task card top at **342px** (was 485px, −30%); page height 1687px (was 2153).
- Caption/rocket collision found at low pct (24px overlap) → fixed in e3ba32b
  (flightCenter 58%, smaller caption, uniform 96px strip); re-verified clear.

## Re-measure vs. spec targets (empty state)

| Metric | Before | After | Target |
|---|---|---|---|
| Bordered/shadowed boxes above fold, desktop | 58 | **31** | ≤30 (~hit) |
| First task card top, mobile | 485px | **342px** | ~250px (partial) |
| Progress readouts per screen | 2 (+3 crew) | **1** (+3 crew) | 1 |

Mobile note: 342px vs the ~250px aspiration — remaining stack is day tabs (42px) +
crew row (48px) + strip (96px) + gaps; further compression would need merging the
control rows, deliberately not done (kid-sized tap targets, discoverability).

## Reduced motion

All new motion is CSS (`cb-flame-flicker`, `cb-rocket-bob`, `cb-star-drift`,
`cb-exhaust-puff`, transform transitions), placed above the global
`prefers-reduced-motion` wildcard override in global.css, which zeroes it —
verified by inspection; the override itself is covered by tokens.test.ts.

## Not verified

- Sprite-sheet avatar path in a real browser (no art exists yet — jsdom tests cover
  load/error/celebrate transitions; static fallback verified live).
- Sound: whoosh unit-tested via mock; not manually audible-checked in browser.
- Real-device (iPad) pass — desktop/mobile viewport emulation only.
