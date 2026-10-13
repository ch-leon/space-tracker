# Read & Feed — phonics mini-game (working name)

**Date:** 2026-10-07 · **Status:** Player design approved by Leon in chat (2026-10-07); engineering per this doc
**Inspiration:** Superfonik (Piknik / Sago Mini): a request appears, the kid zaps/eats the thing that matches it, touching a letter sounds it out.
**Mini-app:** #6 in the shell (after Quests, Focus, Days, Creature; Cafe is in PR #98)

## Problem

Leon's kids are at three reading stages at once: learning letter sounds, blending simple
words, and reading short sentences. Space Tracker has one learning mini-app (Days) and
nothing for reading. The companion creature, which Leon wants at the centre of every game,
has no game where it is the star.

## Decisions (Leon, 2026-10-07)

- A new mini-game, Superfonik-style, rather than landing the cafe first.
- One game that adapts per child, covering three stages: letter sounds, blending, sentences.
- Letter sounds come from an AI voice (chosen over recording; the stop-sound risk is
  handled by the spike and listen gate below).
- Mechanic: **feed the companion** — read the request, tap the matching picture, the
  companion gobbles it.
- The player design in this doc was presented and approved as written.

## Principles

- **Pre-reader first.** Pictures and sound carry everything; no instruction text.
- **Tap only.** Kid targets ≥ 64px. No drag.
- **No fail state, no timer, no score.** Wrong taps are funny, never punishing; the worst
  case is a guided answer.
- **Reading is the task.** The game never reads a whole word or sentence request aloud
  before the child has answered; touching a letter or word gives that piece only. (At the
  letter stage the sound *is* the request.)
- **One economy.** Bonus stars through `addBonusStars`, like Days. No new currency, no
  adventure charge spent.
- **Content is data; art is emoji + existing companion clips.** No new sprite work.

## Integration

| Seam | Change |
|---|---|
| `src/types.ts` | `MiniAppId` gains `'read'` |
| `AppSettingsContext` | `ALL_MINI_APPS` appends `'read'`. Existing installs keep their saved `st_mini_apps`, so on the family iPad the game is hidden until a parent turns it on (**Family HQ → Mini-apps → 📖 Read**). New installs get it by default. |
| `src/features/shell/navItems.ts` | `MINI_APP_NAV.read = { id: 'read', label: 'Read', icon: '📖', path: '/read' }` |
| `FamilyHqPage` | `MINI_APP_LABELS.read = '📖 Read'`; reading levels panel (see Progress) |
| `src/App.tsx` | routes `read` → `ReadPage`; dev route `sounds` → `SoundsPage` (out of the nav, like `/sprites`) |
| Stars | First completed round per child per day pays **★5** via `stars.addBonusStars(childId, 5, dowOf(), todayIso())`. Idempotency is the caller's job (see `useStars`), so it mirrors Days: `st_read_wins: Record<isoDate, childId[]>`. |
| Persistence | `st_read_progress: Record<childId, ReadProgress>` via `usePersistentState` (localStorage, like every other mini-app). |
| Chrome | MC tokens + `mcPanel` (already on `main`). Letters on the sign use **Andika** (Google Fonts, added to the existing `index.html` link): single-storey *a* and *g*, designed for beginning readers. Everything else uses app type. |
| Companion | `creatureFor(childId)` → species → `CBSprite` with `clipFor(species, 'eat' \| 'celebrate' \| 'idle')`. Unpainted clips already fall back to idle (Gearwolf today). A child with no creature gets Gearwolf idle. |
| Sound toggle | `soundEnabled` from `AppSettings` gates clips and speech, as in Days. |

No database, auth or migration change. Supabase sync (and a `READ` value in `bonus_source`)
is a follow-up for the BAK-141 adapter, same as the cafe.

## The round

1. The child taps their crew dot (defaults to the first child, like Days); their progress
   and companion load. A big **▶ PLAY** button starts the round — that tap is the user
   gesture that unlocks audio on iOS. Switching child mid-round abandons the round.
2. A round is **5 requests**. Each request shows a sign at the top and three picture
   choices below. At the letter stage the target sound plays once when the request appears.
3. **Touching the sign** (pointer-down, so a tap or a hold both work):
   - letter stage: the 🔊 button or the letter replays the sound;
   - blending: each letter tile plays its own sound;
   - sentences: each word is spoken (speech), one at a time.
4. **Right tap:** the picture flies into the companion, `eat` clip + `pop`, then the item is
   said once as reinforcement (letters: the sound then the picture word, "/s/ … sun";
   words: "pig"; sentences: the sentence). Next request.
5. **Wrong tap:** the companion spits it back (wobble + `nope`), that choice greys out and is
   disabled, and a hint plays (table below). After a second wrong tap only the right choice
   is left; the child still makes the final tap.
