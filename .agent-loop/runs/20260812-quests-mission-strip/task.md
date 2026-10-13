# Task — Quests home screen rework: Mission Strip + animated crew

**Origin:** Leon, in chat 2026-08-12 — unhappy with the Quests home screen ("very
cluttered, even though there is a lot of random space"). Direction A (consolidate)
chosen from three options; additions: animated per-child avatars, "go bigger" rocket
journey animation with the crew riding as passengers, day tabs kept as a slim row.

**Spec:** docs/superpowers/specs/2026-08-12-quests-mission-strip-design.md (approved in chat)
**Plan:** docs/superpowers/plans/2026-08-12-quests-mission-strip.md (10 tasks)
**Branch:** claude/quests-mission-strip off origin/main (39eb5be, includes #17)

**Measured problem (live app):** progress readout rendered 2× per breakpoint (+3 crew
★-counts); rocket rail ~86% blank, mission banner ~88% blank; hardcoded bedtime hero
card 54% blank; auto-rows-fr sibling inflation; 58 bordered boxes above the fold
desktop / first task card 485px down on mobile.

**No Linear issue** — Linear MCP unauthenticated this session (same gap as PRs #12–15);
this file is the issue record.
