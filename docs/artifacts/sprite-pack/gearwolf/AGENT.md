# Gearwolf — agent handoff

Drop-in sprite pack. Any agent can copy these files. Do **not** open the workbench unless you are polishing provisional clips.

Do **not** wire these into an app in the asset session. The live tracker lives in another project and has changed. This folder is art + instructions only.

## What you are looking at

```
sprite-pack/gearwolf/
  key-pose.png      128×128   RGBA  1 frame     LOCKED rest still
  idle.png          1024×128  RGBA  8 frames    PROVISIONAL
  run.png           1024×128  RGBA  8 frames    PROVISIONAL
  celebrate.png     1024×128  RGBA  8 frames    PROVISIONAL
  jump.png          1024×128  RGBA  8 frames    PROVISIONAL
  sad.png           1024×128  RGBA  8 frames    PROVISIONAL
  sleep.png         1024×128  RGBA  8 frames    PROVISIONAL
  eat.png           1024×128  RGBA  8 frames    PROVISIONAL
  clean.png         1024×128  RGBA  8 frames    PROVISIONAL
  train.png         1024×128  RGBA  8 frames    PROVISIONAL
  manifest.json
  qa/*.jpg          contact sheets on paper for review
  AGENT.md          ← this file
```

Raw AI explorations (not runtime): `artifacts/sprites/gearwolf/explore/`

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

**The locked still is `key-pose.png` (and any HD lock in the workbench).**  
Every polish pass edits that still. Blank generations drift into ¾-view huskies, biped howls, or all-fur wolves. Those rejects live in `explore/` — do not promote them.

## Player contract

Nearest-neighbor / `image-rendering: pixelated`.

```
frame N rect = (N * 128, 0, 128, 128)
```

`prefers-reduced-motion`: hold frame 0.

| Clip | fps | loop | Status | Use |
|---|---|---|---|---|
| idle | 6 | yes | provisional | rest. Needs real hand-pixel tail-wag. |
| run | 10 | yes | provisional | task rail, mini-game |
| celebrate | 8 | yes | provisional | full-day / climb win — polish mid frames first |
| jump | 10 | no | provisional | hop |
| sad | 6 | yes | provisional | ears down |
| sleep | 4 | yes | provisional | curl |
| eat | 8 | yes | provisional | head to bowl |
| clean | 8 | yes | provisional | shake |
| train | 8 | yes | provisional | ready-stance lunge |

Ground line: feet / contact on **y = 120** of the 128 canvas.

## How to promote a clip to `ready`

1. Edit `key-pose.png` into 8 poses. Same silhouette, same palette, side-right, quadruped.
2. Key to transparent PNG. No parchment, no baked shadow, no watermark.
3. Fit each pose into a 128×128 cell. Plant contact on y=120. Center X.
4. Composite `8 × 128 = 1024×128` strip named `<clip>.png`.
5. Drop the strip into **this folder** and into `public/sprites/gearwolf/`.
6. Set `manifest.json` `clips.<name>.status` to `"ready"`.
7. Frame 1 of every loop is a rest pose.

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
- Promote files from `explore/` without palette snap + identity check
- Start a crystal-swap form before Natural idle + run + celebrate are `ready`
- Use retired `artifacts/wolf-hd/` gunmetal frames as production art
- Wire this pack into `chore-app` from the asset session

## ART-1 note (2026-09-24)

All nine clips now exist as **provisional** AI-assisted strips (palette-snapped to the bible, frame 0 anchored to the locked key where applicable). GitHub [#75](https://github.com/ch-leon/space-tracker/issues/75). Judge on `/sprites`, then hand-pixel to `ready` — celebrate mid-frames first.
