# Verification — BAK-138 + BAK-139 (review follow-up tests)

**Run:** 20260701-105329-bak138-139-review-tests · **Branch:** leon/bak-138-bak-139-review-followup-tests
**Risk:** low (test-only; touched paths under `src/` → medium path, no high-risk paths). Bundled two low-risk test-only follow-ups from the BAK-120 review into one PR.

## Required checks (all PASS)
| Check | Result |
|---|---|
| `npm run typecheck` | ✅ PASS |
| `npm run lint` | ✅ PASS |
| `npm test` | ✅ PASS — 30 tests (was 9; +21) across 4 files |
| `npm run build` | ✅ PASS |

## What was added (tests only — no source changes)
- **BAK-138** — `src/design-system/tokens.test.ts`: asserts every `CB` token matches its
  `--color-cb-*` value in `global.css` (both directions → drift fails loudly); locks the
  structural invariants (`CB_BORDER` = 3.5px solid ink, `CB_SHADOW` = `5px 5px 0 0` hard
  offset, `cbPanel()` shape); asserts the global `prefers-reduced-motion` rule exists.
- **BAK-139** — `src/lib/audio.test.ts`: CBSound `enabled=false` creates no AudioContext;
  silent no-op when Web Audio absent; lazy singleton context + single resume from suspended;
  noise-based cues don't throw. Uses `vi.resetModules` + dynamic import for fresh singleton
  state and a chainable AudioContext stub.

## Notes
- `tokens.test.ts` reads `global.css` via `process.cwd()` (Vitest runs from repo root);
  `import.meta.url` is not a file URL under the Vitest transform.
