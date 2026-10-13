## Summary

Pre-reader polish for the **Focus mission timer** — four of the issues Leon specced on 2026-09-23, one commit each, plus a review fix-pass. Bundled into one PR because the repo merge kill-switch (`auto_merge_enabled: false`) means stacked per-issue PRs would conflict on `FocusPage.tsx`; each commit maps to one issue.

| Issue | Commit | What kids get |
|---|---|---|
| #79 F1 mode comic panels | `463b1c9` | MICRO ⚡ / QUICK 🛸 / DEEP 🌙 / HERO 🦸 as tilted comic panels in their own CB colour with a `★N` burst stamp; picture-first selection ring; minutes/stars unchanged |
| #80 F2 wake fill | `924887b` | Inked track under the rocket fills yellow→orange with `scaleX` (GPU only) as the mission counts down; `progressbar` role for AT; reduced motion snaps |
| #81 F3 completion slap | `e9a5135` | Slapped `★+N` stamp + "MISSION COMPLETE, NAME!" + the pilot's face slam/star shards; existing fanfare + confetti kept; SKIP gives the same beat |
| #82 F4 buddy | `5bcf29f` | The pilot's active creature idles beside the clock (read-only; emoji fallback; nothing when no creature) |
| review fixes | `c1dd306` | Rocket unclipped (track lost `overflow-hidden`), per-child win counters (no false burst on pilot hand-over), idle-only dim, ring via box-shadow so the focus ring survives, static progressbar name |

## Verification (all exit 0 at c1dd306)

- `npm run delivery:check` · `npm run typecheck` · `npm run lint` · `npm test` → **53 files / 459 tests** (main: 53 / 439) · `npm run build`
- `test:rls` skipped — no DB/schema change
- Details: `.agent-loop/runs/20260923-202124-focus-pre-reader-polish/verification.md`

## Risk

**Medium** (`feature` labels, #80 `risk:medium`, `src/` paths; no auth / supabase / RLS / workflows; no outward actions). Deep-review panel not required.

## Review

Fresh-context review (separate session, opus, with a real-browser measurement pass): round 1 **BLOCKED** on two real bugs — the wake track clipped the rocket to ~11% visible, and switching pilot after a win fired a false celebration; both fixed in `c1dd306` with regression tests. Round 2 **PASS**: rocket fully visible at idle / 50% / done, wake front aligned with the rocket, pilot-switch repro clean against a control run on the old code.

## Known limitations

- No iPad screenshot this run; layout claims rest on the reviewer's desktop browser measurements + RTL. Worth an eye on iPad portrait: the 8px selection ring sits flush against neighbouring mode panels.
- Buddy shows even while the creature is away on an adventure (same as Quests today).

## Merge policy

`merge-policy-check.sh` → `MERGE_BLOCKED autonomy_disabled` (project.yml kill switch). Held for Leon's one-line go-ahead; no other gate is open.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
