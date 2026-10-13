# Mechanical Companions — Sprite Style Bible

**Version:** 1.3 · Extensible roster · every companion clip is 8 frames  
**Date:** 2026-08-28  
**Source of truth:** Leon's concept sheets (Mechanical Companions lineup + Gearwolf turnaround)

This file is the contract for **every companion, every later animal, and every small element that sits next to them** (crystals, souvenirs, held props). World backgrounds and the human hero get their own short bibles when we start painting those — they rhyme with this look, they do not reuse these pixel rules.

Crystal-swap forms come after that species' Natural Form is signed off.

---

## 0. How to add something new (read this first)

You never start from a blank page. You fill a brief, then draw one still.

| You want | You fill | You draw first | You do not |
|---|---|---|---|
| New starter or catchable animal | [Creature brief](#14-copy-paste-briefs) | 64×64 side-right Natural key pose | Crystal forms, 5-direction set |
| New crystal type | [Crystal brief](#14-copy-paste-briefs) | One 16×16 gem on a brass pedestal | A whole new creature |
| New souvenir / held prop | [Prop brief](#14-copy-paste-briefs) | One 32×32 or 16×16 still | A second art style |
| New animation on an existing creature | Clip name only | That clip's 8-frame strip | A new palette |

**Always attach:** this bible + `style-bible-board.png` + `frame-template-64.png`.

**Always follow:** shared machine palette, 1px `INK` outline, brass on every major joint, torso crystal, eyes = crystal, cream face break, hard pixels, transparent PNG.

If a new animal needs a construction the [body-plan table](#4-body-plans) does not cover, **add a row to that table first**. Do not invent a one-off build.

---

## 1. What changed vs the old Gearwolf

The `wolf-hd/` frames (all-gunmetal body, cyan-only lights, no brass, no cream fur) are **retired**. They were a useful motion test. They are not the production look.

| | Old HD test | Production (this bible) |
|---|---|---|
| Body | Flat dark steel | Organic pelt/shell + steel plates |
| Trim | None | Brass cuffs, rivets, caps on every companion |
| Heart | Small cyan teardrop | Large readable hex/diamond crystal |
| Face | Narrow robot | Chibi, big glowing eyes, living animal |
| Mood | Cool sci-fi | Warm clockwork adventure, kid-friendly |

---

## 2. Natural Form vs crystal forms

**Natural Form** is the companion's everyday body — what they live, play, and adventure in. The top row of the concept sheet. Production starts and stays here until that species is signed off.

**Crystal form** is the same creature after a crystal is slotted into the core (Ember, Tide, Gale, Terra, Storm, Titan…). Plates shift, accent hue swaps, sometimes the body bulk changes. Same soul, different loadout.

Do not draw a crystal form until the Natural rig (key pose + idle + run + celebrate) exists. Crystal forms are recolors + part swaps on that rig, not new characters.

---

## 3. Identity slots (the only things that change)

Shared machine language is fixed. A new creature is four slots:

| # | Slot | What it decides | What it must not do |
|---|---|---|---|
| 1 | **Body plan** | Skeleton / construction kit | Invent a new kit if a row already fits |
| 2 | **Silhouette** | The 32px shadow — one feature you can name | Rely on stripes, spots, or fine pattern |
| 3 | **Pelt / shell / scales / feathers** | 2–3 extra hexes on top of shared metals | Recolor brass or steel |
| 4 | **Crystal + eyes** | Heart hue; eyes always match | Put the crystal somewhere you cannot see at 32px |

**Not identity slots** (same on wolf, snake, monkey, tiger, raptor):

- Brass on every *major joint for that plan*
- Steel plates in the shared value steps
- 1px `INK` outline
- Cream / light break on the face
- Chibi read, 2-tile size class
- A crystal as an object (only the hue changes)

---

## 4. Body plans

Use an existing plan. Add a plan only when none of these can hold the animal.

| Plan | Examples | Brass goes on | Crystal sits | Idle tell | Fit in 64×64 |
|---|---|---|---|---|---|
| **Quad** | wolf, tiger, pup, rhino, cat | Wrist + ankle cuffs, shoulder disks | Chest | Tail wag | Feet on y=60, body ~56×48 |
| **Hopper** | rabbit, kangaroo, frog | Big hind cuffs, small fore | Chest | Ear / hip bounce | Hind legs read heavy |
| **Shell** | turtle, armadillo | Shell rim + limb cuffs | Plastron / belly | Head peek | Dome *is* the silhouette |
| **Flyer** | hawk, bat, ptero | Wing hinges + ankles | Breast | Wing settle + crest | Wings folded at rest |
| **Primate** | monkey, ape | Shoulders, elbows, wrists, knees | Sternum | Tail coil / head tilt | Semi-upright, knuckle-walk ok |
| **Serpent** | snake, eel | Segment rings every 3–4 bones | Hood or mid-coil | Coil breathe + tongue | **S-coil**, 2 tiles *long*, not tall |
| **Dino-biped** | raptor, kid T-rex | Hips, knees, tiny-arm cuffs | Chest | Tail counterweight | Tiny arms stay visible |
| **Dino-quad** | trike, stego | Quad cuffs + frill/plate brass | Chest or frill center | Frill / plate tick | Horns/plates survive 32px |
| **Aquatic-limb** | croc, otter | Short paddle cuffs | Chest | Tail sweep | Low slung, like Shell |

Same-plan pairs need a **one-feature read** or they clone each other.

| Pair | Do not rely on | Push instead |
|---|---|---|
| Tiger vs Gearwolf | Stripes | Round head, short ears, heavy tail, small sabers |
| Monkey vs hero kid | Face detail | Prehensile tail loop, long arms, knuckle pose |
| Snake vs nothing | A straight line | Hood or rattle, S-coil, brass rings |
| T-rex vs raptor | Teeth | Bulk + tinier arms vs lean + sickle toe |
| Ptero vs Skyhawk | Wings | Crest shape + folded-wing outline |

**32px test:** shrink the key pose to 32×32. If you cannot name the animal from the shadow, push slot 2 before adding stripes or rivets.

---

## 5. The one machine language

**Always present**

- 1px `INK` silhouette outline
- Brass on every major joint for that body plan
- A readable crystal (the heart)
- Eyes the same hue as the crystal
- Cream / light break on the face so they read as alive
- Joint sockets painted `JOINT`, not outlined in `INK`

**Never present on a sheet**

- Parchment / comic-panel frame
- Baked drop shadow (optional separate blob later)
- Extra colors outside the locked list + that species' 2–3 pelt hexes
- Anti-aliased edges against transparency

---

## 6. Locked palettes

### Shared machine palette (all species, all props)

| Token | Hex | Use |
|---|---|---|
| INK | `#1A1714` | 1px outer outline |
| JOINT | `#2A2420` | sockets, gaps, under-plate |
| STEEL_DK | `#3A4248` | dark armor |
| STEEL | `#5C656C` | mid armor |
| STEEL_LT | `#8B9398` | lit steel edge |
| ENAMEL | `#C9C6BE` | pale metal |
| FUR_SH | `#8A7F72` | neutral fur / scale shadow |
| FUR | `#E8E0D2` | cream break (face, socks, belly) |
| FUR_HI | `#F7F3EA` | highlight |
| BRASS_DK | `#8A5A18` | brass shadow |
| BRASS | `#D4A017` | brass fittings |
| BRASS_HI | `#F0D36A` | brass shine |
| RIVET | `#E8C36A` | bolt heads |

### Gearwolf Natural Form extras

| Token | Hex | Use |
|---|---|---|
| PELT_DK | `#2B2F36` | charcoal pelt, outer ear |
| PELT | `#4A5160` | mid grey fur |
| MUZZLE | `#F0EBE3` | white muzzle, socks, brow |
| CORE_DK | `#0B3A6E` | crystal shadow |
| CORE | `#1E7AD4` | crystal mid |
| CORE_LT | `#3CB6F5` | crystal light |
| CORE_HI | `#B8EFFF` | crystal shine |
| GLOW | `#5AD0FF` | eye + core accent pixel |

### Starter core accents (Natural Form)

| Species | Key | Core mid | Core hi | Virtue |
|---|---|---|---|---|
| Gearwolf | `gearwolf` | `#1E7AD4` | `#5AD0FF` | Speed · Loyalty |
| Emberpup | `emberpup` | `#E25A1A` | `#FFB347` | Fire · Spirit |
| Tideturtle | `tideturtle` | `#1A8F9E` | `#7EE0E8` | Defense · Wisdom |
| Windrabbit | `windrabbit` | `#5BA832` | `#B6E05A` | Agility · Curiosity |
| Rockrhino | `rockrhino` | `#C9A227` | `#F0D36A` | Strength · Honor |
| Skyhawk | `skyhawk` | `#7B4BC4` | `#D9A5FF` | Freedom · Vision |

### Adding hexes (hard cap)

A new creature may add **at most 3 pelt/scale hexes** + reuse a core pair.

- Prefer an existing core pair from the table or from the crystal list below.
- Never recolor `INK`, `JOINT`, `STEEL_*`, or `BRASS_*`.
- Pattern (stripes, bands, spots) is two of those pelt hexes, not new ones.
- If you need a 4th unique hex, the design is too busy — drop a value instead.

### Crystal catalog (gems + future forms)

Gems in the UI and slotted forms share these hues. Draw gems now if needed; do not paint slotted creature forms until Natural is done.

| Crystal | Mid | Notes |
|---|---|---|
| Ember | `#E25A1A` | Power · Heat |
| Tide | `#2A8FD4` | Water · Depth |
| Gale | `#5BA832` | Speed · Wind |
| Terra | `#C9A227` | Earth · Defense |
| Storm | `#7B4BC4` | Electric · Agility |
| Frost | `#6EC8E6` | |
| Guardian | `#E8B84A` | |
| Scout | `#2BB3A8` | |
| Wing | `#E07AB5` | |
| Titan | `#6B3FA0` | Ancient · giant form |
| Unity | `#D48AD4` | |
| Origin | `#E8F2FF` | Legendary |

---

## 7. Roster: starters vs collection

**Starters (first-run picker only) — six, not twelve**

`gearwolf` · `emberpup` · `tideturtle` · `windrabbit` · `rockrhino` · `skyhawk`

They already cover Quad, Shell, Hopper, Flyer. That is enough for day one.

**Collection (unlocks, catches, adventure finds)**

Same bible, same briefs, later roster. Do not put them on the starter screen.

| Key | Name | Plan | Crystal | Status |
|---|---|---|---|---|
| `gearwolf` | Gearwolf | quad | Loyalty | Natural key locked + idle partial in `sprite-pack/gearwolf/` |
| `sabertiger` | Sabertiger | quad | Ember | Natural 9-clip pack ready in `sprite-pack/sabertiger/` |

**Keys:** `lowercase`, no spaces, one word preferred (`coilviper`, `sabertiger`, `gearraptor`). Folder name = key.

---

## 8. Canvas, size classes, export

| Class | Canvas | Used for | Ground |
|---|---|---|---|
| Companion | **64×64** frame (working size **128×128** until hand-pixel), strip = frameCount × size | All creatures | Feet / coil contact on **y = 60** of the 64 canvas |
| Hero (later) | 64×64 | Kid = 2.5 tiles | y = 60 |
| Prop / souvenir | **32×32** | Held items, shelf loot | Centered, 2px pad |
| Crystal gem | **16×16** | UI + insert icon | Centered on tiny brass pedestal |
| VFX spark | 16×16 or 32×32 | Glints, howl marks | No ground |

| | Spec |
|---|---|
| Padding (64) | 4px left/right, 2px top |
| Background | Fully transparent |
| Filtering | Nearest-neighbor / `image-rendering: pixelated` |
| Default fps | idle 6 · run 10 · celebrate 8 · actions 8 · all clips **8 frames** |

App today (`species.ts`) still declares `32×32` / 4 frames. That file is stale. When a sheet is copied into `chore-app/public/sprites/<key>/`, set `frameWidth`/`frameHeight` to 128 and `frameCount` to **8**. Do not author companions at 32.

**Paths**

```
public/sprites/<key>/idle.png
public/sprites/<key>/run.png
public/sprites/<key>/jump.png
public/sprites/<key>/celebrate.png
public/sprites/<key>/sad.png
public/sprites/<key>/sleep.png
public/sprites/<key>/eat.png
public/sprites/<key>/clean.png
public/sprites/<key>/train.png

public/sprites/items/<item-key>.png          # 32×32
public/sprites/crystals/<crystal-key>.png    # 16×16
```

---

## 9. Facing, clips, motion

Production order for every new creature:

1. Side-right Natural **key pose** (one still)
2. `idle` → `run` → `celebrate`
3. `jump` → `sad` → `sleep` → `eat` → `clean` → `train`
4. Front / 3⁄4 portrait
5. Crystal forms, extra clips, other directions

Every companion clip is **8 frames**. One number, every species, every app that plays these sheets.

| Clip | Frames | Notes |
|---|---|---|
| idle | **8** loop | Contact planted. Tail / coil / ears / crest always move. |
| run | **8** loop | Side-right gallop. Rail: task complete → next checkpoint. |
| jump | **8** | Anticipation, takeoff, air, land, settle. |
| celebrate | **8** loop | Species flourish. Full-day complete. |
| sad | **8** loop | Features drop, core one value darker. Cosmetic only. |
| sleep | **8** loop | Curled / coiled / head-under-wing. |
| eat | **8** | Feed action. |
| clean | **8** | Shake / preen / tongue-wipe. |
| train | **8** | Ready-stance bounce. |

Strip math at working size: **8 × 128 = 1024×128** PNG. Do not ship 4-frame clips — they pop. `species.ts` `frameCount` must be 8 when the sheet is installed.

Frame 1 of every loop is the rest pose (`prefers-reduced-motion` holds it).

- Run width must not swing more than ~4px or the rail hitch-steps.
- Crystal blinks CORE → CORE_LT on idle f2 or f3.
- No smear frames. Pose-to-pose.
- Optional extras (walk, sniff, bark, sit, land, expression heads) wait until the nine clips above exist.

---

## 10. Gearwolf Natural — paint these, don’t invent new ones

- **Crystal core** — hex/diamond in the chest, gold bezel, 4-point inner shine
- **Mechanical leg** — steel piston, brass cuff, pale paw with dark pads
- **Tail joints** — cream fur flag on a brass-hinged steel spine
- **Ear sensors** — dark ear, gold inner plate, small blue sensor jewel

---

## 11. Elements that are not creatures

Same metals, same outline, smaller canvas. No second style.

**Crystals** — 16×16. Faceted gem, brass claw pedestal, 1px ink, 3 values + 1 shine. Hue from the crystal catalog. No glow bloom baked into the PNG (glow is a separate layer later if needed).

**Souvenirs / held props** — 32×32. Must contain at least one of: brass fitting, steel plate, or a tiny crystal chip. That is how loot looks like it belongs in this world. No realistic wood-only or plastic-only objects.

**UI marks** (music note, ! , sleep z) — already on the concept sheet; recolor with `INK` + one core accent. Do not redraw in a cartoon sticker style.

**World tiles and the hero kid** — out of scope here. When those start, they get a one-pager that *reuses these hexes* and the 2.0 / 2.5 tile heights.

---

## 12. Match checklist (gate before a file is “done”)

A still or strip is rejected if any box fails.

- [ ] Transparent PNG, no parchment, no baked shadow
- [ ] Hard pixels, no AA halo
- [ ] 1px `INK` outline, no holes
- [ ] Brass on every major joint for its body plan
- [ ] Crystal visible at 32px; eyes match it
- [ ] Cream / light face break
- [ ] Only shared palette + ≤3 pelt hexes + one core pair
- [ ] Correct canvas (64 / 32 / 16) and ground line
- [ ] Frame 1 is a rest pose
- [ ] 32px silhouette test: you can name the animal
- [ ] Key is lowercase and matches the folder name

---

## 13. Feeding another image generator

Other tools will aim at this bible. They will not obey 64px or exact hexes. Use them for exploration, then snap the result onto `frame-template-64.png` and lock the palette.

Give the other tool **three attachments** (board + Gearwolf concept + this brief) and this prompt block — not the whole markdown:

```
64x64 pixel art creature sprite, side view facing right, transparent background,
1px dark brown-black outline, no anti-alias, no drop shadow, no frame.
Clockwork animal, brass joint cuffs, steel armor plates, cream fur or scale
break on the face, hex crystal in the chest, eyes match the crystal,
chibi proportions, chunky mechanical limbs, limited palette.
Body plan: [PLAN]. Silhouette: [ONE FEATURE]. Pelt: [COLORS]. Crystal: [HUE].
```

Then run the [match checklist](#12-match-checklist) before it enters `public/sprites/`.

---

## 14. Copy-paste briefs

Duplicate, fill, send. That is the whole request.

### Creature brief

```
New creature: [DISPLAY NAME]
Key: [lowercase-one-word]
Role: starter | collection
Form: Natural
Follow: artifacts/sprite-theme/SPRITE_STYLE_BIBLE.md

Body plan: [quad | hopper | shell | flyer | primate | serpent | dino-biped | dino-quad | aquatic-limb]
Silhouette (32px read): [one feature]
Pelt hexes (max 3): [ or “use starter look-alike” ]
Crystal: [name or mid/hi hexes]
Virtue (optional): [word · word]

Start with: side-right 64px key pose
Then clips: idle → run → celebrate
```

### Crystal brief

```
New crystal: [NAME]
Key: [ember|tide|gale|…]
Mid / hi: [#hex / #hex]
Follow: artifacts/sprite-theme/SPRITE_STYLE_BIBLE.md
Canvas: 16×16 gem on brass pedestal
```

### Prop / souvenir brief

```
New prop: [DISPLAY NAME]
Key: [lowercase]
Canvas: 32×32
Must include: brass or steel or crystal chip
Follow: artifacts/sprite-theme/SPRITE_STYLE_BIBLE.md
```

---

## 15. Production sequence (live roster)

1. This bible signed off (v1.1 — body plans + briefs).
2. Gearwolf Natural — side-right key pose on the 64 template.
3. Gearwolf strips: idle → run → celebrate → jump → sad → sleep → eat → clean → train.
4. Remaining starters, one species at a time, same order.
5. First collection body-plan stress test (serpent or primate) before five new quads.
6. Crystal gems + souvenirs as needed by adventures.
7. Crystal-swap creature forms, directional sets, expression heads.
8. World one-pager and hero one-pager only when those assets start.

---

## Files in this folder

- `SPRITE_STYLE_BIBLE.md` — this file
- `style-bible-board.png` — one-pager (palette + pixel rules)
- `body-plans-board.png` — body plans + briefs + checklist
- `frame-template-64.png` — canvas guides, ground line at y=60
- `palette-gearwolf-natural.png` — 1×N chip strip for editor import
- `palette-gearwolf-natural-wide.png` — same chips, wider
