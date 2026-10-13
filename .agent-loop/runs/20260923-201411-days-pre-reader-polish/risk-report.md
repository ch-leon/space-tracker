# Risk Report — leon/gh-83-86-days-pre-reader-polish (fresh-context re-review at cb72dcb)

Declared task risk: medium. The `feature` label maps to medium in `risk.yml` `task_label_risk`, and it appears on #83, #85, #86 and #36 alongside `risk:low`. AGENTS.md "Risk and outward actions" says to take the highest applicable class. #84 is low on its own.
Touched-path risk: medium. `src/` matches all 13 files; `.test.` (low) matches 6 of them; no high pattern matches.
Highest risk: medium
Needs deep-review panel: no
Irreversible outward actions: none

## Evidence

### Labels
| Issue | Labels | Label risk |
|---|---|---|
| #36 | climb, feature, risk:low | medium |
| #83 | feature, polish, risk:low | medium |
| #84 | content, polish, risk:low | low |
| #85 | polish, feature, risk:low | medium |
| #86 | polish, feature, risk:low | medium |

`polish`, `content` and `climb` are not mapped in `risk.yml`.

### Changed files (`git diff --name-only c2cacfc...cb72dcb`)
- src/contexts/AppSettingsContext.test.tsx (new in cb72dcb)
- src/contexts/AppSettingsContext.tsx
- src/features/days/DaysPage.test.tsx
- src/features/days/DaysPage.tsx
- src/features/days/dayStickers.test.ts
- src/features/days/dayStickers.ts
- src/features/family-hq/FamilyHqPage.test.tsx
- src/features/family-hq/FamilyHqPage.tsx
- src/lib/date.test.ts
- src/lib/date.ts
- src/lib/speech.test.ts
- src/lib/speech.ts
- src/types.ts (new in cb72dcb)

### Policy matches
Matching is a case-insensitive substring match, run mechanically with `grep -iF` over the file list.
- High patterns: none matched. Checked `.github/workflows/`, `.env`, `supabase/`, `migrations/`, `secrets`, `auth`, `rls`, `payment`.
- Medium: `src/` matched 13 files; `package.json` matched 0.
- Low: `.test.` matched 6 files.

### Outward-action scan
Scanned the lines added in cb72dcb for `fetch(`, `supabase`, `XMLHttpRequest`, `WebSocket` and `sendBeacon`: no matches (grep exit 1). Speech stays on the device. There is no deploy, release, cloud resource, email, Slack, remote delete, secret rotation or force-push.

### Persistence
localStorage only (`st_sticker_season`, `st_days_tutorial_spoken`). There is no DB or RLS surface, so the RLS test is n/a.

## Decision

This is medium risk and the first-pass blocker B1 is closed. Required checks are green:
- Re-run at cb72dcb by this reviewer: typecheck, lint, focused vitest (107 tests), `npm test` (492 tests) and build all exited 0.
- `delivery:check` exited 0 per the coordinator, and was 0 in the first pass.

It is eligible for the `risk.yml` medium path (`auto_merge: true`). No deep-review panel is needed and there is no outward action to confirm.

The global kill-switch still applies: `.agent-loop/project.yml` has `auto_merge_enabled: false`, so the merge goes through the kill-switch path, not autonomously.

Before merge, `verification.md` must be added to this run folder (done-criteria). Stale draft PR #25 will conflict on `src/contexts/AppSettingsContext.tsx`.

VERDICT: PASS
