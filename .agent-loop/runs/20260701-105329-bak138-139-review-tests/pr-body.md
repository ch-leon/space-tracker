## BAK-138 + BAK-139 · Review follow-up tests

Bundles two low-risk, **test-only** follow-ups from the BAK-120 fresh-context review.
No source changes.

Closes BAK-138. Closes BAK-139.

### Added
- **BAK-138** `src/design-system/tokens.test.ts` — guards CB token ↔ `@theme` sync (both
  directions, so drift fails loudly); locks structural invariants (`CB_BORDER` 3.5px ink,
  `CB_SHADOW` `5px 5px 0 0`, `cbPanel()` shape); asserts the global `prefers-reduced-motion` rule.
- **BAK-139** `src/lib/audio.test.ts` — CBSound: `enabled=false` creates no AudioContext;
  silent no-op when Web Audio is absent; lazy singleton context + single resume from
  suspended; noise cues don't throw. Fresh module state per test via `vi.resetModules` +
  dynamic import.

### Checks (all green)
`typecheck` · `lint` · `test` (**30 passing**, up from 9) · `build`.

### Risk
Low — test-only; no source, no backend, no scope creep. No high-risk paths touched → no
deep-review panel required.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
