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
- **Star bank / available stars** — spendable balance = lifetime earned − lifetime spent,
  where spent is derived by summing the star-spend list (never a stored counter).
- **Star spend** — one append-only record of stars leaving the bank. Three kinds:
  `PURCHASE` (Star Shop), `PLEDGE` (into a family goal), `CARE` (creature feed/clean/train).
  One list, so a new spend kind can't be left out of the total.
- **Family goal** — a big shared prize the family saves toward. Several can run at once.
  Status derives from `redeemedAt` plus the pledge total: ACTIVE → REACHED → REDEEMED.
- **Pledge** — a hero moving stars from the shared bank into a family goal. Attributed to
  that child, so each goal shows who contributed what.
- **Goals** — the always-on nav surface holding family goals, the trophy shelf of redeemed
  goals, and the purchase history.
- **Bonus star event** — a Focus mission, Days-game or Read & Feed award; unified in one table. (`READ` joins `bonus_source` with BAK-141)
- **Lucky day** — 20% chance per calendar day; goal ×0.75, star gains ×1.5. Persisted per date.
- **Streak** — consecutive calendar days completed to 100%; triggers bonus stars at 3/7/14/30.
- **Parent mode** — PIN-gated state unlocking add/edit/delete + mini-app toggles.
- **Mini-app** — an optional surface in the nav: Quests, Focus, Days, Creature, Read (≥1 must stay enabled).
- **Quests** — the main tracker, laid out as a comic page (story-panel mosaic + rocket rail).
- **Focus** — a focus-timer mini-app; missions award 2/4/6/10 stars.
- **Days ("Time Explorer")** — a learning mini-app; order Yesterday/Today/Tomorrow; tap-to-place.
- **Read & Feed** — a phonics mini-app: the child reads a request (a letter sound, a word or a
  sentence) and feeds the matching picture to their companion. Per-child levels (Letters →
  Words → Sentences) unlock by mastery; the first round per child per day pays 5 stars.
- **Star Shop** — spend stars on a fixed catalog of treats / unlocks / big rewards.
- **Comic Book** — the visual identity: ink borders, hard offset shadows, Ben-Day halftone,
  action-burst stamps, Bangers display type. Tokens live in the `design-system/` module.

## Comic Book primitives (design system)
`CBDots` (halftone) · `CBBurst` (jagged star stamp) · `CBCaption` (rotated tab) ·
`CBBubble` (speech bubble) · `CBCrewDot` (round child portrait + done tick) · `cbPanel`
(inked panel base). Fixed `CB` palette; `hashStr(id)` gives deterministic per-item rotation.

## Conventions
- Persistence/state behind contexts: `AuthContext`, `FamilyContext`, `AppSettingsContext`.
- Pure economy logic in `lib/stars.ts` (TDD'd). No star totals stored — always derived.
- Feature folders under `src/features/`; design system isolated in `src/design-system/`.
