# Task — Focus pre-reader polish: F1 #79 · F2 #80 · F3 #81 · F4 #82

**Issues:** https://github.com/ch-leon/space-tracker/issues/79 · /80 · /81 · /82
**Origin:** Leon specced #75–#86 on 2026-09-23 and asked for them to be done (chat, this session).
**Branch:** leon/gh-79-82-focus-pre-reader-polish off origin/main c2cacfc (one commit per issue; bundled
because the repo merge kill-switch blocks auto-merge, so stacked per-issue PRs would conflict on FocusPage.tsx)
**Refs:** docs/superpowers/specs/2026-08-18-pre-reader-juice-design.md (picture-first, wake fill = scaleX,
three intensity tiers, GPU transforms only, reduced-motion stills that still read as done)

## F1 · #79 Focus mode comic panels — feature, polish, risk:low
Acceptance: pre-reader can tell modes apart by picture alone · mode star/minute values unchanged · CB tokens only.
Non-goals: new durations/star amounts; kid-visible SKIP.

## F2 · #80 Focus countdown rocket wake fill — feature, polish, risk:medium
Acceptance: progress readable without MM:SS · no layout-property animation (transform/opacity only) ·
reduced motion still shows clear complete vs incomplete. Metaphor: wake FILLS toward complete (mirrors Quests).

## F3 · #81 Focus mission-complete slap — feature, polish, risk:low
Acceptance: completion obvious with sound off (picture) and on · reduced motion: static stamp still reads as done.
Intensity: below full-day Quests win, above idle.

## F4 · #82 Focus buddy — feature, polish, risk:low
Acceptance: buddy matches selected pilot's creature when one exists · missing pack → emoji fallback (CBSprite rule) ·
no star or charge side effects. Read-only; no care/charge/climb from this surface.
