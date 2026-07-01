## BAK-120 · Skeleton + design system

First traceable slice — establishes the app skeleton and the isolated Comic Book design
system that every later issue builds on. No backend (Supabase/auth/screens land in BAK-121+).

Closes BAK-120.

### What's included
- **Scaffold:** Vite + React + TypeScript + Tailwind v4, PWA baseline via `vite-plugin-pwa`.
- **Design system** (`src/design-system/`, isolated behind a barrel): CB `@theme` tokens + 6
  typed primitives — `CBDots`, `CBBurst`, `CBCaption`, `CBBubble`, `CBCrewDot`, `cbPanel`.
- **Lib:** `lib/hash.ts` (deterministic, jitter-free rotation) and `lib/audio.ts` (CBSound,
  Web Audio, framework-agnostic).
- **/preview** gallery route rendering all primitives for visual QA.
- **Tests:** Vitest + React Testing Library — 9 tests (hash logic + gallery behaviour).
- **CI:** `.github/workflows/ci.yml` runs typecheck/lint/test/build on a pinned runner, with
  `permissions: contents: read`.
- Global `prefers-reduced-motion` + comic `@keyframes`.

### Checks (all green)
`npm run typecheck` · `npm run lint` · `npm test` (9 passing) · `npm run build` (PWA SW generated).

### Risk
Declared **low**. Touched-path policy self-escalates because `.github/workflows/` is high-risk
→ routed through the robot deep-review panel. No secrets committed; no irreversible outward
actions. CI audited: no script-injection, pinned actions/runner, least-privilege token.

### Review
Fresh-context review across standards/spec/risk/tests: **PASS**, no blocking findings.

### Follow-ups (non-blocking, filed)
- BAK-138 — guard CB token sync + structural-invariant tests.
- BAK-139 — unit tests for CBSound (`lib/audio.ts`).

### Known limitations
- Placeholder inline-SVG avatars in the gallery; 6 real avatars arrive in BAK-121.
- Full PWA manifest + icons deferred to BAK-129.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
