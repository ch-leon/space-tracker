## Summary

Pre-reader polish for the **Days "Time Explorer"** mini-game — four of the issues Leon specced on 2026-09-23, one commit each, plus the shared speech wrapper they need. Bundled into one PR because the repo merge kill-switch (`auto_merge_enabled: false`) means stacked per-issue PRs would conflict on `DaysPage.tsx`; each commit still maps to one issue.

| Issue | Commit | What kids get |
|---|---|---|
| #36 C7 speech wrapper | `src/lib/speech.ts` | `speak / stopSpeaking / speechAvailable` per the pinned C7 contract (en-AU → en-GB → en, rate 0.9, pitch 1.1, cancel-before-speak, jsdom no-op, injectable synth) + `onStart` |
| #83 D-A spoken day names | `feat(days): speak day names…` | Weekday spoken on pick, place, lift-out, and the ordered three on a win — behind the sound toggle |
| #84 D-B sticker seasons | `feat(days): seasonal sticker sets…` | CLASSIC / SPACE / AUTUMN / BIRTHDAY sets (CB colours), month table (AU autumn Mar–May), parent override in Family HQ (`st_sticker_season`), set chip on the tray |
| #85 D-C win postcard beat | `feat(days): first-win Time Explorer postcard…` | First win: slap burst + inline "TIME EXPLORER!" day-stamp postcard + confetti; replay win: quiet burst, no confetti |
| #86 D-D voice tutorial | `feat(days): first-run spoken tutorial…` | Once per child (`st_days_tutorial_spoken`), flag burnt only when speech actually starts, mute defers / cuts, never blocks taps |

Fix-pass commits take every fresh-context review finding (mute now cuts in-flight speech; tutorial flag on `onstart`; types layering; explicit month table; deterministic month stamp; StrictMode retry).

## Verification (all exit 0 at HEAD)

- `npm run delivery:check` · `npm run typecheck` · `npm run lint` · `npm test` → **55 files / 492 tests** (main: 53 / 439) · `npm run build`
- `test:rls` skipped — no DB/schema change (localStorage keys only)
- Details: `.agent-loop/runs/20260923-201411-days-pre-reader-polish/verification.md`

## Risk

**Medium** (`feature` label + `src/` paths; no auth / supabase / RLS / workflows; no outward actions). Deep-review panel not required.

## Review

Fresh-context review (separate session, opus): round 1 **BLOCKED** on B1 (sound toggle did not stop speech already playing) → fixed in `cb72dcb` with tests; round 2 **PASS**, no blocking findings. Reports in the run directory.

## Known limitations / needs Leon's iPad

- Real-device speech is unverified (voice availability, en-AU voice, whether an utterance queued on a cold load of `/days` is dropped). The `onStart` gating makes a dropped utterance safe: the tutorial simply replays on the next visit.
- Check by ear on the iPad with a **production build** (`npm run build && npm run preview`), not the dev server: open Days with a fresh child, sound on → tutorial once, then day names on every pick/place; mute mid-sentence → silence.
- Stale draft PR #25 also edits `AppSettingsContext.tsx` and will conflict with this branch.

## Merge policy

`merge-policy-check.sh` → `MERGE_BLOCKED autonomy_disabled` (project.yml kill switch). Held for Leon's one-line go-ahead; no other gate is open.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
