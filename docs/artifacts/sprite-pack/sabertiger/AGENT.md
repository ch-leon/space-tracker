# Sabertiger — agent handoff

Drop-in sprite pack. Any agent (Cursor or otherwise) can copy these files and play them. Do not open the workbench.

## What you are looking at

```
sprite-pack/sabertiger/
  idle.png        1024×128  RGBA  8 frames
  run.png         1024×128  RGBA  8 frames
  celebrate.png   1024×128  RGBA  8 frames
  jump.png        1024×128  RGBA  8 frames
  sad.png         1024×128  RGBA  8 frames
  sleep.png       1024×128  RGBA  8 frames
  eat.png         1024×128  RGBA  8 frames
  clean.png       1024×128  RGBA  8 frames
  train.png       1024×128  RGBA  8 frames
  manifest.json
  AGENT.md        ← this file
```

Every PNG is a **horizontal left-to-right strip**, one pose per 128×128 cell, fully transparent outside the character. No parchment, no baked shadow.

Facing is **side-right**. Flip in the renderer for left.

## How to slice a frame

Nearest-neighbor / `image-rendering: pixelated`.

```
frame N rect = (N * 128, 0, 128, 128)
```

`prefers-reduced-motion`: hold frame 0.

| Clip | fps | loop | Use |
|---|---|---|---|
| idle | 6 | yes | rest, care panel, reduced-motion hold |
| run | 10 | yes | task rail, mini-game locomotion |
| celebrate | 8 | yes | full-day complete |
| jump | 10 | no | hop / checkpoint pop |
| sad | 6 | yes | missed-task mood (cosmetic) |
| sleep | 4 | yes | bedtime |
| eat | 8 | yes | feed action |
| clean | 8 | yes | wash action |
| train | 8 | yes | train action |

`CLIP_NAMES` in `species.ts` is `idle | eat | clean | train | sleep | celebrate | sad`. There is **no `run` or `jump` in the care catalog**. Wire those two only where locomotion is needed.

## Install into Space Tracker / chore-app

1. Copy every `*.png` in this folder to:

```
chore-app/public/sprites/sabertiger/
```

2. Register under **`COLLECTION_SPECIES`**, not `STARTER_SPECIES`. Sabertiger is a collection unlock.

```ts
{
  key: 'sabertiger',
  name: 'Sabertiger',
  description: 'A clockwork saber-tooth. Loyal hunter with an Ember core.',
  emoji: '🐯',
  color: CB.red,
  clips: {
    idle:      { src: '/sprites/sabertiger/idle.png',      frameWidth: 128, frameHeight: 128, frameCount: 8, fps: 6 },
    eat:       { src: '/sprites/sabertiger/eat.png',       frameWidth: 128, frameHeight: 128, frameCount: 8, fps: 8 },
    clean:     { src: '/sprites/sabertiger/clean.png',     frameWidth: 128, frameHeight: 128, frameCount: 8, fps: 8 },
    train:     { src: '/sprites/sabertiger/train.png',     frameWidth: 128, frameHeight: 128, frameCount: 8, fps: 8 },
    sleep:     { src: '/sprites/sabertiger/sleep.png',     frameWidth: 128, frameHeight: 128, frameCount: 8, fps: 4 },
    celebrate: { src: '/sprites/sabertiger/celebrate.png', frameWidth: 128, frameHeight: 128, frameCount: 8, fps: 8 },
    sad:       { src: '/sprites/sabertiger/sad.png',       frameWidth: 128, frameHeight: 128, frameCount: 8, fps: 6 },
  },
}
```

3. Locomotion (not in `CLIP_NAMES`):

```ts
run:  { src: '/sprites/sabertiger/run.png',  frameWidth: 128, frameHeight: 128, frameCount: 8, fps: 10 }
jump: { src: '/sprites/sabertiger/jump.png', frameWidth: 128, frameHeight: 128, frameCount: 8, fps: 10 }
```

4. `CBSprite` already plays horizontal strips. No renderer change if `frameWidth` / `frameCount` match the PNG.

5. Do **not** put Sabertiger on the first-run starter picker.

This pack is already copied into `chore-app/public/sprites/sabertiger/` and registered as `COLLECTION_SPECIES` in `species.ts`. If you are installing into a **different** repo, do steps 1–3 there.

## Install into a mini-game / other app

Same PNGs. Same slice math. Scale with integer multiples (2× / 3× / 4×). Never bilinear-scale.

## Do not

- Use `*-sheet.png`, `*-preview.gif`, or any `*-hd.png` in the app (workbench only)
- Set `frameCount` to anything other than **8**
- Recolor brass / steel / ink
- Author new clips at 32×32
- Treat Sabertiger as a starter

## Identity lock

Quad. Round head, short ears, saber fangs, cream tail tuft. Charcoal + cream + rust stripe. Ember crystal `#E25A1A` / `#FFB347`. Side-right. Style bible: `artifacts/sprite-theme/SPRITE_STYLE_BIBLE.md`.
