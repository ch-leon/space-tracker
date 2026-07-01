# Task — BAK-120 · Skeleton + design system

**Issue:** https://linear.app/bakinglions/issue/BAK-120
**Branch:** leon/bak-120-1-skeleton-design-system
**Risk:** low (declared) · CI path raises touched-path to high → robot deep-review

## Goal
Stand up the app skeleton + Comic Book design system that all later slices consume.

## Scope / checklist
- [ ] Vite + React + TypeScript scaffold; tsconfig; ESLint
- [ ] `vite-plugin-pwa` baseline
- [ ] Tailwind v4 `@theme` CB tokens + Bangers/Comic Neue fonts
- [ ] `src/design-system/` primitives (typed): CBDots, CBBurst, CBCaption, CBBubble, CBCrewDot, cbPanel
- [ ] `src/lib/audio.ts` (CBSound port) + `src/lib/hash.ts` (hashStr + rotation)
- [ ] `/preview` primitives gallery route
- [ ] Vitest + RTL, ≥1 passing test
- [ ] Global `prefers-reduced-motion` CSS + comic `@keyframes`
- [ ] `.github/workflows/ci.yml` runs typecheck/lint/test/build
- [ ] npm scripts: typecheck, lint, test, build (match `.agent-loop/checks.yml`)

## Acceptance
build + tests pass; CI green; gallery renders all 6 primitives with 3.5px ink borders, hard
non-blurred offset shadows, halftone.

## Out of scope
No backend/Supabase, no auth, no real screens — those are BAK-121+.
