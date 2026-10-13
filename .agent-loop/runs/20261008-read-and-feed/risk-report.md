# Risk report — Read & Feed phonics mini-game

- **Labels:** feature → medium.
- **Paths:** `src/` (medium), `scripts/phonics/` (unclassified; dev-only generator, never run in CI or the app), `index.html` (font link), `vite.config.ts` (PWA precache glob + Google Fonts runtime caching), `docs/`, `CONTEXT.md`, `.agent-loop/` (low). No `supabase/`, `auth`, `.env*`, `.github/workflows/` or `package.json` dependency changes.
- **Shared seams touched:** `src/types.ts` (`MiniAppId` gains `'read'`), `AppSettingsContext` (`ALL_MINI_APPS` gains `'read'`), `navItems`, `FamilyHqPage` (label + reading-levels panel), `App.tsx` (routes `/read`, `/sounds`), `src/lib/audio.ts` (exports `getAudioContext()`, resumes Safari's `interrupted` state), `src/lib/speech.ts` (adds `onEnd`, `primeSpeech()`; existing behaviour unchanged).
- **Star economy:** the page only calls the existing `useStars().addBonusStars` once per child per day (idempotency via `st_read_wins`, decided when the round starts and re-checked at the end — mirrors Days). No balance is stored. `BonusSource`/`bonus_source` gain `READ` later with BAK-141.
- **Existing installs:** a saved `st_mini_apps` keeps Read hidden until a parent turns it on in Family HQ (covered by a Shell test).
- **Outward actions:** none. Generating clips (a paid OpenAI call, cents) is a manual, key-gated step left for Leon.
- **Highest class: medium.** The global kill switch (`auto_merge_enabled: false`) is on, so the PR is **held for Leon to merge**.
