# Task — Quests polish: Q2 #77 victory idle audit · Q3 #78 lucky-day celebration

**Issues:** https://github.com/ch-leon/space-tracker/issues/77 · /78
**Origin:** Leon specced #75–#86 on 2026-09-23 and asked for them to be done (chat, this session).
**Branch:** leon/gh-77-78-quests-victory-lucky off origin/main c2cacfc (one commit per issue)
**Refs:** docs/superpowers/specs/2026-08-18-pre-reader-juice-design.md · docs/reviews/2026-07-15-design-review.md #7
· docs/superpowers/specs/2026-08-28-mechanical-companions-ui-design.md (Quests now uses MC tokens)

## Q2 · #77 Quests victory idle persistence audit — tests, polish, risk:low
Acceptance: after dismiss, strip still reads as won (picture-first) until next day/reset · test or documented
manual check on iPad viewport.
Audit finding (pre-implementation): victory state IS derived from pct (data-victory + tinted panel persist after
Celebration dismiss). Regression: at 100% TravelerSprite switches to the species `celebrate` clip; gearwolf has no
celebrate.png so CBSprite falls to the emoji → the winning companion DEGRADES from pixel sprite to 🐺 at the moment
of victory. Fix: species registry declares authored clips; clipFor falls back to idle for unauthored art.

## Q3 · #78 Lucky-day celebration moment — feature, polish, risk:low
Acceptance: lucky day obvious without reading · goal stays friendly after ×0.75 · honours reduced motion + sound toggle.
Non-goals: changing 20% chance; new star sources.
