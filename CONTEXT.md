# Project Context — Space Tracker

Shared domain language for the project. Keep terms here as they firm up.

## Glossary
- **Family** — one household; the unit of auth. One login per family. All data is scoped to
  a `family_id` and isolated by Row-Level Security.
- **Child / Hero** — a profile within a family (name, avatar, signature colour). Not an auth
  account. "Hero" is the in-app/comic term; "child" is the data term.
- **Activity** — a recurring item shown on a day. Either a **Task** (earns stars, has
  completion) or an **Event** (time chip, no stars, no completion).
- **Time block** — Morning / Afternoon / Bedtime grouping for activities.
- **Completion** — a `(activity, child, date)` record: this child did this activity on this
  date. Replaces the old dateless `completedBy[]`.
- **Daily jar** — the day's earned-star total: task stars + Focus/Days/Read bonus stars.
- **Wallet / hero stars** — one child's spendable balance: stars they earned − stars spent in
  their name, derived and never stored. The Shop, goal pledges and creature care all spend
  from the acting child's wallet. There is no shared bank.
- **Wallet credit** — stars in a wallet that belong to no single day: a share of a streak
  bonus, earnings kept when a quest is edited or deleted, and the one-time settlement that
  shared out the old family bank. Stored under a reserved key in `bonusByDate`.
- **Star spend** — one append-only record of stars leaving a child's wallet. Three kinds:
  `PURCHASE` (Star Shop), `PLEDGE` (into a family goal), `CARE` (creature feed/clean/train).
  One list, so a new spend kind can't be left out of the total.
- **Family goal** — a big shared prize the family saves toward. Several can run at once.
  Status derives from `redeemedAt` plus the pledge total: ACTIVE → REACHED → REDEEMED.
- **Pledge** — a hero moving stars from their own wallet into a family goal. Attributed to
  that child, so each goal shows who contributed what.
- **Goals** — the always-on nav surface holding family goals, the trophy shelf of redeemed
  goals, and the purchase history.
- **Bonus star event** — a Focus mission, Days-game or Read & Feed award; unified in one table. (`READ` joins `bonus_source` with BAK-141)
- **Lucky day** — 20% chance per calendar day; goal ×0.75, star gains ×1.5. Persisted per date.
- **Streak** — consecutive calendar days completed to 100%; triggers bonus stars at 3/7/14/30, shared equally
  between the crew.
- **Parent mode** — PIN-gated state unlocking add/edit/delete + mini-app toggles.
- **Mini-app** — an optional surface in the nav: Quests, Focus, Days, Creature, Cafe, Read, Spell (≥1 must stay enabled).
- **Quests** — the main tracker (story-panel mosaic + companion journey rail).
- **Focus** — a focus-timer mini-app; missions award 2/4/6/10 stars.
- **Days ("Time Explorer")** — a learning mini-app; order Yesterday/Today/Tomorrow; tap-to-place.
- **Cafe** — a 3D cafe game: animals fly in, sit down and order; the child sends their chef to fetch food, stack burgers
  and count coins. Three levels per child (serve, recipe, checkout). Each finished shift adds one decoration. It awards no stars.
- **Read & Feed** — a phonics mini-app: the child reads a request (a letter sound, a word or a
  sentence) and feeds the matching picture to their companion. Per-child levels (Letters →
  Words → Sentences) unlock by mastery; the first round per child per day pays 5 stars.
- **Space Spell** — a spelling mini-app: hear a short word, see its picture, tap letter tiles
  to build it. Five words fuel a rocket. It awards no stars.
- **Word Machine** — the second game under the Spell mini-app: swap one letter to turn a word into
  the pictured one (cat → hat). Three open levels: first letter only, any marked letter, find
  the letter yourself. Five swaps a round. It awards no stars.
- **Tricky Words** — the third game under the Spell mini-app, for words that can't be sounded out
  (said, was, the). Look at the word with its tricky letters marked, hide it, then spell it from
  memory; peeking is free. Three open levels, five words a round. It awards no stars.
- **Tricky letters** — the letters in a tricky word that don't make their usual sound (*ai* in said).
- **Star Shop** — spend stars on a fixed catalog of treats / unlocks / big rewards. Unlocks belong to the
  hero who bought them: the Hero cape shows on their portrait, the Golden rocket flies on their
  Focus missions.
- **Cozy Pixel Workshop / MC** — the visual identity: parchment panels, 2px ink borders,
  soft shadows, rounded corners, Press Start 2P display type, Nunito body. Tokens live
  in the `design-system/` module (`MC`, `mcPanel`).

## MC primitives (design system)
`mcPanel` (soft parchment panel) · `MC` palette (parchment, night, gold, core) ·
`MC_BLOCKS` (morning / afternoon / bedtime tints). Crew dots are circles. `CBSprite`
is the sprite-strip renderer, not a second skin.

## Conventions
- Persistence/state behind contexts: `AuthContext`, `FamilyContext`, `AppSettingsContext`.
- Pure economy logic in `lib/stars.ts` (TDD'd). No star totals stored — always derived.
- Feature folders under `src/features/`; design system isolated in `src/design-system/`.
