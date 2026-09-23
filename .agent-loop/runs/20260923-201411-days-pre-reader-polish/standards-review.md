# Standards + Test Review — leon/gh-83-86-days-pre-reader-polish (re-review at cb72dcb)

Fixed point: c2cacfc (merge-base with origin/main). HEAD: cb72dcb. There are 6 commits:

| Commit | Issue |
|---|---|
| 22a4e21 | #36 |
| a80be1a | #83 |
| 4c38d06 | #84 |
| ada9368 | #85 |
| 613ed99 | #86 |
| cb72dcb | review follow-ups (11 files, +202/−40) |

This pass re-checks only `git show cb72dcb` and the files that result from it, against the first-pass findings. Reviewer: fresh-context session, read-only on `src/`.

## Standards Review

**Blocking:** none.

**First-pass findings, re-checked:**
- S1 is **closed**. `StickerSetId` and `StickerSeason` now live in `src/types.ts:167-169`. `dayStickers.ts` re-exports them. `AppSettingsContext.tsx` imports from `../types` and `../lib/speech` only. `grep -rn "features/" src/contexts` exits 1 (no matches). The new `contexts → lib/speech` runtime import is an allowed direction.
- S2 is **partly closed**; see S6.
- S3 is still open and non-blocking. `src/lib/speech.ts:37-41`: `speechAvailable()` still ignores the injectable `utteranceCtor`. The misleading test title was fixed (T3).
- S4 (branch name) and S5 (conflict with the open draft PR #25 on `AppSettingsContext.tsx`) are still open and non-blocking. They are process and coordination notes and don't change.

**New in cb72dcb, non-blocking:**
- S6 `src/features/days/DaysPage.tsx:68` and `:87-89`. The commit message says the StrictMode case is fixed. Only the burnt flag is fixed; the tutorial is still silent under `npm run dev`.
  - Probe B, with a realistic fake synth (async start; `cancel` drops a pending utterance), logged `["cancel(idle)","queue:Put the days","cancel(drop-pending)"]` and the flag stayed `{}`.
  - The cause: StrictMode's simulated unmount runs `stopSpeaking()` before the utterance starts. `tutorialAttemptRef` then blocks the re-run.
  - Production is unaffected. Probe A: queue → start → flag.
  - A one-line fix: clear the ref in the unmount cleanup (`return () => { stopSpeaking(); tutorialAttemptRef.current.clear() }`). Until then, a manual listening check must use a prod build (`npm run build && npm run preview`), not the dev server.
- S7 `src/lib/speech.ts:66-70`: the utterance that carries the `onstart` handler is held only in a local variable. Chromium has a long-standing bug where handlers are lost if the utterance object is garbage-collected before events fire. That usually bites `onend` on long utterances, rarely `onstart`. The failure would be fail-open: the tutorial repeats each visit, it doesn't go silent. Cheap hardening: keep a module-level reference to the current utterance.

## Test Review

**Checks I re-ran on cb72dcb (exit codes):**

| Command | Result |
|---|---|
| `npm run typecheck` | 0 |
| `npm run lint` | 0 |
| `npx vitest run src/features/days src/contexts src/lib/speech.test.ts src/features/family-hq` | 0 (8 files / 107 tests) |
| `npm test` | 0 (55 files / 492 tests) |
| `npx vite build --outDir <scratchpad>/dist2` | 0 |

`delivery:check` was not re-run; the coordinator reports exit 0, and it was 0 in the first pass.

**Blocking:** none.

**First-pass findings, re-checked:**
- T1 is **closed**. `src/contexts/AppSettingsContext.test.tsx:62` ("muting cuts any speech in flight; unmuting does not") covers it, as does `DaysPage.test.tsx:445`. Probe A confirmed end to end with the real `lib/speech`: after the mute tap the log was `["cancel(cut-in-flight)"]`.
- T2 is **closed**: `DaysPage.test.tsx:422` ("mute → unmute retries the tutorial once and then persists it").
- T3 is **closed**: the tests at `speech.test.ts:39` and `DaysPage.test.tsx:302` were renamed.
- T4 is **closed**: `dayStickers.test.ts` now asserts named ids (autumn for Mar–May, classic for June), and a 12-month coverage and determinism test was added.
- T5 is still open and non-blocking: the real default-synth path under jsdom is still exercised only through `stopSpeaking` being called for real in unmocked `AppProviders` tests.
- T6 is still open: the run folder has no `verification.md` yet, and done-criteria require one before merge.

**New in cb72dcb, non-blocking:**
- T7 `src/features/days/DaysPage.test.tsx:445` is titled "muting mid-tutorial cuts the voice … without burning a later retry". Its mock never fires `onStart`, so it models *queued, not started*, not mid-tutorial.
  - In a real browser a tutorial is only "mid" after `onstart`, which is when the flag is burnt. Probe A showed the flag was already `{"kidA":true}` before the mute.
  - So muting mid-tutorial *does* consume the one-shot. That is an acceptable behaviour (mute = skip, per the #86 wording), but the title claims the opposite.
  - Rename it, or add a started-then-muted case that asserts the flag stays burnt.
- Positive: the new `speakAndStart` / `speakDropped` fakes (`DaysPage.test.tsx:17-22`) model the real contract (queued vs started) at the device boundary. `speech.test.ts` "speak onStart" proves that `onStart` fires on `utterance.onstart` and not on queue (`:147-165`).

VERDICT: PASS
