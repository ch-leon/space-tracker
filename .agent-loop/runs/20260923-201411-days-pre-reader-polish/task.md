# Task — Days pre-reader polish: D-A #83 · D-B #84 · D-C #85 · D-D #86

**Issue:** https://github.com/ch-leon/space-tracker/issues/83 (labels: feature, polish, risk:low)
**Also lands:** #36 C7 speech wrapper contract (`src/lib/speech.ts`) — D-A says "prefer shared
src/lib/speech.ts once C7 lands; otherwise a local wrapper matching C7's contract". Landing the
shared lib avoids a throwaway local copy; C7's declared API is implemented verbatim.
**Origin:** Leon specced #75–#86 on 2026-09-23 and asked for them to be done (chat, this session).
**Branch:** leon/gh-83-86-days-pre-reader-polish off origin/main c2cacfc (one commit per issue; bundled because the repo merge kill-switch blocks auto-merge, so stacked per-issue PRs would conflict on DaysPage.tsx)
**Refs:** docs/reviews/2026-07-15-design-review.md item 5 (Days audio for pre-readers)

## Acceptance (from issue)
- With sound on, day names are spoken at pick / place / win
- With sound off, silent
- jsdom tests no-op safely

## Non-goals
Second daily win; changing +5★; drag-and-drop; audio files.

## D-B · #84 Days sticker seasons (content + switcher) — labels: content, polish, risk:low
Acceptance: ≥2 seasonal sets beyond default · active set obvious on the tray · registry test (7 weekdays, unique days, CB colours).
Decision: auto-rotate set by calendar month (deterministic) + parent override in Family HQ (persisted `st_sticker_season`, default `auto`).

## D-C · #85 Days win postcard beat — labels: feature, polish, risk:low
Acceptance: first win of day has a clear picture beat + existing tada · already-won path does not re-fire the big beat · reduced motion still readable.

## D-D · #86 Days first-run voice tutorial — labels: feature, polish, risk:low
Acceptance: tutorial speaks once per install/profile rule chosen · skippable/muted via sound toggle · does not block placing stickers.
