# Standards + Test Review — leon/gh-77-78-quests-victory-lucky (re-review at e0e31cc)

Reviewer: fresh-context (isolated worktree, detached at **e0e31cc**). Base `c2cacfc` = merge-base with origin/main.
Commits: bb7bbd7 (#77), 589d9d6 (#78), **e0e31cc (review fixes, the subject of this re-review)**.
Branch now touches 6 files (+428/−22). `src/lib/*` is no longer in the diff.

## Checks run at e0e31cc (exit codes)
| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | |
| `npm run lint` | 0 | |
| `npx vitest run src/features/quests src/features/creature src/lib/stars.test.ts src/hooks` | 0 | 11 files / **117** tests |
| `npm test` | 0 | **53 files / 455** tests, none skipped |
| `npm run build` | 0 | |
| `npm run delivery:check` | 0 | `{"valid":true}` |
| Reviewer probe (temp vitest files in scratchpad, outside the repo, deleted after) | — | results below |

## Standards axis

### Blocking
None. Previous **B2 is resolved**: `src/features/quests/MissionStrip.tsx:20` now uses `mixHash(hashStr(...))`. The probe
rendered the real `MissionStrip` at 100%:
- `Wed:all` [[29,54],[55,72],[30,46],[30,18],[69,31],[9,28]]
- `Mon:kidA` [[36,30],[39,46],[81,62],[41,15],[51,25],[42,22]]
- `Sun:all` [[79,44],[32,36],[88,28],[70,73],[29,65],[85,19]]
- `Thu:all` [[75,61],[35,10],[79,47],[59,79],[51,53],[69,50]]
- `Fri:kidA` [[18,34],[55,76],[81,50],[72,47],[68,27],[71,72]]

All contexts are spread out and every position stays within 8–91% / 10–79%. Output is deterministic, with no
`Math.random`.

### Non-blocking
- `src/features/creature/species.test.ts:101-102` — the drift test finds manifests through `process.cwd()` and
  `continue`s when none exists. If vitest runs from a different cwd, or `public/sprites` moves, **zero drift cases are
  generated and the suite still passes silently**. `npm test` runs from the package root, so it works today. Resolve the
  path relative to the test file (`new URL('../../../public/sprites/', import.meta.url)`) and assert that the gearwolf and
  sabertiger manifests were found. This is by inspection: the sandbox refused a cwd-change run.
- `src/features/creature/species.test.ts:99-112` compares manifest clip *keys* with `authored` but does not check that
  each manifest `file` exists on disk. Worth a later addition.
- Carried over, all unchanged:
  - `MissionStrip.tsx:124`: `MC.warm` (the "selected/hover" token) is only 1.15:1 against paper as the win tint. Leon
    should check it visually.
  - `QuestsPage.tsx:69`: `coin` is also the spend/pledge cue (`ShopPage.tsx:37`, `GoalsPage.tsx:83`). Taste call.
  - `MissionStrip.tsx:107`: `run` is gated on `species.loco?.run` rather than `isClipAuthored`.
  - Pre-existing hex in `CBCompanionJourney.tsx:42,97-99`. That file is not in the diff.
- e0e31cc adds no hex literals, adds no inline primitive styles, and has no vocabulary issues.
  `CONTEXT.md:28` "goal ×0.75" is accurate again now that the rounding is reverted.

## Test axis

### Blocking
None. Previous **B1 test half resolved**:
- `QuestsPage.test.tsx:387` asserts `cb-slap` on the first view of a lucky today.
- `:408` asserts it is absent on a revisit.
- `:423-437` covers a non-today lucky date: static stamp, no coin, `st_lucky_seen` stays `[]`.

I checked that the drift test compares against the files on disk with a mutation. I ran the branch's real
`species.test.ts` with gearwolf `authored` mocked to `['idle','run','celebrate']`, and it **fails**:
`expected [ 'idle', 'run' ] to deeply equal [ 'celebrate', 'idle', 'run' ]` (`species.test.ts:110`). The sabertiger case
still passes.

### Non-blocking
- `MissionStrip.test.tsx:163-177` checks spread at behaviour level (≥3 distinct lefts, ≥2 distinct tops), not exact
  pixels. That's good. The `tops ≥ 2` check alone is what would have caught the old clump (it had 6 lefts but 1 top).
- `QuestsPage.test.tsx:42-45` `luckyStampAnimation()` reads CBBurst's root inline style. That's coupled to the
  implementation, but it's the only observable jsdom offers. Acceptable. The comment names the coupling.
- Carried over and unchanged: `MissionStrip.test.tsx` background-rgb assertions and CBSprite probe-`<img>` coupling.
  There is no automated mute or reduced-motion test (global mechanisms, jsdom limits), so record a manual check.
- The duplicated assertion in `species.test.ts` has been removed. No checks were skipped.