6. **After 5 requests:** celebration (`celebrate` clip, `fanfare`, confetti). If it is this
   child's first completed round today, ★5 is paid. Big **Play again** button.

Whether each request was right **on the first try** is recorded for progress.

| Stage | Hint on a wrong tap |
|---|---|
| Letter sounds | Replay the target sound. |
| Blending | Sound out the letters left to right with the tiles lighting up (one clip each, ~250 ms gaps). The whole word is only spoken after the right tap. |
| Sentences | Light up and speak the word that the wrong scene got wrong: the position word (*in/on/under/next to*) or the animal. |

## Levels and content

All content lives in `src/lib/read/content/` as typed data. Pictures are emoji, curated to
Emoji 13.0 or older (iOS 14.2+). Across all content each emoji belongs to exactly one word,
so a picture never has two right answers.

### Stage 1 — Letter sounds

- 26 letters in Letters and Sounds order: **s a t p i n · m d g o c k · e u r h b f ·
  l j v w x y · z q**, unlocked in groups of up to 6 in that order. If school teaches a
  different order, it is one list to reorder.
- **25 phoneme clips:** c and k share /k/; x is /ks/; q is /kw/.
- Each letter has at least 2 **picture words** spelled with it, of any length (apple 🍎,
  octopus 🐙, kangaroo 🦘, rocket 🚀). Each picture carries the phoneme it is filed under;
  x uses words that contain it (fox, box, six). The right picture for *c* is a c-word (cat),
  not a k-word, even though both say /k/.
- Pictures carry the **other names a child is likely to use** (`aka`: 🦎 iguana is also
  "lizard", 👸 queen is also "princess", 🐊 crocodile is also "alligator"). Pictures kids
  reliably call something else were replaced (alligator → crocodile, nut/net → ninja,
  gift → ghost, sock → snail, hen → helicopter; cup is ☕).
- Choices: one picture for the target phoneme plus two pictures whose first sounds differ from
  the target and from each other, preferring sounds the child has already met (sounds in
  unlocked groups). **No wrong picture may sound like the target under any likely name**
  (word or `aka`), and a /k/ request never offers a /kw/ picture (queen, question). Where a
  letter has a picture with only one likely name, that picture is the right answer. Checks
  compare **phonemes, not letters** (a kangaroo is never a wrong answer for *c*).

### Stage 2 — Blending

- At least 50 decodable words with an emoji (59 shipped): CVC plus a few VC/VCC/CCVC (ant,
  cat, pig, sun, bed, bus, fox, web, drum, flag…). Words are ordered by the earliest
  letter-sound group that contains all their letters; each such block unlocks in near-equal
  groups of up to 6, in list order, so words unlock in step with sounds and no step is bigger
  than a letter step (12 groups: 5,6,5,6,6,5,5,5,5,5,5,1; group 1: ant, pan, pin, tap, tin).
- Choices: the target plus two other unlocked words, preferring words that share a letter
  in the same position (cat / cap / cot), and **always including a same-first-letter word**
  when one is unlocked, so the first letter alone is not enough.

### Stage 3 — Sentences

- 18 curated sentences (three groups of 6) of the form *the/a {animal} is {in | on | under | next to}
  the/a {thing}*: "the cat is in the box", "a pig is on the bed". Silly is fine
  ("the hen is in the cup").
- Animals: cat, dog, pig, hen, bug, fox, rat. Things: box, bed, hat, cup, bag, pot, bus, tub, van.
- Tricky words (*the, a, is, under, next, to*) are spoken when touched, like every word.
- Choices: the target scene, the same animal and thing in another position, and another
  animal in the same position. *In* is only used with containers (box, cup, bag, pot, tub) —
  in sentences and in distractors — so "on the bed" is never shown against "in bed".
- A **scene** is two emoji placed by a pure layout function: *in* — the animal shows its top
  half over the container's rim; *on* — on top; *under* — below; *next to* — side by side.

## Progress

```ts
type Stage = 'sounds' | 'words' | 'sentences'
interface ReadProgress {
  stage: Stage
  unlocked: number                  // groups unlocked in the current stage, ≥ 1
  firstTry: Record<string, string[]> // itemId → ids of rounds it was right first try (max 3 kept)
}
```

- Progress is recorded **at the end of each completed round**; a round abandoned midway
  records nothing.
