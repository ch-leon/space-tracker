# Spec Review (re-review) — Focus pre-reader polish (#79 #80 #81 #82) at c1dd306

Sources:
- `gh issue view 79/80/81/82`
- The run task file (recorded decisions: F2 wake FILLS; F3 keeps `fanfare` plus a slapped star stamp plus
  `celebrateSignal` on the pilot `CBCrewDot`; F4 shows `creatureFor(pilotId)` idle read-only and nothing when
  there is no creature)
- `docs/superpowers/specs/2026-08-18-pre-reader-juice-design.md`

This pass re-checks fix commit `c1dd306` on top of 5bcf29f and the resulting behaviour. Line numbers refer to
`src/features/focus/FocusPage.tsx` at c1dd306 unless another file is named.

## Blocker verification

### B1 — rocket clipped by the wake track (#80): FIXED
- **Change.** `overflow-hidden` was removed from the track (`:231`); the computed `overflow` in the browser is
  `visible`.
- **Browser measurements.** Taken on this worktree's c1dd306 build via `vite preview`; the server's cwd was
  confirmed as this worktree. The 26px rocket stays at y 450–476 in every phase. The check walked every
  ancestor with `overflow ≠ visible` (including the blue panel's `overflow-hidden`) and found no clipping.

  | Phase | Rocket x | Rocket clipped? | Wake | ARIA |
  |---|---|---|---|---|
  | idle | 454–480, centred on the track's left edge | no | `matrix(0,0,0,1,0,0)`, 0px painted | `0 / "0 percent"` |
  | 50% | 611.4–637.4, centre 624.4 | no | `matrix(0.5013,0,0,1,0,0)`, 157.4 of 314px painted; the wake front at 467+157.4 = **624.4 matches the rocket centre** | `50 / "50 percent"` |
  | done | 768–794, 10px past the track's right edge, still inside the panel | no | `matrix(1,0,0,1,0,0)`, 314/314px painted | `100 / "100 percent"` |

- **Wake.** It never paints outside the track interior (`overflowsTrack: false` in all three phases), and
  `transform-origin` is `0px 5px` (left).
- **Screenshots.** Idle, 50% and done all show the rocket fully drawn and riding the wake front.
- **Dual encode.** Rocket position plus wake is restored, which meets F2 "progress readable without MM:SS".

### B2 — false celebrate on pilot switch (#81): FIXED
- **Change.** `wins: Record<string, number>` (`:38`) is bumped only for the finishing pilot, inside
  `finish()`'s once-guard (`:56-57,62-63`), and every dot gets `celebrateSignal={wins[c.id] ?? 0}` (`:151`).
- **Repro at c1dd306.** jsdom through the real `FocusPage` + `AppProviders`. A MutationObserver counts every
  `crew-shards` mount (CBCrewDot re-keys it per burst). React fibers are read for each `CBAvatar`'s
  `celebrateSignal` prop.

  | Step | Shard mounts Ava / Ben | CBAvatar signal Ava / Ben |
  |---|---|---|
  | initial | 0 / 0 | 0 / 0 |
  | SKIP win with Ava | **1** / 0 | 1 / 0 |
  | LAUNCH AGAIN | 1 / 0 | 1 / 0 |
  | tap Ben | 1 / **0** | 1 / 0 |
  | tap Ava | 1 / 0 | 1 / 0 |
  | SKIP win with Ben | 1 / 1 | 1 / 1 |

- **Result.** Ava's dot burst exactly once, at her win. Ben never bursts on selection, only on his own win.
  Neither CBAvatar ever sees a downward (1→0) change, so `CBAvatar.tsx:49` (`!==`) can no longer fire a
  spurious celebrate clip.
- **Control run at 5bcf29f.** Same script on the old code: tapping Ben gave Ben 1 burst, and CBAvatar Ava
  went 1→0. Tapping Ava again gave Ava a 2nd burst. Ben's own win brought him to 3 bursts. So the repro
  detects the bug, and c1dd306 removes it.
- **Browser cross-check.** After the win, LAUNCH AGAIN and tapping Ben: `benBurst: false`, `benShards: false`,
  `avaBurst: true`.
- **Regression test.** `FocusPage.test.tsx:357-377`.

## Other items taken in c1dd306
- **S1 fixed.** During a mission all four modes are at effective opacity 0.2 (the selected one is no longer
  the faintest); at idle, unselected are 0.82 and selected 1 (`:184`).
- **S2 fixed.** The selection ring is a `boxShadow` (`:178-180`). A real Tab keypress onto the selected QUICK
  button matched `:focus-visible`, with a blue 3px outline visible in the screenshot.
- **S4 / T3 fixed.** Static `aria-label` with `aria-valuetext` (`:234,238`); tests go through
  `getByRole('progressbar')`.
- **N4 fixed.** QUICK is 🛸 (`modes.ts:14`) and no longer duplicates the LAUNCH button or the progress
  rocket. Ids, labels, minutes and stars are untouched; `modes.test.ts:24-32` is still green.

## Acceptance map (updated rows only; all other rows from the first review stand as Met)

| Issue | Acceptance bullet | Status at c1dd306 |
|---|---|---|
| #79 F1 | Pre-reader can tell modes apart by picture alone | Met. The icons are still distinct (⚡🛸🌙🦸, `modes.test.ts:36-39`), and the running-state dim is no longer inverted. |
| #80 F2 | Progress readable without MM:SS digits | **Met** (was Partial). Rocket and wake are both visible and aligned (see the B1 table). |
| #80 F2 | No layout-property animation | Met. Unchanged, `scaleX` / `translateX` only. |
| #80 F2 | Reduced motion: clear complete vs incomplete | Met. Unchanged; done forces `fill = 1` (`:53`) and the stamp persists. |
| #81 F3 | Completion obvious with sound off / on | **Met** (the B2 false positive is gone). Stamp, face burst for the finishing pilot only, and `fanfare` (`:62`). |
| #81 F3 | Reduced motion: static stamp reads as done | Met. Unchanged. |
| #82 F4 | Buddy matches pilot · emoji fallback · no star/charge side effects | Met. The fix commit doesn't touch it; the browser again showed `st_star_spends` `[]` and bonus `{kidA: 4}`. |

## Findings

### Blocking
- None.

### Non-blocking
- **N6 (new) · Rocket overhangs the track at done.** `FocusPage.tsx:258-266`.
  - At done the rocket overhangs the track's right edge by about 10px (x 768–794 against a track edge of 784),
    because the rocket is centred on the 100% point.
  - It stays well inside the blue panel and reads as "arrived". Fine as is.
- **Carried forward, still open:**
  - N1: the buddy ignores `activeTripFor`, so it shows while the creature is away (`:47,216`).
  - N2: the buddy stays on `idle` at the win (`:221-226`).
  - N3: unrequested but harmless additions (legend rename, stamp banner, progressbar role).
  All are unchanged and non-blocking. N4 and N5 are resolved.
- Out-of-scope items (durations, star amounts, SKIP visibility, timer logic) are still untouched by the fix
  commit.
