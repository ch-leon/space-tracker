# feat: sprite dev gallery (/sprites) + CBSprite load cache

Dev-only art-iteration tool: drop a sprite-sheet PNG into `public/sprites/<species>/`,
refresh `/sprites`, and see every clip animating through the real CBSprite pipeline at
game scale. Unblocks Leon's hand-authored pixel art for the Creature Companion.

**Spec:** `docs/superpowers/specs/2026-07-22-sprite-gallery-design.md` · **Plan:** `docs/superpowers/plans/2026-07-22-sprite-gallery.md`
**Run artifacts:** `.agent-loop/runs/20260722-210544-sprite-gallery/`
**Linear:** no issue (MCP unauthenticated); spec+plan are the issue record.

## What's in
- `/sprites` route (URL-only, like `/preview` — never in the kid nav): one section per
  starter species × 7 clips, metadata labels (frame size · count · fps), per-species
  "N/7 sheets loaded" counters, 2×/4×/6× scale toggle, reduced-motion notice.
- `CBSprite` per-src load cache — switching clips or remounting an already-loaded sheet
  renders instantly (no emoji-fallback flash); `onLoad` now clears a stale failed state.
  This closes the carried follow-up from the Creature Companion review.

## Checks
typecheck / lint (zero warnings) / test **224/224** / build — all green; independently
re-run by the fresh-context reviewer.

## Review
Fresh-context review: **PASS, zero blockers**; 4 non-blocking findings all fixed
pre-merge (`1a534f1`). Risk: **medium** (src/ paths, dev-only surface, no economy
change) → auto-merge per policy.

## Browser proof
Live workflow verified: test PNG dropped into `public/sprites/ember/idle.png` → counter
flipped to 1/7 and the cell animated the sheet. (Test PNG removed; repo ships no art.)

🤖 Generated with [Claude Code](https://claude.com/claude-code)
