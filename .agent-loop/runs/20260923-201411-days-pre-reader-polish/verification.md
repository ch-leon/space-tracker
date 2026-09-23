# Verification — Days pre-reader polish (leon/gh-83-86-days-pre-reader-polish)

Head: cb72dcb (cb72dcb fix pass on top of 22a4e21 a80be1a 4c38d06 ada9368 613ed99) · base: origin/main c2cacfc
Run from a clean `npm ci` in this worktree (the worktree's stale July node_modules were replaced first — the
original "baseline" of 11 failing files / typecheck exit 2 was a missing-deps artefact, not a main regression).

## Commands (all exit 0, run at HEAD)
- `npm run delivery:check`: passed
- `npm run typecheck`: passed
- `npm run lint`: passed (zero warnings)
- `npm test` (`vitest run`): passed — **55 files / 492 tests** (baseline on main: 53 files / 439 tests; +2 files, +53 tests)
- `npm run build`: passed (tsc + vite; pre-existing >500kB chunk warning only)
- `npm run test:rls`: skipped — no database, schema or RLS change (localStorage keys only:
  `st_sticker_season`, `st_days_tutorial_spoken`)

## Per-issue evidence
- #36 C7 speech wrapper — `src/lib/speech.test.ts` 18 tests: no-op without synth / disabled; cancel-before-speak;
  en-AU → en-GB → en voice preference; rate 0.9 / pitch 1.1; empty text no-op; onStart fires only on utterance.onstart.
- #83 D-A spoken day names — DaysPage tests: pick / place / lift / win speak full names with `enabled` mirroring
  the sound toggle; cancel-tap silent; wrong board no win sentence.
- #84 D-B sticker seasons — `dayStickers.test.ts` 9 tests (4 sets, 7 unique weekdays each, CB accent colours,
  unique emojis, explicit month table, determinism); DaysPage chip + `data-sticker-set`; Family HQ parent-only
  picker persisted to `st_sticker_season`; win with a non-classic set still +5 once.
- #85 D-C postcard beat — first win: postcard + confetti + slap; replay: quieter burst, no confetti/postcard;
  ledger still exactly +5.
- #86 D-D voice tutorial — once per child; flag burnt only on `onStart`; sound-off defers without burning;
  mute→unmute retries once; muting mid-tutorial calls `stopSpeaking`; taps not blocked; unmount stops speech.

## Fresh-context review
Round 1 (opus, read-only): standards PASS (5 non-blocking) · spec **BLOCKED** on B1 (mute did not cut in-flight
speech) · risk medium, no panel, no outward actions · test axis PASS. All blocking + non-blocking items taken in
cb72dcb. Round 2: see standards-review.md / spec-review.md (updated by the reviewer).

## Not verified
- Real-device speech (iPad Safari / Chrome): voice availability, en-AU voice presence, and whether an utterance
  queued on a cold load of /days is dropped (the onStart gating makes that safe: the flag is not burnt, the
  tutorial replays on the next visit). Leon's iPad check: open Days with a fresh child, sound on — expect the
  tutorial once, then day names on every pick/place.
- Visual look of the postcard stamp / sticker chip in a browser (RTL-only; no dev-server screenshot this run).