- An item is **known** once it was right on the first try in **3 different rounds** (first
  try = the child's first tap on that request was the right one).
- **Unlock:** when at least 80% (rounded up) of the newest unlocked group is known, the next
  group unlocks. When the last group of a stage passes, the child moves to the next stage
  with `unlocked = 1`. Sentences is the ceiling: rounds keep reviewing.
- **Picking:** each request takes its target from the newest group's not-yet-known items
  70% of the time and reviews any unlocked item 30% of the time, with no repeats inside a
  round while enough items exist. The RNG is injected (deterministic in tests).
- **New child:** stage `sounds`, `unlocked = 1`.
- **Parent view** (Family HQ → Mini-apps tab, after the toggles and Days stickers; the level
  buttons work in parent mode only): one row per child with three big level buttons
  (Letters / Words / Sentences) and one line of progress ("knows 14 of 26 sounds"). Changing
  level starts that stage at group 1 and clears the history of that stage and every later
  one, so the placement sticks (a child moved back to Letters stays there until they earn
  their way on); earlier stages' history is kept. Re-tapping the current level does nothing.
  That is the whole parent view.

## Audio

### Clip contract

- `public/sounds/phonics/<phoneme>.mp3` for the 25 phonemes: `s a t p i n m d g o k e u r h b
  f l j v w ks y z kw`. The letter → phoneme map is content (`c → k`, `x → ks`, `q → kw`).
- Mono, ≤ 1 s, peak-normalised to -1 dBFS (loudness meters are unreliable on sub-second
  clips), leading silence stripped so a tap feels instant.
- `public/sounds/phonics/manifest.json`, keyed by phoneme: `{ id, letter, exampleWord,
  source: 'ai' | 'recorded', provider, model, voice, generatedAt }`.
- **Any clip can be replaced by a recording** dropped in under the same filename (manifest
  `source: 'recorded'`). Nothing else changes.

### Generation (dev-only — never in CI, never in the app bundle)

- `scripts/phonics/sounds.json`: per phoneme `{ id, letter, class, strategy, input,
  exampleWord, trimMs? }` — `input` is the exact text sent to the voice.
- `scripts/phonics/generate.mjs`: Node 20, no new npm dependencies (`fetch` + `ffmpeg` on
  PATH). `--only b,d,g,k,p,t` for the spike; `--all` for the set.
- Provider: OpenAI speech API, model and voice configurable (default `gpt-4o-mini-tts`,
  voice `coral`, an Australian-English teacher instruction). Short sounds are voiced with a
  trailing "uh" (`buh`, `tuh`) that the trim cuts off. Needs `--only <ids>` or `--all`.
  Reads `OPENAI_API_KEY` from the shell at generation time only (export it with
  `read -rs OPENAI_API_KEY && export OPENAI_API_KEY` so it stays out of shell history). Spend is cents.
  The manifest is written after each successful clip.
- Post-processing by class (ffmpeg, after stripping leading silence):

  | Class | Phonemes | Trim |
  |---|---|---|
  | short | b d g k p t j h w y kw | keep ≤ 150 ms from onset + 20 ms fade (cuts the "uh" tail) |
  | long | s m n f l r v z ks | ≤ 700 ms + fade, trailing silence trimmed; `ks` uses strategy `word-offset` (the last 260 ms of "box", silence stripped at both edges) |
  | vowel | a e i o u | ≤ 400 ms + fade; strategy `isolated` (ask for the short vowel alone) or `word-onset` (cut from the start of apple / egg / it / octopus / up) |

### Spike and listen gate

Build step 1 generates the six hardest sounds (b d g k p t) and the `/sounds` audition page
(all 26 letters, each with a play button, its example word and its manifest source).
Leon listens there once (about two minutes). If they don't sound clean: tune prompt, trim
or voice; if still poor, record those six as drop-ins. The rest of the build does not wait on
the spike. Because existing installs keep the game switched off until a parent enables it,
**Leon turning it on in Family HQ is the listen gate**: nothing reaches the kids before he has
heard it.

### Playback

- `src/lib/clips.ts`: `preloadClips(ids)` (fetch + `decodeAudioData`), `playClip(id)` →
  `Promise<void>` resolving at the end (or after the clip length + 1 s if the context never
  plays), `playSequence(ids, gapMs, onStep)`, `stopClips()`. Ids are typed `PhonemeId`. Uses
  the **same** `AudioContext` as `CBSound` (exported from `audio.ts` as `getAudioContext()`),
  so iOS has one context, unlocked inside the ▶ PLAY tap. Safe no-op without Web Audio (jsdom).
- Words and sentences use the existing `speak()` wrapper (en-AU preferred), which reports
  when an utterance ends. `primeSpeech()` speaks a silent utterance inside the PLAY tap so iOS
  allows later speech.
- Each right/wrong beat lasts at least 1.4 s / 0.9 s **and** until its audio has finished
  (capped at 4 s). Leaving the page, switching child or starting a round stops clips and speech.
- Clips join the PWA precache (`includeAssets` in `vite.config.ts`), and Google Fonts
  (Andika) are runtime-cached, so the game works offline after the first load.

## Screen (iPad portrait 768×1024, nothing scrolls)

1. Crew dots.
2. Sign (`mcPanel`): a single letter ~128 px — itself a button — with a 🔊 button (letter
   stage); letter tiles ~96 px, each its own ≥ 64 px touch target (blending); words ~36 px,
   each a ≥ 64 px touch target, at most two lines (sentences). Touch fires on pointer-down;
   keyboard activation works too; no text selection or iOS callout on hold.
3. Companion, centred, ~224–256 px.
4. Three choice cards, 152 px square (three fit the 512 px column beside the shell sidebar),
   emoji ~96 px; scene cards are the same size.

At 320×568 the order is the same, scaled; vertical scroll is allowed, as in Days. Reduced
motion: no flying or wobbling, instant state changes (global clamp).

## Pure API (TDD) — `src/lib/read/`

| Module | Responsibility |
|---|---|
| `content/letters.ts`, `content/pictures.ts`, `content/words.ts`, `content/sentences.ts` | Typed content |
| `groups.ts` | Letter-sound groups, a word's group, unlocked items for a stage |
| `mastery.ts` | `recordRound(progress, results, roundId)`, `isKnown`, `knownCount`, advancement |
| `pick.ts` | `pickRequests(progress, rng, n = 5)` → targets + three shuffled choices + hint data |
| `scene.ts` | `layoutScene(relation)` → positions and z-order for animal and thing |
| `round.ts` | Round reducer: requests, index, disabled choices, wrong count, first-try results, phase |

UI lives in `src/features/read/` (`ReadPage`, `Sign`, `ChoiceCard` — which also draws
scenes — `Companion`, `SoundsPage`) and the Family HQ panel (`ReadingLevels`).

## Testing

- **Content integrity:** unique ids; every letter maps to a phoneme defined in
  `scripts/phonics/sounds.json`; every word's letters are in the 26; one word per emoji;
  ≥ 50 words and exactly 18 sentences; every sentence's animal, thing and position exist;
  every sound has ≥ 2 picture words; no letter-stage picture pool holds a second picture for
  the target phoneme. Once the full set is generated (build step 7), a test asserts all 25
  clips and their manifest entries exist on disk.
- **Logic (test-first):** `pick` (the right answer is always one choice; per-stage
  distractor rules; no repeats inside a round; deterministic with a seed); `mastery` (known
  after 3 different rounds; the same round twice doesn't count; 80% unlock; stage advance;
  ceiling); `scene`; the round reducer (two wrong taps leave one choice; a wrong tap marks
  the request not-first-try; the round completes after 5).
- **Components (RTL, fake clips + fake speech + fixed RNG):** a full round to the
  celebration; stars paid once per child per day (a second round the same day pays nothing;
  another child is paid); switching crew loads that child's stage; a wrong tap disables the
  choice and plays the hint; a Family HQ level change persists; the game is absent when
  toggled off.
- **Required checks:** `npm run delivery:check`, `npm run typecheck`, `npm run lint`,
  `npm test`, `npm run build`.
- **Browser pass:** `/read` at 768×1024 (no page scroll) and 320×568; touch targets ≥ 64 px;
  no console errors; `/sounds` lists all 26 letters.

## Out of scope (v1)

An sh/ch/th level, spelling, voice or accent options, Supabase sync, custom word lists,
a second mechanic, reading analytics beyond the one-line count, spending adventure charges.

## Risks

| Risk | Handling |
|---|---|
| AI letter sounds come out as "buh / tuh" | Spike first, ≤ 150 ms trim on short sounds, Leon's listen before he switches the game on, drop-in recordings |
| iOS blocks audio before a gesture | Audio and speech are unlocked inside the ▶ PLAY tap: the shared `AudioContext` resumes and a silent utterance primes speech |
| Conflicts with open PRs #98 / #99 / #100 (same registry lines, `index.html`) | Trivial; resolve on rebase, whichever lands second |
| Ambiguous emoji (☕ cup or mug, 🥫 tin or can) | Curated list, one word per emoji, enforced by the content test |
| Double-storey *a* / *g* confuse beginners | Andika on the sign |
| Phonics mistakes (*is* ends in /z/; c and k share a sound) | Tricky words are spoken, not decoded; distractor logic works on phonemes |

## Build order (for the plan)

1. Audio spike: `sounds.json`, `generate.mjs`, `/sounds` page; generate b d g k p t. Needs
   `OPENAI_API_KEY`; steps 2–6 don't depend on it and can run first or in parallel.
2. Content and pure logic (test-first).
3. Clip player and the shared `AudioContext` export.
4. Registry wiring (type, settings, nav, labels, routes).
5. `ReadPage`: round UI, hints, celebration, stars.
6. Family HQ reading levels.
7. Generate the remaining clips; PWA precache; `CONTEXT.md` glossary entry.
8. Verification pass.
