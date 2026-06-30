# Verification — BAK-120 · Skeleton + design system

**Run:** 20260701-092010-bak120-skeleton · **Branch:** leon/bak-120-1-skeleton-design-system

## Required checks (all PASS)
| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` (`tsc --noEmit`) | ✅ PASS |
| Lint | `npm run lint` (`eslint .`) | ✅ PASS |
| Test | `npm test` (`vitest run`) | ✅ PASS — 9 tests, 2 files |
| Build | `npm run build` (`tsc --noEmit && vite build`) | ✅ PASS — built in ~0.7s; PWA SW generated (5 precache entries) |

## Tests
- `src/lib/hash.test.ts` — hashStr determinism / range / distinctness; rotationFor determinism, ±maxDeg bound, chaos scaling. (6)
- `src/features/preview/PreviewGallery.test.tsx` — brand heading renders; a caption per primitive; crew portraits expose alt text. (3)

## Acceptance criteria
- [x] Vite + React + TS scaffold; ESLint + tsconfig; vite-plugin-pwa baseline.
- [x] Tailwind v4 `@theme` CB tokens + Bangers/Comic Neue fonts.
- [x] 6 typed primitives in `src/design-system/` (CBDots, CBBurst, CBCaption, CBBubble, CBCrewDot, cbPanel).
- [x] `src/lib/audio.ts` (CBSound) + `src/lib/hash.ts` (hashStr + deterministic rotation).
- [x] `/preview` gallery route renders all 6 primitives (3.5px ink borders, hard offset shadows, halftone).
- [x] Vitest + RTL with passing tests.
- [x] Global `prefers-reduced-motion` CSS + comic `@keyframes`.
- [x] `.github/workflows/ci.yml` runs typecheck/lint/test/build (pinned ubuntu-24.04, Node 20).

## Notes / decisions
- **Vitest 3** (not 2) — Vitest 2.1 pulled a nested Vite 5 against our Vite 6, breaking config types and adding 5 transitive vulns. Vitest 3 dedupes to a single Vite 6 → 0 vulnerabilities.
- `rotationFor` normalises `-0 → 0` (caught by a test) so transforms never carry `-0deg`.
- Gallery uses inline-SVG `data:` URIs as placeholder avatars; the 6 real avatar assets arrive in BAK-121.
- No backend/Supabase/auth — correctly out of scope for the skeleton.
