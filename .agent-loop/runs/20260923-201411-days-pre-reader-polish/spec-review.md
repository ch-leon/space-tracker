# Spec Review — leon/gh-83-86-days-pre-reader-polish (re-review at cb72dcb)

Sources: GitHub issues #36, #83, #84, #85 and #86; `task.md`, including the decision that the flag is burnt only when the tutorial is actually spoken. This pass re-checks cb72dcb against the first-pass findings.

The acceptance maps from the first pass still hold. Only the rows that changed are listed below.

Probes are throwaway Vitest files kept in the session scratchpad, not committed. They render the real `Header`, `DaysPage` and `FamilyHqPage` inside `AppProviders` with a fake `speechSynthesis`, which is:
- asynchronous: `speak` queues, and the utterance starts on the next macrotask and fires `onstart`;
- cancellable: `cancel` drops a pending utterance or cuts one in flight.

## Changed acceptance rows

**#36, "everything behind the sound toggle".** Now **met**.
- `src/contexts/AppSettingsContext.tsx:49`: `if (!soundEnabled) stopSpeaking()`.
- Test: `AppSettingsContext.test.tsx:62`.
- Probe A: the tutorial queued, started and burnt the flag; the mute tap then logged `cancel(cut-in-flight)`.

**#86, "can be skipped / muted via the sound toggle".** Now **met**.

| Case | Behaviour |
|---|---|
| Mute before start | Deferred, not burnt (`DaysPage.test.tsx:381`, `:445`) |
| Mute mid-utterance | Cut (probe A). The flag stays burnt, so a mute counts as a skip. |
| Mute → unmute | Retries once (`:422`) |

**#86, "speaks once per profile", together with the recorded rule "burnt only when actually spoken".** Now **met**.
- `DaysPage.tsx:79-82` burns the flag in `onStart`.
- `speech.ts:66-70` wires `onStart` to `utterance.onstart`.
- Test `:414`: queued but never started leaves the flag unburnt.
- Probe C: a dropped utterance leaves the flag `{}`. The next visit queues, starts and burns `{"kidA":true}`.

**#83, pick includes lifting a sticker out of a slot.** `DaysPage.tsx:135`, test `:97`.

**#84, month switch.** `dayStickers.ts:76-89` now uses an explicit `AUTO_SET_BY_MONTH` table (Mar–May AUTUMN). Tests are in `dayStickers.test.ts`. September still resolves to CLASSIC; that is fine, and the parent can pin a set.

**#84 / N2, the AUTO button shows the resolved set.** `FamilyHqPage.tsx:211`.

The robustness of `/^🪐 SPACE$/` was checked by probe D, which rendered `FamilyHqPage` with the date faked to 15 Jan, Apr, Jul, Sep and Oct 2026:

| Month | AUTO button label | `/auto/i` matches | `/^🪐 SPACE$/` matches |
|---|---|---|---|
| Jan | `AUTO · 🪐 SPACE` | 1 | 1 |
| Apr | `AUTO · 🍂 AUTUMN` | 1 | 1 |
| Jul | `AUTO · 🪐 SPACE` | 1 | 1 |
| Sep | `AUTO · 🍎 CLASSIC` | 1 | 1 |
| Oct | `AUTO · 🪐 SPACE` | 1 | 1 |

Both queries in the test are unambiguous in every month, including the months when auto resolves to SPACE. `/auto/i` does not match "AUTUMN".

**#85 / N5, date stamp.** `DaysPage.tsx:23`, `:56-59`: fixed `MONTHS_SHORT`, so September renders "SEP" without depending on ICU.

## Regression hunt on the `onStart` flow

**Can the flag never burn on a path where the platform does speak?** Only if `onstart` fails to fire while audio plays. That could happen through the Chromium garbage-collection handler-loss bug (standards S7), or a TTS engine with no events (unverified). Either way the failure is fail-open: the tutorial replays on each Days visit for that child. It is not silent, and nothing is stuck. That is the right direction for a pre-reader tutorial, so it is non-blocking.

**Is `tutorialAttemptRef` still correct?** Yes, in production.

| Path | Result |
|---|---|
| Dropped on cold load | Ref records the attempt, no burn. No retry in the same mount unless sound is toggled; a retry inside that gesture works. The next mount retries (probe C). |
| Started | Burns the flag; the effect's re-run exits at `tutorialSpoken`. |
| Mute → unmute | Retries (test `:422`). |
| Player switch before start | The earlier kid is not burnt. |

The one wrong case is StrictMode in dev: the ref blocks the re-run after the strict cleanup cancels the utterance, so the tutorial is never audible under `npm run dev`. See standards S6; there is a one-line fix.

## Findings

**Blocking:** none. B1 is closed (probe A and the tests above).

**Non-blocking (still open or new):**
- N3 `src/features/days/DaysPage.tsx:98-99`: a replay win still plays the full `tada` and the win sentence. This was accepted in the first pass and is unchanged.
- N7 `src/features/days/DaysPage.tsx:87-89`: unmounting cuts the win sentence. Accepted, unchanged.
- N8 (new) `src/features/days/DaysPage.tsx:68`, `:87-89`: under StrictMode in dev the tutorial is silent (standards S6). Leon's listening check must use a prod build until the ref is cleared in the cleanup.
- N9 (new): the first-run tutorial on a real iPad (iOS gesture rule) is still **unverified on a device**. Probe C shows the logic recovers on the next visit. Whether a tap-initiated navigation to Days speaks on the first visit depends on React flushing the effect inside the tap, which only a device can confirm.
- Scope creep in cb72dcb: none. Each change maps to a first-pass finding.

VERDICT: PASS
