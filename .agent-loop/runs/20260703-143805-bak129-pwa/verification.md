# Verification — BAK-129 · PWA polish + sound audit

## Required checks (all PASS)
| Check | Result |
|---|---|
| `npm run typecheck` | ✅ |
| `npm run lint` | ✅ |
| `npm test` | ✅ **188 tests** (unchanged — this issue is config/assets/audit, no new logic) |
| `npm run build` | ✅ — manifest + icons + service worker generate correctly |

## What landed
- **Icons**: copied the design handoff's existing `app-icon-192.png`, `app-icon-512.png`,
  `apple-touch-icon.png` (180×180) into `public/` — no need to generate new art, these
  already match the Comic Book identity (rocket-on-yellow-halftone) and were already
  correctly sized.
- **`vite.config.ts`**: wired `manifest.icons` (192/512) and `includeAssets` (apple
  touch icon) into the existing `VitePWA` baseline config from BAK-120.
- **`index.html`**: added `apple-mobile-web-app-capable`, `apple-mobile-web-app-title`,
  `apple-mobile-web-app-status-bar-style`, and the `apple-touch-icon` link. `theme-color`
  and `viewport-fit=cover` were already present from BAK-120.
- **Safe-area insets**: the bottom phone nav already had `env(safe-area-inset-bottom)`
  (BAK-122). Added the missing top counterpart — `Header.tsx`'s sticky header now pads
  with `calc(env(safe-area-inset-top) + 0.5rem)` so it can't sit under a notch/Dynamic
  Island when installed full-screen.
- **`.claude/launch.json`**: added a `preview` config (`vite preview`, port 4173) — the
  existing `dev` config runs the Vite dev server, which doesn't register the service
  worker (`VitePWA` only activates in `generateSW` mode against a production build).
  Needed this to actually verify the manifest/SW/offline-cache claims below against
  real production output rather than trusting the config alone.

## Audited, found already correct (no changes needed)
- **`prefers-reduced-motion`**: already handled globally in `src/styles/global.css:75-83`
  via a wildcard `!important` override on `animation-duration`/`transition-duration` —
  confirmed during BAK-127's review to cover every keyframe and inline-style transition
  in the app (including DaysPage's inline `transition: transform .15s ease`, since an
  `!important` external rule beats a non-important inline declaration).
- **Sound audit**: every `CBSound.play(...)` call site (grepped across `src/`) routes
  through the single `CBSound` singleton in `src/lib/audio.ts`, whose `enabled` flag is
  kept in sync with `AppSettingsContext`'s `soundEnabled` via a `useEffect`
  (`CBSound.enabled = soundEnabled`). No call site bypasses it — grepped for any stray
  `new Audio()`/`AudioContext` usage outside `audio.ts` itself and found none.

## Manually verified against a real production build (not dev server)
Built (`npm run build`), served via `vite preview` (port 4173), and inspected the live
page:
- `document.querySelector('link[rel="manifest"]')` resolves and fetches a valid
  manifest with both icon entries, correct `name`/`theme_color`/`background_color`/
  `display: standalone`.
- `apple-touch-icon` link present and resolves; `apple-mobile-web-app-capable` meta
  present.
- `navigator.serviceWorker.getRegistration()` returns an **active** registration.
- Inspected the Workbox precache cache directly: all 8 precached entries present,
  including `index.html`, the JS/CSS bundle, and all three icon files — confirmed
  `index.html` itself is a cache hit (`cache.match(...)` on the shell), i.e. the app
  shell would actually serve while offline, not just "a service worker exists."
- Verified on a 375×812 mobile viewport: header/layout unaffected by the new top
  safe-area padding (resolves to 0 on non-notched viewports, as expected — same
  degrade-gracefully behavior as the pre-existing bottom-nav inset).
