# Verification — 20260715-194107-creature-companion

## Required checks (.agent-loop/checks.yml) — all green

| Check | Command | Result |
|---|---|---|
| typecheck | `npm run typecheck` | PASS (clean, run after every task) |
| lint | `npm run lint` | PASS (clean, run after every task) |
| test | `npm test` | PASS — 217/217 tests, 30/30 files |
| build | `npm run build` | PASS — tsc + vite build, PWA precache manifest emitted |

Optional `rls-test`: N/A — no DB change in this feature (persistence uses the
localStorage seam per spec amendment; SQL + RLS land with BAK-141).

## TDD trail

- Task 1 `lib/creature.test.ts`: FAIL (module not found) → PASS 12/12
- Task 2 `CBSprite.test.tsx`: FAIL → PASS 4/4
- Task 3 `species.test.ts`: FAIL → PASS 4/4
- Task 4 `useCreature.test.tsx`: FAIL → PASS 5/5
- Task 6 `CreaturePage.test.tsx`: FAIL → PASS 4/4
- Task 7 widened `MiniAppId`; 2 existing tests broke as the plan predicted
  (AppSettingsContext + FamilyHqPage last-mini-app assertions) — fixed by including
  'creature' in the toggle-off sequences, assertions not weakened.

## Browser verification (dev server, Task 8.2) — performed by orchestrator

1. ✅ Fresh profile (localStorage cleared): 🐾 Creature tab appears in nav.
2. ✅ /creature shows StarterPicker: 4 species cards (emoji fallback, halftone panels),
   name input, ADOPT disabled until species + name present.
3. ✅ Adopt (Ember, "Blaze") → care screen: "BLAZE THE EMBER", sprite panel with emoji
   fallback + "FEELING GREAT!", 3 full stat bars, crew-dot hero picker (3 seed kids).
4. ✅ Zero-star denial: with 0 earned, FEED tap → no care event, no spend recorded.
5. ✅ Decay math live: creature aged 12h → Hunger 50 / Cleanliness 67 / Energy 75
   (exactly 24h/36h/48h rates).
6. ✅ Paid action: with 20★ earned, FEED → totalStarsSpent=2, care event ['feed']
   appended, Hunger bar 100, others untouched.
7. ✅ No console errors.
8. Mini-app toggle: covered by FamilyHqPage.test.tsx (parent-mode toggle test updated in
   Task 7); not re-driven in browser (PIN adoption would persist test state).

Screenshots reviewed at picker + care screen; Comic Book invariants visually present
(ink borders, hard offset shadows, halftone dots, Bangers display type).

## Notes

- One browser-tooling quirk during verification (clicks landing off-target due to a
  viewport/coordinate mismatch) — worked around by driving real DOM events via JS;
  not an app bug (React state updated correctly once events fired).
- Deviations from plan (all reported by builders, reviewed by orchestrator):
  1. CreaturePage test: heading-role matcher instead of ambiguous text regex.
  2. CreaturePage test: dropped unused `act` import.
  3. CreaturePage: `function care()` → `const care = () =>` for TS narrowing of the
     `creature` guard (declaration hoisting loses narrowing).
