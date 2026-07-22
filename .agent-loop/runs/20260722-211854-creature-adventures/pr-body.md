# feat: Creature Adventures ("Star Voyages") — Finch-inspired

Completing **all tasks in a time block** charges an adventure. The creature departs to a
kid-chosen destination, its stats freeze while away, and it returns with a story postcard
and a souvenir for the keepsake shelf. The Finch loop, adapted to Space Tracker's
Morning/Afternoon/Bedtime rhythm: morning tasks done → adventure during school; evening
tasks done → overnight voyage.

**Spec:** `docs/superpowers/specs/2026-07-22-creature-adventures-design.md` · **Plan:** `docs/superpowers/plans/2026-07-22-creature-adventures.md`
**Run artifacts:** `.agent-loop/runs/20260722-211854-creature-adventures/`
**Linear:** no issue (MCP unauthenticated); spec+plan are the issue record.

## What's in

- **Charges, purely derived:** `charges = blocks 100% done today − departures today`,
  floored at 0. Zero-task blocks never count; expiry at midnight falls out of the
  derivation. Nothing stored, nothing to drift.
- **5 authored destinations** (`destinations.ts`, static like `rewards.ts`): Crystal
  Caves 2h → Moon Garden 8h overnight; 6 story templates + 4 souvenirs
  (common/uncommon/rare) each. All content kid-safe by construction; pools are
  append-only (documented) because rewards derive by index.
- **Deterministic rewards:** story + souvenir derive from a seed fixed at departure via
  `hashStr` (70/25/5 rarity roll, distribution-tested over 2000 seeds). No randomness at
  render; reloads can't reroll.
- **Stat freeze:** `computeStat` gained optional away-intervals — decay excludes trip
  time, so kids are never punished for sending the creature off. TDD'd incl. mid-trip
  clipping.
- **The loop on screen:** adventure meter → destination picker (comic-panel dialog) →
  away scene with return time (care hidden, bars frozen) → framed postcard + souvenir
  reveal → keepsake shelf (×N duplicates, rare styling, visible flavor text).
- **No star-economy changes.** Persistence: `st_creature_adventures` + a seen-postcards
  list on the localStorage seam, shaped for the future SQL (BAK-141 owns migration+RLS).

## Checks

typecheck / lint / test **251/251** / build — all green, re-run independently by the
fresh-context reviewer after fixes.

## Review

Fresh-context review #1: **BLOCK** — both new dialogs rendered without comic-panel
framing (the plan's own component code omitted the CBDialog `panelStyle` convention).
Fixed in `fac1e9a` along with three non-blocking findings (hooks→features layering
removed via `depart(…, durationHours)`, append-only content note, visible shelf flavor
text). **Re-review: PASS**, fix confirmed visually and by computed styles. Risk:
**medium** → auto-merge per policy.

## Known limitations / follow-ups

- Reward pools are index-derived → append-only (enforced by comment; consider persisting
  resolved souvenir keys when BAK-141 lands).
- `tada` plays on postcard dismissal, not reveal (Web Audio needs a user gesture).
- Away scene shows "back at HH:MM" text rather than a ticking countdown (honors
  reduced-motion; countdown deliberately not animated).
- Adventure log + seen-list grow unboundedly at family scale (~1K/year) — fold into
  BAK-141 compaction.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
