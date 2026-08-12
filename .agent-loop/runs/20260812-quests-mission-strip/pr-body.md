## Summary

Reworks the Quests home screen per Leon's direction ("cluttered but full of random
space") — spec: `docs/superpowers/specs/2026-08-12-quests-mission-strip-design.md`.

- **Mission Strip**: one animated journey-scene panel (parallax stars, milestone
  planets, rocket with flame/exhaust/bob, crew riding as passengers, landing at
  100%) replaces all three previous progress surfaces (mission-jar banner,
  RocketRail, HeroBanner). The ★ readout now renders exactly once.
- **CBAvatar**: animated per-child sprite avatars (CBSprite pipeline, emoji/static
  fallback until Leon's art lands) rendered through CBCrewDot everywhere — crew
  filter, card dots, rocket portholes, Family HQ. Celebrate clip fires on
  completion taps. `/sprites` gallery gains an avatars section.
- **Card chrome diet**: uniform grid (mosaic shapes, hardcoded bedtime hero and
  `auto-rows-fr` sibling inflation removed — both measured bugs), `#N` badges and
  oversized bursts dropped, crew buttons gain accessible names, DayPicker slimmed.
- Pure journey math TDD'd in `src/lib/journey.ts`; all motion is CSS under the
  global reduced-motion override.

**Measured**: boxes above the fold 58 → 31 (desktop); first task card on mobile
485px → 342px from top; single progress readout.

## Test plan

- [x] `npm run typecheck` / `npm run lint` — clean
- [x] `npx vitest run` — 377/377 (23 new tests across journey/CBAvatar/CBRocketJourney/MissionStrip/gallery)
- [x] `npm run build`
- [x] Live browser pass desktop + mobile: rocket flight on completion, crew filter
      solo ride, 100% landing + celebration, no sibling card inflation
      (details: `.agent-loop/runs/20260812-quests-mission-strip/verification.md`)

🤖 Generated with [Claude Code](https://claude.com/claude-code)
