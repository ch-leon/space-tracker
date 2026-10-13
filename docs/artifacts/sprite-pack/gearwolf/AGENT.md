# Gearwolf — agent handoff

Drop-in sprite pack. Any agent can copy these files. Do **not** open the workbench unless you are drawing the missing clips.

Do **not** wire these into an app in the asset session. The live tracker lives in another project and has changed. This folder is art + instructions only.

## What you are looking at

```
sprite-pack/gearwolf/
  key-pose.png    128×128   RGBA  1 frame    LOCKED rest still
  idle.png        1024×128  RGBA  8 frames   PARTIAL (breathe from the key pose)
  manifest.json
  AGENT.md        ← this file
```

Workbench (source, not runtime): `artifacts/sprites/gearwolf/`

```
key-pose-card.png       sign-off still
key-pose-hero-hd.png    transparent HD lock
key-pose-128.png        128 cell, feet on y=120
idle-128.png            same strip as pack idle.png
explore/                OFF-MODEL rejects — do not ship
```

Style law: `artifacts/sprite-theme/SPRITE_STYLE_BIBLE.md`

Sister pack (finished Natural 9-clip): `artifacts/sprite-pack/sabertiger/`

## Identity lock — do not invent a new wolf

Gearwolf is a **starter**. Quad. Side-right. Loyalty / Speed crystal (ice blue), not Ember orange.

| Slot | Lock |
|---|---|
| Body plan | quad |
| Silhouette | pointed ears, bushy cream tail tuft, diamond chest crystal |
| Pelt (max 3) | `#2B2F36` charcoal · `#4A5160` mid grey · `#F0EBE3` muzzle / socks / brow |
| Crystal + eyes | `#1E7AD4` mid · `#5AD0FF` glow. Eyes match the crystal. |

Shared machine language (never recolor): ink `#1A1714`, steel plates, brass cuffs on every wrist / ankle / shoulder, cream face break.

vs Sabertiger: no sabers, no rust stripes, pointed ears not short-round, blue core not orange, tail is a cream flag on a brass-hinged steel spine.

**The locked still is `artifacts/sprites/gearwolf/key-pose-hero-hd.png`.**  
Every new clip is an **edit of that still**. Blank generations drift into ¾-view huskies, biped howls, or all-fur wolves. Those rejects already live in `explore/` — do not promote them.

## Player contract

Nearest-neighbor / `image-rendering: pixelated`.

```
frame N rect = (N * 128, 0, 128, 128)
```

`prefers-reduced-motion`: hold frame 0.

| Clip | fps | loop | Status | Use |
|---|---|---|---|---|
| idle | 6 | yes | partial | rest. 8 cells, same pose, 1–2px breathe. Needs a real tail-wag. |
| run | 10 | yes | missing | task rail, mini-game |
| celebrate | 8 | yes | missing | full-day complete — rear-up howl + hop, stay quadruped |
| jump | 10 | no | missing | hop |
| sad | 6 | yes | missing | ears down, core one value darker |
| sleep | 4 | yes | missing | curl |
| eat | 8 | yes | missing | head to bowl |
| clean | 8 | yes | missing | shake |
| train | 8 | yes | missing | ready-stance lunge |

Ground line: feet / contact on **y = 120** of the 128 canvas.

## How to finish the missing clips

Production order: idle (real tail-wag) → run → celebrate → jump → sad → sleep → eat → clean → train.

**Run status:** `run.png` is present as a **provisional** 8×128 strip (AI-assisted from the
locked key pose). Identity: pointed ears, Loyalty blue core, quadruped side-right. Hand-pixel
polish welcome — replace the file in place; metadata already points at it.

Celebrate / jump / care clips remain missing.

**2026-09-24 — rejected provisional attempt:** AI-generated full-pack strips were tried and
pulled from `public/sprites/gearwolf/` (soft edges, cell bleed, floating limbs, pose
drift vs the locked key). Do not re-promote blank generations. Finish clips by editing
the locked key pose only, then palette-lock and hand-pixel to bible §12 before `ready`.

For each clip:

1. Edit `key-pose-hero-hd.png` (or `key-pose-128.png`) into 8 poses. Same silhouette, same palette, side-right, quadruped.
2. Key to transparent PNG. No parchment, no baked shadow, no watermark.
3. Fit each pose into a 128×128 cell. Plant contact on y=120. Center X.
4. Composite `8 × 128 = 1024×128` strip named `<clip>.png`.
5. Drop the strip into **this folder** and set `manifest.json` `clips.<name>.status` to `"ready"`.
6. Frame 1 of every loop is a rest pose.

Celebrate howl must stay a **quad rear-up**, not a biped with fists. Sleep is a curl. Run width must not swing more than ~4px.

## Install later (other session — not this one)

When a tracker session is ready:

1. Copy every ready `*.png` to `public/sprites/gearwolf/`.
2. Register under **`STARTER_SPECIES`**, key `gearwolf`. Not collection.
3. Metadata for ready sheets: `frameWidth: 128, frameHeight: 128, frameCount: 8`.
4. Care catalog is `idle | eat | clean | train | sleep | celebrate | sad`. Wire `run` / `jump` only on the rail and in mini-games.
5. Display scale: these cells are 128. Do not draw them at `scale={5}` (that is 640px). Use 1× or 2× until a size-aware scale exists.

## Do not

- Recolor brass or steel
- Author new clips at 32×32
- Promote files from `explore/`
- Start a crystal-swap form before Natural idle + run + celebrate exist
- Use retired `artifacts/wolf-hd/` gunmetal frames as production art
- Wire this pack into `chore-app` from the asset session
