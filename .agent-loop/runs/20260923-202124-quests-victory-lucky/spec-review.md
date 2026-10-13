# Spec Review — #77 (Q2 victory idle audit) · #78 (Q3 lucky-day moment) — re-review at e0e31cc

Sources unchanged: issues #77/#78, `docs/reviews/2026-07-15-design-review.md` item 7, pre-reader juice spec (ladder
step 6, mute, reduced-motion), MC UI spec.

## Acceptance map (at e0e31cc)

### #77
| Acceptance | Code | Test | Status |
|---|---|---|---|
| After dismiss, the strip still reads as won (picture-first) until the next day / reset | Victory derived from pct: `MissionStrip.tsx:95-96,120,124,129-148`. Sparkles spread via mixHash: `:20`. Gearwolf celebrate→idle: `species.ts:96,162-181` | `QuestsPage.test.tsx` (victory persists after dismiss); `MissionStrip.test.tsx:146-177,194+`; `species.test.ts:65-112` | **Met** (spread probe-verified). The tint legibility (1.15:1) still needs Leon's visual check |
| Test or documented manual check on iPad viewport | — | RTL | Met via "test". No iPad manual check documented → verification.md follow-up |

### #78
| Acceptance / scope | Code | Test | Status |
|---|---|---|---|
| Short reveal moment (burst/stamp/sound behind mute), first Quests open that day | Reveal latched in `revealFor` state and gated to today: `QuestsPage.tsx:60-75`. Stamp `MissionStrip.tsx:150-169` | `QuestsPage.test.tsx:379-437` | **Met** (probe below) |
| Lucky day obvious without reading | Gold `CBBurst` stamp on every lucky date | `MissionStrip.test.tsx` lucky cases | Met |
| Goal number stays friendly after ×0.75 | — (reverted) | — | **N/A**: no day-goal numeral is rendered on any surface. `grep '\.goal\b'` over `src/**/*.tsx` has no hits; the strip shows only `%` (`MissionStrip.tsx:178`); the MC reskin hid star chips |
| Honours reduced motion + sound toggle | `audio.ts:83-84`; `global.css:228-235` | none (mocked/jsdom) | Met by global mechanisms. Manual check follow-up |
| Economy untouched | `git diff c2cacfc -- src/lib/stars.ts src/lib/stars.test.ts` is **empty**; `LUCKY_GOAL_STEP` is gone (`git grep` exit 1); `git diff c2cacfc...HEAD -- src/lib src/hooks src/contexts src/types supabase` lists **0 files** | — | **Met. No economy-threshold change remains anywhere on the branch** |

## Blocking
None. Status of the earlier blockers:
- **B1 resolved.** Probe (real providers, `<StrictMode>`, lucky today):
  - After mount: `cb-slap .28s cubic-bezier(.2,1.4,.4,1) both`.
  - It **stays** after a `rerender` and after a crew-filter click, i.e. it isn't dropped on follow-up renders.
  - Coin played **exactly once** under StrictMode.
  - `st_lucky_seen` = `["<today>"]`.
  - Remount: animation `""`, 0 coins (static).
  - The branch's own test (`QuestsPage.test.tsx:423-437`) covers a lucky non-today date via DayPicker: static, no coin,
    `st_lucky_seen` `[]`.
- **B2 resolved** (see standards-review).
- **B3 resolved** by option (a): revert, with bullet 2 recorded as N/A (above).

## Non-blocking
- **The slap replays within a session.** Probe: on a lucky today, switch to another day and back to today, and the
  `cb-slap` animation is re-applied. With `revealFor === date` still true, the stamp either remounts or its animation goes
  from unset to set. There's no second coin. That's harmless and arguably fun, but the comment at `QuestsPage.tsx:54`
  says "once". Clear `revealFor` after the first reveal (e.g. on day change) if a strict single slap is wanted.
- `QuestsPage.tsx:39,66` — `date` is memoised on `selectedDay` only (pre-existing). A Quests page left open past midnight
  keeps yesterday's `date`, so `date !== todayIso()` and the new lucky day isn't revealed until remount or a day
  change. This is a pre-existing staleness issue, not a regression.
- Carried over:
  - iPad cold launch: Quests is the landing route (`App.tsx:26`), so the coin plays on mount before any gesture. It may
    be deferred or lost, and the date is marked seen regardless.
  - `st_lucky_seen` grows without bound (now only for today's dates, so at most one entry per lucky day).
- Scope: no creep. The today-only gate matches the issue's wording ("first Quests open *that day*").

## Follow-ups for the orchestrator's verification.md
1. iPad 1180×820 / 820×1180 and 375×812: victory strip after dismiss (sparkle spread, MC.warm tint legibility,
   overlap between stamp, caption, sparkles and % readout); lucky stamp slap with normal and reduced motion.
2. iPad cold launch on a lucky today: is the coin audible, deferred or lost?
3. Harden the drift test's path resolution (standards-review).
