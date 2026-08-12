# Fresh-context review — claude/quests-mission-strip

**Round 1 (13 commits, at e3ba32b): BLOCKED.** Reviewer independently ran the suite
(377/377), typecheck, lint, build, grepped invariants (no Math.random, keyframes
above the reduced-motion override, no out-of-scope paths), audited every test
adaptation (none weakened), and built a throwaway browser repro that empirically
confirmed two blockers the jsdom suite cannot see:

1. **`cb-rocket-bob` animates the CSS `translate` property**, overriding Tailwind's
   `-translate-x/y-1/2` utilities (also the `translate` property) on the same
   element — cancelling the rocket group's centering in normal mode and rendering a
   *different* position under `prefers-reduced-motion` (~15px shift), re-creating
   the caption collision that e3ba32b had hand-tuned around.
2. **Degenerate starfield**: `hashStr` is linear, so sequential star keys produced
   sequential hashes — the near parallax layer rendered 0 visible stars (all
   `top:-49%`, clipped) and the far layer clumped ~10 dots in one spot, with signed
   `>>` shifts pushing half off-panel and 3 stars at `sizePx 0`.

Non-blocking: landing-planet double vertical shift; whoosh/puffs on day/filter
switches; aria-label contradicting the caption; CBAvatar re-probing 404s per mount;
celebrate-clip emoji flash when the sheet is missing; h-24/342px documented
tradeoffs.

**Fixes (852dced):** transform-property centering on a dedicated
`journey-rocket-group` element with bob on an inner wrapper (+ regression test
forbidding translate utilities/animation on that element); `mixHash` murmur3 fmix32
finalizer in `src/lib/hash.ts` + unsigned division-based field extraction
(+ bounds/dispersion tests over both layers); planet class removed; scene keyed by
board context + context-guarded whoosh (+ tests); `aria-label={caption}` (+ test);
CBAvatar module-level probe cache + celebrate-only-when-sheet-present (+ tests).

**Round 2 (852dced): PASS.** Reviewer re-verified empirically: node repro of the
exact starfield code (22/22 in bounds, 19 distinct tops / 21 distinct lefts, both
layers populated); browser repro showing the rocket group position **identical**
in normal vs reduced-motion modes (the broken structure diverged +15/+15 in the
same harness); confirmed no other keyframes combine `translate` animation with
Tailwind translate utilities; confirmed no weakened assertions; 381/381 tests,
typecheck, lint green.

Carried minor findings (open, cosmetic): screen readers announce the caption twice
(region name = visible caption); `mixHash` has no direct unit test (dispersion
asserted downstream).
