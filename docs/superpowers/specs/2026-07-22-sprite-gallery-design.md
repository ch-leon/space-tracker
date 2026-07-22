# Sprite Dev Gallery — Design Spec

**Status:** Approved by Leon (2026-07-22)
**Feature:** Dev-only sprite-sheet preview gallery at `/sprites`

## Problem

Creature Companion shipped with emoji fallbacks; Leon is hand-authoring animated pixel
sprite sheets. Today the only way to see a sheet in context is to adopt a creature and
trigger the right mood/action — useless for art iteration. Leon needs: save a PNG →
see every clip animating at game scale immediately.

## Scope

**In:**
- A new route `/sprites`, registered like `/preview` (reachable by URL, never in the
  kid-facing nav, no mini-app registration).
- Reads `STARTER_SPECIES` from `src/features/creature/species.ts` and renders one
  section per species: the species name/emoji/color, and one `CBSprite` per clip
  (idle, eat, clean, train, sleep, celebrate, sad), looping, each labeled with the clip
  name + metadata (frame w×h, frame count, fps).
- Clips whose sheet PNG is missing render the emoji fallback — the page doubles as an
  art-completeness checklist. A per-species "N/7 sheets loaded" counter makes it
  explicit.
- A scale toggle (2× / 4× / 6×) applied to all sprites.
- A visible note when `prefers-reduced-motion` is active (sprites hold frame 0 —
  expected, not a bug).
- **CBSprite load-caching fix** (carried review follow-up): cache sheet load state per
  `src` (module-level Map) so switching clips of an already-loaded sheet never flashes
  the emoji fallback; also re-check on `src` change rather than only initial mount.

**Out:** uploading/editing sheets in the browser; per-clip fps/frame editing UI
(metadata lives in `species.ts`); souvenir art preview (add a section when the
adventures souvenir registry exists); auth-gating the route (same stance as `/preview`).

## Workflow this enables

Export sheet from pixel editor → save to `public/sprites/<species>/<clip>.png` → Vite
serves statically; refresh `/sprites` → judge the art rendered through the real
`CBSprite` + comic-panel pipeline at the exact scales the app uses. Metadata changes
(frame count/fps) are edits to `species.ts` with HMR.

## Architecture

- `src/features/preview/SpriteGalleryPage.tsx` — single page component beside the
  existing `PreviewGallery`. No new state, hooks, or persistence; it is a pure render of
  the species registry.
- `src/design-system/CBSprite.tsx` — the only behavioral change (load-state cache per
  `src`, described above). Its public props are unchanged.
- Route added in `src/App.tsx` next to `/preview`.

## Testing

- CBSprite: new test — once a `src` has loaded, remount/clip-switch renders the sheet
  immediately (no fallback flash); existing CBSprite tests unchanged.
- SpriteGalleryPage: RTL — renders a section per starter species and a labeled sprite
  per clip name; scale toggle changes rendered sprite dimensions.
