# Cafe rebuild: a place with characters in it

**Date:** 2026-12-25 · **Replaces:** the screens in `2026-10-07-cafe-minigame-design.md`

## Why

The first cafe was a form about a burger. The ask: it should look like a cafe, with characters
moving around, and be something a child would choose to play.

## What a child does

1. Pick a chef and tap a level. The cafe is a 3D room floating in space.
2. An animal lands in a saucer, walks to a table, sits, and asks for food out loud, with a picture.
3. Tap the food: the chef runs over and picks it up. Tap the animal: the chef serves it.
4. The animal eats, bounces and flies home. After five, everyone dances and there is a present: one
   new decoration that stays in that child's cafe.

| Level (saved id) | What it practises |
|---|---|
| Serve the food (`match`) | matching pictures and first words; burgers in any order |
| Build the burgers (`recipe`) | following a sequence, 1 to 5 |
| Count the coins (`checkout`) | counting to a number from 2 to 10 with pieces worth 1, 2, 5 and 10 |

## Rules that still hold

No timer, no fail, no stars. A wrong tap wobbles. Cooked food waits forever. Nothing needs reading.
Levels unlock per child and never lock again; levels opened in the old cafe stay open. Progress is
saved on the device only (`st_cafe_unlocks`, `st_cafe_chefs`, `st_cafe_decor`).

An arrow points at the next thing to tap after five seconds of stillness.

## How it is built

- `src/lib/cafe/`: orders, stacking, coins, unlocks and path finding. Pure.
- `src/features/cafe/game.ts`: runs a shift. Talks to the room through `CafeWorld`, so tests play
  whole shifts with no graphics.
- `src/features/cafe/world/`: the Three.js room. Loaded only when the Cafe opens.
- Every tap target is a real, labelled `<button>` pinned over the room, not a hit test on the canvas.
- `prefers-reduced-motion`: people still walk, because that is the game; swooping, bobbing, hearts,
  dancing and camera easing stop.

## Art

Cube Pets, Mini Characters, Mini Shop, Food Kit and Furniture Kit by [Kenney](https://www.kenney.nl),
all CC0, downloaded from his OpenGameArt pages. `scripts/cafe-art/bake.mjs` turns them into
`cafe.glb`. The chef's hat, saucer, present and room are made in code from the `MC` palette.
