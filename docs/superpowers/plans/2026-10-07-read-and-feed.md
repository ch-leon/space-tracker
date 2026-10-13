# Read & Feed Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship mini-app #6, *Read & Feed*: a Superfonik-style phonics game where a child reads a request (a letter sound, a word or a sentence) and feeds the matching picture to their companion.

**Architecture:** Pure, test-first logic in `src/lib/read/` (content as typed data, grouping, mastery, request picking, scene layout, a round reducer) drives a thin React page in `src/features/read/`. Letter sounds are AI-generated mp3 clips played on the app's shared Web Audio context; words and sentences use the existing `speak()` wrapper. Progress lives per child in localStorage via `usePersistentState`, and stars go through the existing `addBonusStars` exactly like Days.

**Tech Stack:** React 18 + Vite + TypeScript (strict), Tailwind v4, Vitest + React Testing Library (jsdom), Web Audio, Web Speech, Node 20 + ffmpeg for the dev-only clip generator, OpenAI speech API (generation only).

**Spec:** `docs/superpowers/specs/2026-10-07-read-and-feed-design.md` — read it first.

---

## Before you start

- **Repo rules.** Read `AGENTS.md`, `CLAUDE.md` and `CONTEXT.md`. Work only in this worktree (`.worktrees/read-and-feed-spec`, branch `claude/read-and-feed`). Never stage `.env*`, `Archive.zip` or unrelated files; check `git status --short` before every commit. End every commit message with the `Co-Authored-By:` trailer your harness specifies.
- **Merge policy.** `.agent-loop/project.yml` has `auto_merge_enabled: false`. The PR is held for Leon to merge; do not merge it yourself.
- **Required checks** (all must exit 0 before the PR): `npm run delivery:check`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
- **Test conventions** (copy them): pages render inside `AppProviders`; tests seed `localStorage` (`st_children`, `st_activities`, `st_completions`); `../../lib/speech` and `../../lib/clips` are replaced with `vi.mock`; time is pinned with `vi.useFakeTimers()` + `vi.setSystemTime`. See `src/features/days/DaysPage.test.tsx`.
- **Credentials.** Tasks 5 and 16 need `OPENAI_API_KEY` in your shell. If it is missing, skip those two tasks, finish everything else, and report them as blocked on the key. Never write the key to a file.
- **Words that matter here:** *phoneme* = a sound id like `k` or `ks`; *letter item* = `letter-c`; *word item* = `word-cat`; *sentence item* = `sentence-s01`; *first try* = the child's first tap on a request was the right one; *known* = right on the first try in 3 different rounds.

## File structure

| File | Responsibility |
|---|---|
| `src/lib/read/types.ts` | Domain types: stages, phonemes, pictures, words, sentences, progress |
| `src/lib/read/content/letters.ts` | Teaching order, phoneme map, letter item ids |
| `src/lib/read/content/pictures.ts` | Letter-stage pictures |
| `src/lib/read/content/words.ts` | Blending-stage words, word item ids |
| `src/lib/read/content/sentences.ts` | Sentences, sentence text, sentence item ids |
| `src/lib/read/groups.ts` | Unlock groups per stage; unlocked items |
| `src/lib/read/mastery.ts` | Known items, recording rounds, unlocking, placement |
| `src/lib/read/scene.ts` | Where the two emoji of a sentence scene go |
| `src/lib/read/seededRng.ts` | Deterministic RNG for tests |
| `src/lib/read/pick.ts` | Builds a round's requests, choices and hints |
| `src/lib/read/round.ts` | Round reducer: taps, feedback, results |
| `src/lib/clips.ts` | Loads and plays phonics clips on the shared AudioContext |
| `src/lib/audio.ts` (modify) | Export `getAudioContext()` |
| `src/hooks/useReadProgress.ts` | Per-child progress on `st_read_progress` |
| `src/features/read/Sign.tsx` | The request sign; touch a letter or word to hear it |
| `src/features/read/ChoiceCard.tsx` | A picture or scene card |
| `src/features/read/Companion.tsx` | The child's companion sprite with chomp |
| `src/features/read/ReadPage.tsx` | The game page |
| `src/features/read/SoundsPage.tsx` | `/sounds` dev page to audition clips |
| `src/features/family-hq/ReadingLevels.tsx` | Parent view: level per child + progress line |
| `scripts/phonics/sounds.json` | What to send to the voice for each phoneme, and how to cut it |
| `scripts/phonics/lib.mjs` | Pure helpers for the generator (tested) |
| `scripts/phonics/generate.mjs` | Dev-only generator: OpenAI speech → ffmpeg → mp3 + manifest |
| `public/sounds/phonics/*.mp3`, `manifest.json` | The clips |
| Registry (modify) | `src/types.ts`, `src/contexts/AppSettingsContext.tsx`, `src/features/shell/navItems.ts`, `src/features/family-hq/FamilyHqPage.tsx`, `src/App.tsx` |
| Styling (modify) | `index.html` (Andika font), `src/styles/global.css` (font token + two keyframes) |

---

### Task 0: Set up the worktree

**Files:** none.

- [ ] **Step 1: Install dependencies in the worktree**

Run: `npm ci`
Expected: exit 0.

- [ ] **Step 2: Confirm a green baseline**

Run: `npm run typecheck && npm run lint && npm test`
Expected: all exit 0. If anything fails on an untouched checkout, stop and report it — don't build on a red baseline.

---

### Task 1: Read types and letter order

**Files:**
- Create: `src/lib/read/types.ts`
- Create: `src/lib/read/content/letters.ts`
- Test: `src/lib/read/content/letters.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/read/content/letters.test.ts
import { describe, expect, it } from 'vitest'
import { GROUP_SIZE, LETTER_ORDER, PHONEMES, letterForItem, letterItemId, phonemeOf } from './letters'

describe('letter order', () => {
  it('covers all 26 letters exactly once, starting s a t p i n', () => {
    const letters = LETTER_ORDER.map((l) => l.letter)
    expect(letters).toHaveLength(26)
    expect(new Set(letters).size).toBe(26)
    expect(letters.slice(0, GROUP_SIZE).join('')).toBe('satpin')
  })

  it('has 25 phonemes: c and k share /k/, x is /ks/, q is /kw/', () => {
    expect(PHONEMES).toHaveLength(25)
    expect(phonemeOf('c')).toBe('k')
    expect(phonemeOf('k')).toBe('k')
    expect(phonemeOf('x')).toBe('ks')
    expect(phonemeOf('q')).toBe('kw')
  })

  it('throws on a letter with no taught sound', () => {
    expect(() => phonemeOf('é')).toThrow(/No sound/)
  })

  it('maps letter item ids both ways', () => {
    expect(letterItemId('s')).toBe('letter-s')
    expect(letterForItem('letter-x')).toEqual({ letter: 'x', phoneme: 'ks' })
    expect(() => letterForItem('letter-?')).toThrow(/Unknown letter item/)
  })
})
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run src/lib/read/content/letters.test.ts`
Expected: FAIL — `Failed to resolve import "./letters"`.

- [ ] **Step 3: Write the types**

```ts
// src/lib/read/types.ts
// Read & Feed domain types. Spec: docs/superpowers/specs/2026-10-07-read-and-feed-design.md

export type Stage = 'sounds' | 'words' | 'sentences'
export const STAGES: readonly Stage[] = ['sounds', 'words', 'sentences']

/** A phoneme id. Also the clip filename: public/sounds/phonics/<id>.mp3 */
export type PhonemeId =
  | 's' | 'a' | 't' | 'p' | 'i' | 'n'
  | 'm' | 'd' | 'g' | 'o' | 'k'
  | 'e' | 'u' | 'r' | 'h' | 'b' | 'f'
  | 'l' | 'j' | 'v' | 'w' | 'ks' | 'y'
  | 'z' | 'kw'

/** One letter in teaching order and the sound it makes. */
export interface LetterSound {
  letter: string
  phoneme: PhonemeId
}

/** Letter-stage picture: any word, filed under one phoneme. */
export interface Picture {
  word: string
  emoji: string
  phoneme: PhonemeId
}

/** Blending-stage word: decodable with single-letter sounds. */
export interface Word {
  text: string
  emoji: string
}

export type Relation = 'in' | 'on' | 'under' | 'next to'
export const RELATIONS: readonly Relation[] = ['in', 'on', 'under', 'next to']

/** Sentence-stage item: "<article> <animal> is <relation> <article> <thing>". */
export interface Sentence {
  id: string
  article: 'the' | 'a'
  animal: string
  relation: Relation
  thing: string
}

/** Per-child progress, persisted under st_read_progress. */
export interface ReadProgress {
  stage: Stage
  /** Groups unlocked in the current stage, ≥ 1. */
  unlocked: number
  /** itemId → ids of rounds where the item was right on the first try (max 3 kept). */
  firstTry: Record<string, string[]>
}

/** One finished request in a round. */
export interface RequestResult {
  itemId: string
  firstTry: boolean
}
```

- [ ] **Step 4: Write the letter order**

```ts
// src/lib/read/content/letters.ts
import type { LetterSound, PhonemeId } from '../types'

/**
 * Teaching order (Letters and Sounds, phases 2–3). To match a school's program, reorder
 * this list — groups, unlocks and word groups all derive from it.
 */
export const LETTER_ORDER: readonly LetterSound[] = [
  { letter: 's', phoneme: 's' },
  { letter: 'a', phoneme: 'a' },
  { letter: 't', phoneme: 't' },
  { letter: 'p', phoneme: 'p' },
  { letter: 'i', phoneme: 'i' },
  { letter: 'n', phoneme: 'n' },
  { letter: 'm', phoneme: 'm' },
  { letter: 'd', phoneme: 'd' },
  { letter: 'g', phoneme: 'g' },
  { letter: 'o', phoneme: 'o' },
  { letter: 'c', phoneme: 'k' },
  { letter: 'k', phoneme: 'k' },
  { letter: 'e', phoneme: 'e' },
  { letter: 'u', phoneme: 'u' },
  { letter: 'r', phoneme: 'r' },
  { letter: 'h', phoneme: 'h' },
  { letter: 'b', phoneme: 'b' },
  { letter: 'f', phoneme: 'f' },
  { letter: 'l', phoneme: 'l' },
  { letter: 'j', phoneme: 'j' },
  { letter: 'v', phoneme: 'v' },
  { letter: 'w', phoneme: 'w' },
  { letter: 'x', phoneme: 'ks' },
  { letter: 'y', phoneme: 'y' },
  { letter: 'z', phoneme: 'z' },
  { letter: 'q', phoneme: 'kw' },
]

/** Letters unlock this many at a time. */
export const GROUP_SIZE = 6

/** The 25 distinct phonemes in first-taught order (c and k share /k/). */
export const PHONEMES: readonly PhonemeId[] = [...new Set(LETTER_ORDER.map((l) => l.phoneme))]

export function phonemeOf(letter: string): PhonemeId {
  const found = LETTER_ORDER.find((l) => l.letter === letter)
  if (!found) throw new Error(`No sound for letter "${letter}"`)
  return found.phoneme
}

export function letterItemId(letter: string): string {
  return `letter-${letter}`
}

export function letterForItem(itemId: string): LetterSound {
  const found = LETTER_ORDER.find((l) => letterItemId(l.letter) === itemId)
  if (!found) throw new Error(`Unknown letter item "${itemId}"`)
  return found
}
```

- [ ] **Step 5: Run the test to see it pass**

Run: `npx vitest run src/lib/read/content/letters.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 6: Commit**

```bash
git add src/lib/read/types.ts src/lib/read/content/letters.ts src/lib/read/content/letters.test.ts
git commit -m "feat(read): domain types and letter teaching order"
```

---

### Task 2: Shared AudioContext and the clip player

**Files:**
- Modify: `src/lib/audio.ts` (rename `getCtx` → exported `getAudioContext`)
- Create: `src/lib/clips.ts`
- Test: `src/lib/clips.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/clips.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('clips without Web Audio (jsdom)', () => {
  it('playClip resolves without throwing', async () => {
    const { playClip } = await import('./clips')
    await expect(playClip('s')).resolves.toBeUndefined()
  })

  it('playSequence still steps through every clip, so the visual hint works when muted', async () => {
    vi.useFakeTimers()
    const { playSequence } = await import('./clips')
    const steps: number[] = []
    const done = playSequence(['p', 'i', 'g'], 250, (i) => steps.push(i))
    await vi.runAllTimersAsync()
    await done
    expect(steps).toEqual([0, 1, 2])
    vi.useRealTimers()
  })
})

describe('clips with Web Audio', () => {
  // Just the parts of Web Audio that clips.ts touches.
  class FakeContext {
    state = 'running'
    destination = {}
    resume = vi.fn()
    decodeAudioData = vi.fn(async () => ({ duration: 0.2 }) as unknown as AudioBuffer)
    createBufferSource() {
      const source = {
        buffer: null as AudioBuffer | null,
        onended: null as null | (() => void),
        connect: vi.fn(),
        start: vi.fn(() => queueMicrotask(() => source.onended?.())),
      }
      return source
    }
  }

  beforeEach(() => {
    vi.resetModules() // fresh audio.ts: its AudioContext and CBSound.enabled are module state
    vi.stubGlobal('AudioContext', FakeContext)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) })),
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('fetches each clip once, then plays it from the cache', async () => {
    const { playClip } = await import('./clips')
    await playClip('s')
    await playClip('s')
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith('/sounds/phonics/s.mp3')
  })

  it('stays silent when the sound toggle is off', async () => {
    const { playClip } = await import('./clips')
    const { CBSound } = await import('./audio')
    CBSound.enabled = false
    await playClip('s')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('treats a missing clip as silence, not an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) })))
    const { playClip } = await import('./clips')
    await expect(playClip('zz')).resolves.toBeUndefined()
  })
})
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run src/lib/clips.test.ts`
Expected: FAIL — `Failed to resolve import "./clips"`.

- [ ] **Step 3: Export the shared AudioContext from `audio.ts`**

In `src/lib/audio.ts`, replace

```ts
function getCtx(): AudioContext | null {
```

with

```ts
/** The app's one AudioContext — shared with clips.ts so iOS has a single context to unlock. */
export function getAudioContext(): AudioContext | null {
```

and inside `CBSound.play`, replace `const ac = getCtx()` with `const ac = getAudioContext()`.

Run: `grep -n "getCtx" src/lib/audio.ts`
Expected: no output.

- [ ] **Step 4: Write the clip player**

```ts
// src/lib/clips.ts
// Phonics clip player: decoded mp3s on the shared Web Audio context (see audio.ts).
// Clips live at public/sounds/phonics/<phoneme>.mp3 (spec: Read & Feed, "Audio").
// Behind the same sound toggle as CBSound. Safe no-op without Web Audio (jsdom).
import { CBSound, getAudioContext } from './audio'

export const CLIP_BASE = '/sounds/phonics'

const buffers = new Map<string, AudioBuffer>()
const loading = new Map<string, Promise<AudioBuffer | null>>()

function load(id: string): Promise<AudioBuffer | null> {
  const cached = buffers.get(id)
  if (cached) return Promise.resolve(cached)
  const inFlight = loading.get(id)
  if (inFlight) return inFlight
  const ac = getAudioContext()
  if (!ac) return Promise.resolve(null)
  const pending = fetch(`${CLIP_BASE}/${id}.mp3`)
    .then((res) => {
      if (!res.ok) throw new Error(`clip ${id}: HTTP ${res.status}`)
      return res.arrayBuffer()
    })
    .then((data) => ac.decodeAudioData(data))
    .then((buffer) => {
      buffers.set(id, buffer)
      return buffer
    })
    .catch(() => null) // a missing or broken clip plays as silence
    .finally(() => loading.delete(id))
  loading.set(id, pending)
  return pending
}

/** Warm the cache so the first tap doesn't wait on the network. */
export function preloadClips(ids: readonly string[]): void {
  for (const id of ids) void load(id)
}

/** Resume the shared context. Call from a tap handler: iOS only unlocks audio inside a gesture. */
export function unlockAudio(): void {
  getAudioContext()
}

/** Plays one clip; resolves when it ends (immediately if muted, missing or unsupported). */
export async function playClip(id: string): Promise<void> {
  if (!CBSound.enabled) return
  const ac = getAudioContext()
  if (!ac) return
  const buffer = await load(id)
  if (!buffer) return
  await new Promise<void>((resolve) => {
    const source = ac.createBufferSource()
    source.buffer = buffer
    source.connect(ac.destination)
    source.onended = () => resolve()
    source.start()
  })
}

/**
 * Plays clips one after another with a gap, calling onStep(i) as clip i starts, so the
 * sounding-out hint can light tile i in step. Steps fire even when muted.
 */
export async function playSequence(ids: readonly string[], gapMs = 250, onStep?: (i: number) => void): Promise<void> {
  for (let i = 0; i < ids.length; i++) {
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, gapMs))
    onStep?.(i)
    await playClip(ids[i])
  }
}
```

- [ ] **Step 5: Run the tests to see them pass**

Run: `npx vitest run src/lib/clips.test.ts src/lib/audio.test.ts`
Expected: PASS (5 new tests; existing audio tests still pass).

- [ ] **Step 6: Commit**

```bash
git add src/lib/audio.ts src/lib/clips.ts src/lib/clips.test.ts
git commit -m "feat(read): phonics clip player on the shared AudioContext"
```

---

### Task 3: Phonics generation tooling

**Files:**
- Create: `scripts/phonics/sounds.json`
- Create: `scripts/phonics/lib.mjs`
- Test: `scripts/phonics/lib.test.mjs` (Vitest collects it; no new npm script)
- Create: `scripts/phonics/generate.mjs`
- Modify: `src/lib/read/content/letters.test.ts` (every phoneme has a generation entry)

- [ ] **Step 1: Write the generation data**

```json
[
  { "id": "s", "letter": "s", "class": "long", "strategy": "isolated", "input": "sssss", "exampleWord": "sun" },
  { "id": "a", "letter": "a", "class": "vowel", "strategy": "word-onset", "input": "apple", "exampleWord": "apple", "trimMs": 220 },
  { "id": "t", "letter": "t", "class": "short", "strategy": "isolated", "input": "tuh", "exampleWord": "tent" },
  { "id": "p", "letter": "p", "class": "short", "strategy": "isolated", "input": "puh", "exampleWord": "pig" },
  { "id": "i", "letter": "i", "class": "vowel", "strategy": "word-onset", "input": "it", "exampleWord": "insect", "trimMs": 180 },
  { "id": "n", "letter": "n", "class": "long", "strategy": "isolated", "input": "nnnnn", "exampleWord": "nose" },
  { "id": "m", "letter": "m", "class": "long", "strategy": "isolated", "input": "mmmmm", "exampleWord": "moon" },
  { "id": "d", "letter": "d", "class": "short", "strategy": "isolated", "input": "duh", "exampleWord": "dog" },
  { "id": "g", "letter": "g", "class": "short", "strategy": "isolated", "input": "guh", "exampleWord": "goat" },
  { "id": "o", "letter": "o", "class": "vowel", "strategy": "word-onset", "input": "octopus", "exampleWord": "octopus", "trimMs": 220 },
  { "id": "k", "letter": "c", "class": "short", "strategy": "isolated", "input": "kuh", "exampleWord": "cat" },
  { "id": "e", "letter": "e", "class": "vowel", "strategy": "word-onset", "input": "egg", "exampleWord": "egg", "trimMs": 200 },
  { "id": "u", "letter": "u", "class": "vowel", "strategy": "word-onset", "input": "up", "exampleWord": "umbrella", "trimMs": 180 },
  { "id": "r", "letter": "r", "class": "long", "strategy": "isolated", "input": "rrrrr", "exampleWord": "rocket" },
  { "id": "h", "letter": "h", "class": "short", "strategy": "isolated", "input": "huh", "exampleWord": "hat" },
  { "id": "b", "letter": "b", "class": "short", "strategy": "isolated", "input": "buh", "exampleWord": "bus" },
  { "id": "f", "letter": "f", "class": "long", "strategy": "isolated", "input": "fffff", "exampleWord": "fish" },
  { "id": "l", "letter": "l", "class": "long", "strategy": "isolated", "input": "lllll", "exampleWord": "lion" },
  { "id": "j", "letter": "j", "class": "short", "strategy": "isolated", "input": "juh", "exampleWord": "juice" },
  { "id": "v", "letter": "v", "class": "long", "strategy": "isolated", "input": "vvvvv", "exampleWord": "van" },
  { "id": "w", "letter": "w", "class": "short", "strategy": "isolated", "input": "wuh", "exampleWord": "web" },
  { "id": "ks", "letter": "x", "class": "long", "strategy": "word-offset", "input": "box", "exampleWord": "box", "trimMs": 260 },
  { "id": "y", "letter": "y", "class": "short", "strategy": "isolated", "input": "yuh", "exampleWord": "yo-yo" },
  { "id": "z", "letter": "z", "class": "long", "strategy": "isolated", "input": "zzzzz", "exampleWord": "zebra" },
  { "id": "kw", "letter": "q", "class": "short", "strategy": "isolated", "input": "kwuh", "exampleWord": "queen", "trimMs": 220 }
]
```

Save as `scripts/phonics/sounds.json`. Short sounds are generated with a trailing "uh" on purpose: the trim (Step 4) cuts it off after 150 ms, which is the whole trick for b, d, g, k, p, t.

- [ ] **Step 2: Write the failing tests**

```js
// scripts/phonics/lib.test.mjs — runs under Vitest (`npm test`).
import { describe, expect, it } from 'vitest'
import sounds from './sounds.json'
import { CLASS_TRIM_MS, manifestEntry, parseArgs, peakGainDb, shapeFilter, trimMsFor } from './lib.mjs'

describe('phonics generation helpers', () => {
  it('defines all 25 phonemes once, each with a known class and strategy', () => {
    expect(sounds).toHaveLength(25)
    expect(new Set(sounds.map((s) => s.id)).size).toBe(25)
    for (const s of sounds) {
      expect(Object.keys(CLASS_TRIM_MS)).toContain(s.class)
      expect(['isolated', 'word-onset', 'word-offset']).toContain(s.strategy)
      expect(s.input.length).toBeGreaterThan(0)
    }
  })

  it('cuts short sounds to 150 ms so the "uh" tail goes', () => {
    const b = sounds.find((s) => s.id === 'b')
    expect(trimMsFor(b)).toBe(150)
    expect(shapeFilter(b)).toContain('atrim=0:0.15')
    expect(shapeFilter(b)).toContain('afade=t=out:st=0.130:d=0.02')
  })

  it('lets a sound override its class trim', () => {
    expect(trimMsFor({ class: 'vowel', trimMs: 220 })).toBe(220)
  })

  it('keeps the end of the word for word-offset sounds (x from "box")', () => {
    const filter = shapeFilter(sounds.find((s) => s.id === 'ks'))
    expect(filter.startsWith('areverse,')).toBe(true)
    expect(filter.split('areverse')).toHaveLength(3) // reversed, then reversed back
  })

  it('computes the gain that peaks a clip at -1 dBFS', () => {
    expect(peakGainDb('[Parsed_volumedetect_0 @ 0x1] max_volume: -7.5 dB')).toBeCloseTo(6.5)
    expect(() => peakGainDb('nothing here')).toThrow(/max_volume/)
  })

  it('parses --only, --model and --voice', () => {
    expect(parseArgs(['--only', 'b,d,g'])).toEqual({ only: ['b', 'd', 'g'], model: 'gpt-4o-mini-tts', voice: 'coral' })
    expect(parseArgs(['--model', 'm', '--voice', 'v'])).toEqual({ only: null, model: 'm', voice: 'v' })
    expect(parseArgs(['--all'])).toEqual({ only: null, model: 'gpt-4o-mini-tts', voice: 'coral' })
    expect(() => parseArgs(['--nope'])).toThrow(/Unknown argument/)
    expect(() => parseArgs(['--only'])).toThrow(/needs a value/)
  })

  it('records where each clip came from', () => {
    const s = sounds.find((x) => x.id === 's')
    expect(manifestEntry(s, { model: 'm', voice: 'v', now: '2026-10-07T00:00:00.000Z' })).toEqual({
      id: 's',
      letter: 's',
      exampleWord: 'sun',
      source: 'ai',
      provider: 'openai',
      model: 'm',
      voice: 'v',
      generatedAt: '2026-10-07T00:00:00.000Z',
    })
  })
})
```

- [ ] **Step 3: Run it to see it fail**

Run: `npx vitest run scripts/phonics/lib.test.mjs`
Expected: FAIL — `Failed to resolve import "./lib.mjs"`.

- [ ] **Step 4: Write the helpers**

```js
// scripts/phonics/lib.mjs
// Pure helpers for generate.mjs. Tested by lib.test.mjs (Vitest).

/** Longest a clip may run, by class. A sound's own trimMs wins. */
export const CLASS_TRIM_MS = { short: 150, long: 700, vowel: 400 }

const FADE_S = 0.02

export const INSTRUCTIONS =
  'Australian English. You are a primary school teacher modelling phonics sounds for a young child. ' +
  'Say exactly the text given, clearly and on its own, with no extra words and no letter names.'

export function trimMsFor(sound) {
  return sound.trimMs ?? CLASS_TRIM_MS[sound.class]
}

/** ffmpeg -af chain that cuts a voice take down to just the target sound. */
export function shapeFilter(sound) {
  const t = trimMsFor(sound) / 1000
  const stripLead = 'silenceremove=start_periods=1:start_threshold=-45dB'
  if (sound.strategy === 'word-offset') {
    // Reverse, drop the (now leading) trailing silence, keep t seconds, reverse back.
    return ['areverse', stripLead, `atrim=0:${t}`, 'asetpts=PTS-STARTPTS', 'areverse', `afade=t=in:d=${FADE_S}`].join(',')
  }
  return [stripLead, `atrim=0:${t}`, 'asetpts=PTS-STARTPTS', `afade=t=out:st=${(t - FADE_S).toFixed(3)}:d=${FADE_S}`].join(',')
}

/** Gain in dB that brings a clip's peak to -1 dBFS, from `-af volumedetect` output. */
export function peakGainDb(volumedetectOutput) {
  const match = /max_volume:\s*(-?[\d.]+) dB/.exec(volumedetectOutput)
  if (!match) throw new Error('volumedetect: no max_volume in output')
  return -1 - Number(match[1])
}

export function parseArgs(argv) {
  const opts = { only: null, model: 'gpt-4o-mini-tts', voice: 'coral' }
  const value = (i, flag) => {
    const v = argv[i]
    if (!v || v.startsWith('--')) throw new Error(`${flag} needs a value`)
    return v
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--only') opts.only = value(++i, arg).split(',').map((s) => s.trim()).filter(Boolean)
    else if (arg === '--model') opts.model = value(++i, arg)
    else if (arg === '--voice') opts.voice = value(++i, arg)
    else if (arg === '--all') opts.only = null
    else throw new Error(`Unknown argument: ${arg}`)
  }
  return opts
}

export function manifestEntry(sound, { model, voice, now }) {
  return {
    id: sound.id,
    letter: sound.letter,
    exampleWord: sound.exampleWord,
    source: 'ai',
    provider: 'openai',
    model,
    voice,
    generatedAt: now,
  }
}
```

- [ ] **Step 5: Run it to see it pass**

Run: `npx vitest run scripts/phonics/lib.test.mjs`
Expected: PASS (7 tests).

- [ ] **Step 6: Write the generator**

```js
// scripts/phonics/generate.mjs
// Generates Read & Feed phonics clips (public/sounds/phonics/<id>.mp3) with an AI voice.
// Dev-only: never runs in CI or in the app. Spec: docs/superpowers/specs/2026-10-07-read-and-feed-design.md
//
//   OPENAI_API_KEY=... node scripts/phonics/generate.mjs --only b,d,g,k,p,t   # the spike
//   OPENAI_API_KEY=... node scripts/phonics/generate.mjs --all                # every clip
//   options: --model <name> (default gpt-4o-mini-tts) · --voice <name> (default coral)
//
// Needs ffmpeg on PATH. To replace a clip with a recording, drop <id>.mp3 into
// public/sounds/phonics/ and set that manifest entry's "source" to "recorded" — the
// generator then skips it.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUCTIONS, manifestEntry, parseArgs, peakGainDb, shapeFilter } from './lib.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const outDir = join(here, '..', '..', 'public', 'sounds', 'phonics')
const manifestPath = join(outDir, 'manifest.json')

function ffmpeg(args, what) {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8' })
  if (run.status !== 0) throw new Error(`ffmpeg failed (${what}):\n${run.stderr}`)
  return run.stderr // ffmpeg reports on stderr
}

const opts = parseArgs(process.argv.slice(2))
const key = process.env.OPENAI_API_KEY
if (!key) {
  console.error('OPENAI_API_KEY is not set. It is only needed while generating; never commit it.')
  process.exit(1)
}

const sounds = JSON.parse(readFileSync(join(here, 'sounds.json'), 'utf8'))
if (opts.only) {
  const unknown = opts.only.filter((id) => !sounds.some((s) => s.id === id))
  if (unknown.length) throw new Error(`Unknown phoneme ids: ${unknown.join(', ')}`)
}
const selected = opts.only ? sounds.filter((s) => opts.only.includes(s.id)) : sounds

mkdirSync(outDir, { recursive: true })
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {}
const tmp = mkdtempSync(join(tmpdir(), 'phonics-'))

try {
  for (const sound of selected) {
    if (manifest[sound.id]?.source === 'recorded') {
      console.log(`skip ${sound.id}: recorded clip`)
      continue
    }
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: opts.model,
        voice: opts.voice,
        input: sound.input,
        instructions: INSTRUCTIONS,
        response_format: 'wav',
      }),
    })
    if (!res.ok) throw new Error(`speech ${sound.id}: HTTP ${res.status} ${await res.text()}`)
    const raw = join(tmp, `${sound.id}-raw.wav`)
    const shaped = join(tmp, `${sound.id}-shaped.wav`)
    writeFileSync(raw, Buffer.from(await res.arrayBuffer()))
    ffmpeg(['-i', raw, '-af', shapeFilter(sound), '-ac', '1', '-ar', '24000', shaped], `shape ${sound.id}`)
    const gain = peakGainDb(ffmpeg(['-i', shaped, '-af', 'volumedetect', '-f', 'null', '-'], `measure ${sound.id}`))
    ffmpeg(
      ['-i', shaped, '-af', `volume=${gain.toFixed(2)}dB`, '-codec:a', 'libmp3lame', '-b:a', '64k', join(outDir, `${sound.id}.mp3`)],
      `encode ${sound.id}`,
    )
    manifest[sound.id] = manifestEntry(sound, { model: opts.model, voice: opts.voice, now: new Date().toISOString() })
    console.log(`ok ${sound.id} ("${sound.input}")`)
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
  const ordered = Object.fromEntries(sounds.filter((s) => manifest[s.id]).map((s) => [s.id, manifest[s.id]]))
  writeFileSync(manifestPath, JSON.stringify(ordered, null, 2) + '\n')
}
```

- [ ] **Step 7: Check the generator fails safely without a key**

Run: `env -u OPENAI_API_KEY node scripts/phonics/generate.mjs --only b; echo "exit=$?"`
Expected: `OPENAI_API_KEY is not set...` and `exit=1`; no files created under `public/sounds/`.

- [ ] **Step 8: Tie the app's phonemes to the generator data**

Append to `src/lib/read/content/letters.test.ts`:

```ts
import sounds from '../../../../scripts/phonics/sounds.json'

describe('generation data', () => {
  it('has exactly one entry per phoneme the app plays', () => {
    expect(sounds.map((s) => s.id).sort()).toEqual([...PHONEMES].sort())
  })
})
```

Move the new `import` line up to sit with the other imports at the top of the file.

Run: `npx vitest run src/lib/read/content/letters.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 9: Commit**

```bash
git add scripts/phonics src/lib/read/content/letters.test.ts
git commit -m "feat(read): dev-only phonics clip generator (OpenAI speech + ffmpeg trims)"
```

---

### Task 4: Andika font and the `/sounds` audition page

**Files:**
- Modify: `index.html` (font link)
- Modify: `src/styles/global.css` (`--font-reading` token)
- Create: `src/features/read/SoundsPage.tsx`
- Test: `src/features/read/SoundsPage.test.tsx`
- Modify: `src/App.tsx` (dev route `sounds`)

- [ ] **Step 1: Add Andika to the Google Fonts link**

In `index.html`, replace

```html
      href="https://fonts.googleapis.com/css2?family=Bangers&family=Comic+Neue:ital,wght@0,400;0,700;1,400;1,700&display=swap"
```

with

```html
      href="https://fonts.googleapis.com/css2?family=Andika:wght@400;700&family=Bangers&family=Comic+Neue:ital,wght@0,400;0,700;1,400;1,700&display=swap"
```

- [ ] **Step 2: Add the font token**

In `src/styles/global.css`, directly under the line `  --font-body: 'Comic Neue', 'Comic Sans MS', cursive;` add:

```css
  /* Read & Feed letters: single-storey a and g, designed for beginning readers. */
  --font-reading: 'Andika', 'Comic Neue', system-ui, sans-serif;
```

This gives Tailwind a `font-reading` utility.

- [ ] **Step 3: Write the failing test**

```tsx
// src/features/read/SoundsPage.test.tsx
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SoundsPage } from './SoundsPage'
import { playClip } from '../../lib/clips'

vi.mock('../../lib/clips', () => ({
  CLIP_BASE: '/sounds/phonics',
  playClip: vi.fn(async () => {}),
  unlockAudio: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(playClip).mockClear()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      json: async () => ({ k: { id: 'k', letter: 'c', exampleWord: 'cat', source: 'ai', voice: 'coral' } }),
    })),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('SoundsPage', () => {
  it('lists all 26 letters and shows where a clip came from', async () => {
    render(<SoundsPage />)
    expect(screen.getAllByRole('button', { name: /^Play / })).toHaveLength(26)
    // c and k share the /k/ clip, so both rows show its manifest entry.
    await waitFor(() => expect(screen.getAllByText(/cat · ai · coral/)).toHaveLength(2))
  })

  it("plays a letter's phoneme clip", async () => {
    const user = userEvent.setup()
    render(<SoundsPage />)
    await user.click(screen.getByRole('button', { name: 'Play x' }))
    expect(playClip).toHaveBeenCalledWith('ks')
  })

  it('says so when there are no clips yet', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })))
    render(<SoundsPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/No clips yet/)
  })
})
```

- [ ] **Step 4: Run it to see it fail**

Run: `npx vitest run src/features/read/SoundsPage.test.tsx`
Expected: FAIL — `Failed to resolve import "./SoundsPage"`.

- [ ] **Step 5: Write the page**

```tsx
// src/features/read/SoundsPage.tsx
import { useEffect, useState } from 'react'
import { MC, mcPanel } from '../../design-system'
import { LETTER_ORDER } from '../../lib/read/content/letters'
import { CLIP_BASE, playClip, unlockAudio } from '../../lib/clips'

interface ManifestEntry {
  id: string
  letter: string
  exampleWord: string
  source: 'ai' | 'recorded'
  provider?: string
  model?: string
  voice?: string
  generatedAt?: string
}

/** Dev/QA tool, out of the nav like /sprites: hear every phonics clip and where it came from. */
export function SoundsPage() {
  const [manifest, setManifest] = useState<Record<string, ManifestEntry> | null>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    let alive = true
    fetch(`${CLIP_BASE}/manifest.json`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: Record<string, ManifestEntry>) => {
        if (alive) setManifest(data)
      })
      .catch(() => {
        if (alive) setMissing(true)
      })
    return () => {
      alive = false
    }
  }, [])

  function play(phoneme: string) {
    unlockAudio()
    void playClip(phoneme)
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 font-display text-2xl text-mc-ink">PHONICS SOUNDS</h1>
      <p className="mb-4 font-body text-sm text-mc-mute">
        Tap a letter to hear its clip. Listen for a clean sound with no "uh" after it.
      </p>
      {missing && (
        <p role="alert" className="mb-4 font-body text-sm font-bold text-mc-ink">
          No clips yet. Run scripts/phonics/generate.mjs.
        </p>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {LETTER_ORDER.map(({ letter, phoneme }) => {
          const entry = manifest?.[phoneme]
          return (
            <li key={letter} className="flex items-center gap-3" style={mcPanel({ padding: 12 })}>
              <button
                type="button"
                onClick={() => play(phoneme)}
                aria-label={`Play ${letter}`}
                className="flex h-16 w-16 shrink-0 items-center justify-center font-reading text-4xl text-mc-ink"
                style={{ background: MC.warm, borderRadius: 12 }}
              >
                {letter}
              </button>
              <span className="font-body text-xs text-mc-ink">
                /{phoneme}/ · {entry ? `${entry.exampleWord} · ${entry.source}${entry.voice ? ` · ${entry.voice}` : ''}` : 'no clip'}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
```

- [ ] **Step 6: Run it to see it pass**

Run: `npx vitest run src/features/read/SoundsPage.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 7: Add the dev route**

In `src/App.tsx`, add the import after the `SpriteGalleryPage` import:

```tsx
import { SoundsPage } from './features/read/SoundsPage'
```

and after the `sprites` route add:

```tsx
            // Phonics clip audition page — dev tool, stays out of the nav.
            { path: 'sounds', element: <SoundsPage /> },
```

Run: `npm run typecheck`
Expected: exit 0.

- [ ] **Step 8: Commit**

```bash
git add index.html src/styles/global.css src/features/read/SoundsPage.tsx src/features/read/SoundsPage.test.tsx src/App.tsx
git commit -m "feat(read): Andika reading font and /sounds clip audition page"
```

---

### Task 5: Spike — generate the six hardest sounds (needs `OPENAI_API_KEY`)

**Files:**
- Create: `public/sounds/phonics/{b,d,g,k,p,t}.mp3`, `public/sounds/phonics/manifest.json`

If `OPENAI_API_KEY` is not set, skip this task, note "spike blocked on key" for the final report, and carry on with Task 6. Nothing in Tasks 6–15 depends on it.

- [ ] **Step 1: Generate**

Run: `node scripts/phonics/generate.mjs --only b,d,g,k,p,t`
Expected: six `ok <id>` lines, exit 0.

- [ ] **Step 2: Check the files and their length**

Run: `for f in public/sounds/phonics/*.mp3; do printf "%s " "$f"; ffprobe -v error -show_entries format=duration -of csv=p=0 "$f"; done`
Expected: six files, each ≤ 0.2 s (150 ms of sound plus mp3 encoder padding). Longer means the trim didn't apply — check `shapeFilter`.

Run: `node -e 'const m=require("./public/sounds/phonics/manifest.json");console.log(Object.keys(m).join(" "))'`
Expected: `t p d g k b` (the manifest follows `sounds.json` order, not the `--only` order).

- [ ] **Step 3: Commit**

```bash
git add public/sounds/phonics
git commit -m "feat(read): spike clips for b d g k p t"
```

- [ ] **Step 4: Ask Leon to listen (in chat, not in a file)**

Report in your final message: "Open `/sounds` (`npm run dev`, then http://localhost:5173/sounds) and tap b, d, g, k, p, t — about two minutes. Do they sound like clean sounds, or like 'buh, duh, guh'?" Do not wait for the answer; carry on with Task 6. If he says they're poor, the fixes are: try `--voice` alternatives, shorten `trimMs` for those ids, or have him record the six as drop-ins (see the `generate.mjs` header).

---

### Task 6: Content — pictures, words, sentences

**Files:**
- Create: `src/lib/read/content/pictures.ts`
- Create: `src/lib/read/content/words.ts`
- Create: `src/lib/read/content/sentences.ts`
- Test: `src/lib/read/content/content.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/read/content/content.test.ts
import { describe, expect, it } from 'vitest'
import { LETTER_ORDER, phonemeOf } from './letters'
import { PICTURES } from './pictures'
import { WORDS, wordForItem, wordItemId } from './words'
import { ANIMALS, SENTENCES, THINGS, sentenceForItem, sentenceItemId, sentenceText } from './sentences'
import { RELATIONS } from '../types'

// Letter teams a blending word must not contain: every letter must make its own taught sound.
const DIGRAPHS = [
  'sh', 'ch', 'th', 'ck', 'ng', 'qu', 'wh', 'ph', 'ee', 'oo', 'ai', 'oa', 'ay', 'ie', 'ue',
  'er', 'ar', 'or', 'ur', 'ir', 'ow', 'ou', 'oi', 'oy', 'aw', 'ew', 'll', 'ss', 'ff', 'zz',
]
const TAUGHT = new Set(LETTER_ORDER.map((l) => l.letter))

describe('Read & Feed content', () => {
  it('gives every letter at least 2 pictures spelled with it (x: words containing it)', () => {
    for (const { letter, phoneme } of LETTER_ORDER) {
      const own = PICTURES.filter(
        (p) => p.phoneme === phoneme && (letter === 'x' ? p.word.includes('x') : p.word.startsWith(letter)),
      )
      expect(own.length, `pictures for ${letter}`).toBeGreaterThanOrEqual(2)
    }
  })

  it('files every picture under the sound it starts with (/ks/: the sound it contains)', () => {
    for (const p of PICTURES) {
      if (p.phoneme === 'ks') expect(p.word).toContain('x')
      else expect(phonemeOf(p.word[0]), p.word).toBe(p.phoneme)
    }
  })

  it('has at least 50 decodable words built from single-letter sounds', () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(50)
    for (const w of WORDS) {
      for (const ch of w.text) expect(TAUGHT.has(ch), `${w.text}: ${ch}`).toBe(true)
      for (const d of DIGRAPHS) expect(w.text.includes(d), `${w.text} contains ${d}`).toBe(false)
    }
  })

  it('maps each emoji to exactly one word and each word to one emoji, across all content', () => {
    const wordsByEmoji = new Map<string, Set<string>>()
    const emojiByWord = new Map<string, Set<string>>()
    const all = [...PICTURES, ...WORDS.map((w) => ({ word: w.text, emoji: w.emoji }))]
    for (const { word, emoji } of all) {
      wordsByEmoji.set(emoji, (wordsByEmoji.get(emoji) ?? new Set()).add(word))
      emojiByWord.set(word, (emojiByWord.get(word) ?? new Set()).add(emoji))
    }
    for (const [emoji, words] of wordsByEmoji) expect([...words], emoji).toHaveLength(1)
    for (const [word, emojis] of emojiByWord) expect([...emojis], word).toHaveLength(1)
  })

  it('has no duplicate words or pictures', () => {
    expect(new Set(WORDS.map((w) => w.text)).size).toBe(WORDS.length)
    expect(new Set(PICTURES.map((p) => p.word)).size).toBe(PICTURES.length)
  })

  it('has exactly 18 distinct sentences built from known animals, things and positions', () => {
    expect(SENTENCES).toHaveLength(18)
    expect(new Set(SENTENCES.map((s) => s.id)).size).toBe(18)
    const words = new Set(WORDS.map((w) => w.text))
    for (const s of SENTENCES) {
      expect(ANIMALS).toContain(s.animal)
      expect(THINGS).toContain(s.thing)
      expect(RELATIONS).toContain(s.relation)
    }
    // Scenes are drawn with the word list's emoji, so every animal and thing must be a word.
    for (const name of [...ANIMALS, ...THINGS]) expect(words.has(name), name).toBe(true)
    expect(new Set(SENTENCES.map((s) => `${s.animal}|${s.relation}|${s.thing}`)).size).toBe(18)
  })

  it('reads sentences naturally', () => {
    expect(sentenceText(SENTENCES[0])).toBe('the cat is in the box')
    expect(sentenceText(SENTENCES[15])).toBe('a dog is next to a bus')
  })

  it('maps word and sentence item ids both ways', () => {
    expect(wordForItem(wordItemId('cat')).emoji).toBe('🐱')
    expect(sentenceForItem(sentenceItemId(SENTENCES[0]))).toBe(SENTENCES[0])
    expect(() => wordForItem('word-zzz')).toThrow(/Unknown word item/)
    expect(() => sentenceForItem('sentence-x')).toThrow(/Unknown sentence item/)
  })
})
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run src/lib/read/content/content.test.ts`
Expected: FAIL — `Failed to resolve import "./pictures"`.

- [ ] **Step 3: Write the pictures**

```ts
// src/lib/read/content/pictures.ts
import type { Picture } from '../types'

/**
 * Letter-stage pictures, filed under the sound a child should hear. Every word starts with
 * its letter's taught sound, except /ks/ (x), whose words contain it. Emoji ≤ 13.0 (iOS 14.2+);
 * species emoji (🐺 🐯 🔥 💧 🌱 ⚡) are avoided so a picture never looks like a companion.
 */
export const PICTURES: readonly Picture[] = [
  { word: 'sun', emoji: '☀️', phoneme: 's' },
  { word: 'snake', emoji: '🐍', phoneme: 's' },
  { word: 'sock', emoji: '🧦', phoneme: 's' },
  { word: 'star', emoji: '⭐', phoneme: 's' },
  { word: 'ant', emoji: '🐜', phoneme: 'a' },
  { word: 'apple', emoji: '🍎', phoneme: 'a' },
  { word: 'astronaut', emoji: '🧑‍🚀', phoneme: 'a' },
  { word: 'alligator', emoji: '🐊', phoneme: 'a' },
  { word: 'tent', emoji: '⛺', phoneme: 't' },
  { word: 'tomato', emoji: '🍅', phoneme: 't' },
  { word: 'ten', emoji: '🔟', phoneme: 't' },
  { word: 'tooth', emoji: '🦷', phoneme: 't' },
  { word: 'pig', emoji: '🐷', phoneme: 'p' },
  { word: 'penguin', emoji: '🐧', phoneme: 'p' },
  { word: 'pizza', emoji: '🍕', phoneme: 'p' },
  { word: 'panda', emoji: '🐼', phoneme: 'p' },
  { word: 'iguana', emoji: '🦎', phoneme: 'i' },
  { word: 'insect', emoji: '🦗', phoneme: 'i' },
  { word: 'nose', emoji: '👃', phoneme: 'n' },
  { word: 'nine', emoji: '9️⃣', phoneme: 'n' },
  { word: 'nut', emoji: '🥜', phoneme: 'n' },
  { word: 'net', emoji: '🥅', phoneme: 'n' },
  { word: 'moon', emoji: '🌙', phoneme: 'm' },
  { word: 'mouse', emoji: '🐭', phoneme: 'm' },
  { word: 'monkey', emoji: '🐒', phoneme: 'm' },
  { word: 'map', emoji: '🗺️', phoneme: 'm' },
  { word: 'dog', emoji: '🐶', phoneme: 'd' },
  { word: 'duck', emoji: '🦆', phoneme: 'd' },
  { word: 'drum', emoji: '🥁', phoneme: 'd' },
  { word: 'dinosaur', emoji: '🦕', phoneme: 'd' },
  { word: 'goat', emoji: '🐐', phoneme: 'g' },
  { word: 'gift', emoji: '🎁', phoneme: 'g' },
  { word: 'guitar', emoji: '🎸', phoneme: 'g' },
  { word: 'grapes', emoji: '🍇', phoneme: 'g' },
  { word: 'octopus', emoji: '🐙', phoneme: 'o' },
  { word: 'orange', emoji: '🍊', phoneme: 'o' },
  { word: 'otter', emoji: '🦦', phoneme: 'o' },
  { word: 'cat', emoji: '🐱', phoneme: 'k' },
  { word: 'cup', emoji: '🥤', phoneme: 'k' },
  { word: 'car', emoji: '🚗', phoneme: 'k' },
  { word: 'cake', emoji: '🎂', phoneme: 'k' },
  { word: 'kite', emoji: '🪁', phoneme: 'k' },
  { word: 'kangaroo', emoji: '🦘', phoneme: 'k' },
  { word: 'koala', emoji: '🐨', phoneme: 'k' },
  { word: 'key', emoji: '🔑', phoneme: 'k' },
  { word: 'egg', emoji: '🥚', phoneme: 'e' },
  { word: 'elephant', emoji: '🐘', phoneme: 'e' },
  { word: 'elf', emoji: '🧝', phoneme: 'e' },
  { word: 'umbrella', emoji: '☂️', phoneme: 'u' },
  { word: 'up', emoji: '⬆️', phoneme: 'u' },
  { word: 'rabbit', emoji: '🐇', phoneme: 'r' },
  { word: 'rocket', emoji: '🚀', phoneme: 'r' },
  { word: 'rainbow', emoji: '🌈', phoneme: 'r' },
  { word: 'rat', emoji: '🐀', phoneme: 'r' },
  { word: 'hat', emoji: '🎩', phoneme: 'h' },
  { word: 'horse', emoji: '🐴', phoneme: 'h' },
  { word: 'house', emoji: '🏠', phoneme: 'h' },
  { word: 'hen', emoji: '🐔', phoneme: 'h' },
  { word: 'bus', emoji: '🚌', phoneme: 'b' },
  { word: 'banana', emoji: '🍌', phoneme: 'b' },
  { word: 'bee', emoji: '🐝', phoneme: 'b' },
  { word: 'bed', emoji: '🛏️', phoneme: 'b' },
  { word: 'fish', emoji: '🐟', phoneme: 'f' },
  { word: 'frog', emoji: '🐸', phoneme: 'f' },
  { word: 'feather', emoji: '🪶', phoneme: 'f' },
  { word: 'flower', emoji: '🌸', phoneme: 'f' },
  { word: 'lion', emoji: '🦁', phoneme: 'l' },
  { word: 'lemon', emoji: '🍋', phoneme: 'l' },
  { word: 'leg', emoji: '🦵', phoneme: 'l' },
  { word: 'log', emoji: '🪵', phoneme: 'l' },
  { word: 'juice', emoji: '🧃', phoneme: 'j' },
  { word: 'jeans', emoji: '👖', phoneme: 'j' },
  { word: 'van', emoji: '🚐', phoneme: 'v' },
  { word: 'volcano', emoji: '🌋', phoneme: 'v' },
  { word: 'violin', emoji: '🎻', phoneme: 'v' },
  { word: 'web', emoji: '🕸️', phoneme: 'w' },
  { word: 'worm', emoji: '🪱', phoneme: 'w' },
  { word: 'watermelon', emoji: '🍉', phoneme: 'w' },
  { word: 'window', emoji: '🪟', phoneme: 'w' },
  { word: 'fox', emoji: '🦊', phoneme: 'ks' },
  { word: 'box', emoji: '📦', phoneme: 'ks' },
  { word: 'six', emoji: '6️⃣', phoneme: 'ks' },
  { word: 'yo-yo', emoji: '🪀', phoneme: 'y' },
  { word: 'yawn', emoji: '🥱', phoneme: 'y' },
  { word: 'zebra', emoji: '🦓', phoneme: 'z' },
  { word: 'zero', emoji: '0️⃣', phoneme: 'z' },
  { word: 'queen', emoji: '👸', phoneme: 'kw' },
  { word: 'question', emoji: '❓', phoneme: 'kw' },
]
```

- [ ] **Step 4: Write the words**

Copy shared emoji (sun, map, bed, web, six, ten, tent…) from `pictures.ts` rather than retyping them: some carry an invisible variation selector, and the content test fails if the two files differ by a byte.

```ts
// src/lib/read/content/words.ts
import type { Word } from '../types'

/**
 * Blending-stage words: decodable with single-letter sounds only (no letter teams, no
 * double letters). Groups come from the letters (groups.ts), not from this order; the
 * comments just show where each block lands.
 */
export const WORDS: readonly Word[] = [
  // s a t p i n
  { text: 'ant', emoji: '🐜' },
  { text: 'pan', emoji: '🍳' },
  { text: 'pin', emoji: '📌' },
  { text: 'tap', emoji: '🚰' },
  { text: 'tin', emoji: '🥫' },
  // + m d g o c k
  { text: 'cat', emoji: '🐱' },
  { text: 'dog', emoji: '🐶' },
  { text: 'pig', emoji: '🐷' },
  { text: 'map', emoji: '🗺️' },
  { text: 'cap', emoji: '🧢' },
  { text: 'pot', emoji: '🍲' },
  { text: 'dad', emoji: '👨' },
  { text: 'kid', emoji: '🧒' },
  { text: 'mad', emoji: '😠' },
  { text: 'sad', emoji: '😢' },
  { text: 'tag', emoji: '🏷️' },
  // + e u r h b f
  { text: 'bed', emoji: '🛏️' },
  { text: 'hen', emoji: '🐔' },
  { text: 'bug', emoji: '🐛' },
  { text: 'sun', emoji: '☀️' },
  { text: 'bus', emoji: '🚌' },
  { text: 'cup', emoji: '🥤' },
  { text: 'hat', emoji: '🎩' },
  { text: 'rat', emoji: '🐀' },
  { text: 'bat', emoji: '🦇' },
  { text: 'nut', emoji: '🥜' },
  { text: 'pen', emoji: '🖊️' },
  { text: 'ten', emoji: '🔟' },
  { text: 'red', emoji: '🟥' },
  { text: 'hut', emoji: '🛖' },
  { text: 'tub', emoji: '🛁' },
  { text: 'hug', emoji: '🫂' },
  { text: 'run', emoji: '🏃' },
  { text: 'net', emoji: '🥅' },
  { text: 'bin', emoji: '🗑️' },
  { text: 'mum', emoji: '👩' },
  { text: 'bag', emoji: '👜' },
  { text: 'hot', emoji: '🥵' },
  { text: 'mug', emoji: '☕' },
  { text: 'drum', emoji: '🥁' },
  { text: 'frog', emoji: '🐸' },
  { text: 'crab', emoji: '🦀' },
  { text: 'tent', emoji: '⛺' },
  { text: 'hand', emoji: '✋' },
  // + l j v w x y
  { text: 'fox', emoji: '🦊' },
  { text: 'box', emoji: '📦' },
  { text: 'six', emoji: '6️⃣' },
  { text: 'van', emoji: '🚐' },
  { text: 'web', emoji: '🕸️' },
  { text: 'leg', emoji: '🦵' },
  { text: 'log', emoji: '🪵' },
  { text: 'lip', emoji: '👄' },
  { text: 'yum', emoji: '😋' },
  { text: 'milk', emoji: '🥛' },
  { text: 'flag', emoji: '🚩' },
  { text: 'clap', emoji: '👏' },
  { text: 'sled', emoji: '🛷' },
  { text: 'swim', emoji: '🏊' },
  { text: 'vest', emoji: '🦺' },
  // + z q
  { text: 'zip', emoji: '🤐' },
]

export function wordItemId(text: string): string {
  return `word-${text}`
}

export function wordForItem(itemId: string): Word {
  const found = WORDS.find((w) => wordItemId(w.text) === itemId)
  if (!found) throw new Error(`Unknown word item "${itemId}"`)
  return found
}
```

- [ ] **Step 5: Write the sentences**

```ts
// src/lib/read/content/sentences.ts
import type { Sentence } from '../types'

/** Every animal and thing is also a blending word, so scenes reuse the word emoji. */
export const ANIMALS = ['cat', 'dog', 'pig', 'hen', 'bug', 'fox', 'rat'] as const
export const THINGS = ['box', 'bed', 'hat', 'cup', 'bag', 'pot', 'bus', 'tub', 'van'] as const

/** Teaching order, unlocked in sixes: in/on first, then under, then next to. */
export const SENTENCES: readonly Sentence[] = [
  { id: 's01', article: 'the', animal: 'cat', relation: 'in', thing: 'box' },
  { id: 's02', article: 'the', animal: 'dog', relation: 'on', thing: 'bed' },
  { id: 's03', article: 'a', animal: 'pig', relation: 'in', thing: 'tub' },
  { id: 's04', article: 'the', animal: 'hen', relation: 'on', thing: 'box' },
  { id: 's05', article: 'a', animal: 'bug', relation: 'in', thing: 'cup' },
  { id: 's06', article: 'the', animal: 'rat', relation: 'on', thing: 'bus' },
  { id: 's07', article: 'the', animal: 'cat', relation: 'under', thing: 'bed' },
  { id: 's08', article: 'a', animal: 'fox', relation: 'in', thing: 'bag' },
  { id: 's09', article: 'the', animal: 'pig', relation: 'on', thing: 'bed' },
  { id: 's10', article: 'a', animal: 'bug', relation: 'under', thing: 'hat' },
  { id: 's11', article: 'the', animal: 'dog', relation: 'in', thing: 'van' },
  { id: 's12', article: 'the', animal: 'hen', relation: 'under', thing: 'box' },
  { id: 's13', article: 'the', animal: 'fox', relation: 'next to', thing: 'box' },
  { id: 's14', article: 'a', animal: 'cat', relation: 'on', thing: 'hat' },
  { id: 's15', article: 'the', animal: 'rat', relation: 'in', thing: 'pot' },
  { id: 's16', article: 'a', animal: 'dog', relation: 'next to', thing: 'bus' },
  { id: 's17', article: 'the', animal: 'hen', relation: 'in', thing: 'cup' },
  { id: 's18', article: 'a', animal: 'pig', relation: 'next to', thing: 'van' },
]

/** "the cat is in the box". Word positions are fixed: 0 article, 1 animal, 2 "is", 3+ relation. */
export function sentenceText(s: Sentence): string {
  return `${s.article} ${s.animal} is ${s.relation} ${s.article} ${s.thing}`
}

export function sentenceItemId(s: Sentence): string {
  return `sentence-${s.id}`
}

export function sentenceForItem(itemId: string): Sentence {
  const found = SENTENCES.find((s) => sentenceItemId(s) === itemId)
  if (!found) throw new Error(`Unknown sentence item "${itemId}"`)
  return found
}
```

- [ ] **Step 6: Run the test to see it pass**

Run: `npx vitest run src/lib/read/content`
Expected: PASS (letters 5 + content 8). If the emoji test fails, the message names the emoji or word that differs — fix it by copying the emoji from `pictures.ts`.

- [ ] **Step 7: Commit**

```bash
git add src/lib/read/content
git commit -m "feat(read): letter-stage pictures, decodable words and sentences"
```

---

### Task 7: Unlock groups

**Files:**
- Create: `src/lib/read/groups.ts`
- Test: `src/lib/read/groups.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/read/groups.test.ts
import { describe, expect, it } from 'vitest'
import { groupsFor, newestGroup, stageTotal, unlockedItems, wordGroupIndex } from './groups'
import { WORDS } from './content/words'

describe('groups', () => {
  it('splits letters into sixes in teaching order (last group: z q)', () => {
    const groups = groupsFor('sounds')
    expect(groups.map((g) => g.length)).toEqual([6, 6, 6, 6, 2])
    expect(groups[0]).toEqual(['letter-s', 'letter-a', 'letter-t', 'letter-p', 'letter-i', 'letter-n'])
  })

  it('puts a word in the group that completes its letters', () => {
    expect(wordGroupIndex({ text: 'ant', emoji: '🐜' })).toBe(0)
    expect(wordGroupIndex({ text: 'cat', emoji: '🐱' })).toBe(1)
    expect(wordGroupIndex({ text: 'fox', emoji: '🦊' })).toBe(3)
    expect(() => wordGroupIndex({ text: 'añt', emoji: '❓' })).toThrow(/untaught/)
  })

  it('unlocks words in step with letters: the first group is ant, pan, pin, tap, tin', () => {
    expect(groupsFor('words')[0]).toEqual(['word-ant', 'word-pan', 'word-pin', 'word-tap', 'word-tin'])
    expect(groupsFor('words').every((g) => g.length > 0)).toBe(true)
  })

  it('groups sentences in sixes', () => {
    expect(groupsFor('sentences').map((g) => g.length)).toEqual([6, 6, 6])
  })

  it('lists unlocked items and the newest group', () => {
    const p = { stage: 'sounds' as const, unlocked: 2, firstTry: {} }
    expect(unlockedItems(p)).toHaveLength(12)
    expect(newestGroup(p)[0]).toBe('letter-m')
  })

  it('counts the items in each stage', () => {
    expect(stageTotal('sounds')).toBe(26)
    expect(stageTotal('words')).toBe(WORDS.length)
    expect(stageTotal('sentences')).toBe(18)
  })
})
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run src/lib/read/groups.test.ts`
Expected: FAIL — `Failed to resolve import "./groups"`.

- [ ] **Step 3: Write the groups**

```ts
// src/lib/read/groups.ts
import type { ReadProgress, Stage, Word } from './types'
import { GROUP_SIZE, LETTER_ORDER, letterItemId } from './content/letters'
import { WORDS, wordItemId } from './content/words'
import { SENTENCES, sentenceItemId } from './content/sentences'

const SENTENCE_GROUP_SIZE = 6

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

/** 0-based letter group of each letter. */
const LETTER_GROUP = new Map(LETTER_ORDER.map((l, i) => [l.letter, Math.floor(i / GROUP_SIZE)]))

/** The letter group (0-based) that completes this word's letters. */
export function wordGroupIndex(word: Word): number {
  return Math.max(
    ...[...word.text].map((ch) => {
      const group = LETTER_GROUP.get(ch)
      if (group === undefined) throw new Error(`"${word.text}" uses untaught letter "${ch}"`)
      return group
    }),
  )
}

const LETTER_GROUPS = chunk(LETTER_ORDER.map((l) => letterItemId(l.letter)), GROUP_SIZE)

const WORD_GROUPS = (() => {
  const groups: string[][] = LETTER_GROUPS.map(() => [])
  for (const w of WORDS) groups[wordGroupIndex(w)].push(wordItemId(w.text))
  return groups.filter((g) => g.length > 0)
})()

const SENTENCE_GROUPS = chunk(SENTENCES.map(sentenceItemId), SENTENCE_GROUP_SIZE)

/** Item ids for a stage, grouped in unlock order. */
export function groupsFor(stage: Stage): readonly (readonly string[])[] {
  switch (stage) {
    case 'sounds':
      return LETTER_GROUPS
    case 'words':
      return WORD_GROUPS
    case 'sentences':
      return SENTENCE_GROUPS
  }
}

/** Everything the child can be asked right now. */
export function unlockedItems(p: ReadProgress): string[] {
  return groupsFor(p.stage).slice(0, p.unlocked).flat()
}

/** The newest unlocked group — where new learning happens. */
export function newestGroup(p: ReadProgress): readonly string[] {
  const groups = groupsFor(p.stage)
  return groups[Math.min(Math.max(p.unlocked, 1), groups.length) - 1]
}

export function stageTotal(stage: Stage): number {
  return groupsFor(stage).flat().length
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx vitest run src/lib/read/groups.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/read/groups.ts src/lib/read/groups.test.ts
git commit -m "feat(read): unlock groups per stage"
```

---

### Task 8: Mastery — known items, unlocking, placement

**Files:**
- Create: `src/lib/read/mastery.ts`
- Test: `src/lib/read/mastery.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/read/mastery.test.ts
import { describe, expect, it } from 'vitest'
import { KNOWN_AFTER, NEW_PROGRESS, advance, isKnown, knownCount, placeAt, recordRound } from './mastery'
import { groupsFor } from './groups'
import type { ReadProgress } from './types'

const right = (itemId: string) => ({ itemId, firstTry: true })
const wrong = (itemId: string) => ({ itemId, firstTry: false })

/** Progress in which every item in `ids` is already known. */
function knowing(base: ReadProgress, ids: readonly string[]): ReadProgress {
  const firstTry = { ...base.firstTry }
  for (const id of ids) firstTry[id] = ['r1', 'r2', 'r3']
  return { ...base, firstTry }
}

describe('mastery', () => {
  it('knows an item after 3 different rounds right on the first try', () => {
    let p = NEW_PROGRESS
    p = recordRound(p, [right('letter-s')], 'r1')
    p = recordRound(p, [right('letter-s')], 'r2')
    expect(isKnown(p, 'letter-s')).toBe(false)
    p = recordRound(p, [right('letter-s')], 'r3')
    expect(isKnown(p, 'letter-s')).toBe(true)
    expect(p.firstTry['letter-s']).toHaveLength(KNOWN_AFTER)
  })

  it('counts a round once per item, and never a wrong first try', () => {
    let p = recordRound(NEW_PROGRESS, [right('letter-s'), right('letter-s')], 'r1')
    p = recordRound(p, [wrong('letter-s')], 'r2')
    expect(p.firstTry['letter-s']).toEqual(['r1'])
  })

  it('unlocks the next group once 5 of 6 are known', () => {
    const [first] = groupsFor('sounds')
    expect(advance(knowing(NEW_PROGRESS, first.slice(0, 4))).unlocked).toBe(1)
    expect(advance(knowing(NEW_PROGRESS, first.slice(0, 5))).unlocked).toBe(2)
  })

  it('moves to the next stage after the last group, starting at group 1', () => {
    const p = advance(knowing(NEW_PROGRESS, groupsFor('sounds').flat()))
    expect(p.stage).toBe('words')
    expect(p.unlocked).toBe(1)
  })

  it('stays on sentences at the ceiling', () => {
    const p = knowing(placeAt(NEW_PROGRESS, 'sentences'), groupsFor('sentences').flat())
    expect(advance(p)).toMatchObject({ stage: 'sentences', unlocked: 3 })
  })

  it('placement starts the stage at group 1 and keeps the history', () => {
    const p = placeAt(recordRound(NEW_PROGRESS, [right('letter-s')], 'r1'), 'words')
    expect(p).toMatchObject({ stage: 'words', unlocked: 1 })
    expect(p.firstTry['letter-s']).toEqual(['r1'])
  })

  it('counts known items for the parent view', () => {
    const p = knowing(NEW_PROGRESS, ['letter-s', 'letter-a', 'word-cat'])
    expect(knownCount(p)).toBe(2)
    expect(knownCount(p, 'words')).toBe(1)
  })
})
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run src/lib/read/mastery.test.ts`
Expected: FAIL — `Failed to resolve import "./mastery"`.

- [ ] **Step 3: Write the mastery rules**

```ts
// src/lib/read/mastery.ts
import { STAGES, type ReadProgress, type RequestResult, type Stage } from './types'
import { groupsFor, newestGroup } from './groups'

/** Right on the first try in this many different rounds = known. */
export const KNOWN_AFTER = 3
/** Share of the newest group that must be known to unlock the next one (rounded up). */
export const UNLOCK_RATIO = 0.8

export const NEW_PROGRESS: ReadProgress = { stage: 'sounds', unlocked: 1, firstTry: {} }

export function isKnown(p: ReadProgress, itemId: string): boolean {
  return (p.firstTry[itemId]?.length ?? 0) >= KNOWN_AFTER
}

export function knownCount(p: ReadProgress, stage: Stage = p.stage): number {
  return groupsFor(stage)
    .flat()
    .filter((id) => isKnown(p, id)).length
}

/** Unlock groups (and then stages) while the newest group is at least 80% known. */
export function advance(p: ReadProgress): ReadProgress {
  let next = p
  for (;;) {
    const newest = newestGroup(next)
    const known = newest.filter((id) => isKnown(next, id)).length
    if (known < Math.ceil(newest.length * UNLOCK_RATIO)) return next
    if (next.unlocked < groupsFor(next.stage).length) {
      next = { ...next, unlocked: next.unlocked + 1 }
      continue
    }
    const stageIndex = STAGES.indexOf(next.stage)
    if (stageIndex === STAGES.length - 1) return next // sentences is the ceiling
    next = { ...next, stage: STAGES[stageIndex + 1], unlocked: 1 }
  }
}

/** Fold one completed round into progress. Each round counts once per item. */
export function recordRound(p: ReadProgress, results: readonly RequestResult[], roundId: string): ReadProgress {
  const firstTry = { ...p.firstTry }
  for (const r of results) {
    if (!r.firstTry) continue
    const rounds = firstTry[r.itemId] ?? []
    if (rounds.includes(roundId) || rounds.length >= KNOWN_AFTER) continue
    firstTry[r.itemId] = [...rounds, roundId]
  }
  return advance({ ...p, firstTry })
}

/** Parent placement: start a stage from its first group. History is kept. */
export function placeAt(p: ReadProgress, stage: Stage): ReadProgress {
  return { ...p, stage, unlocked: 1 }
}
```

Note: placing a child back on a stage they already know means the next completed round moves them forward again. That is intended for v1 (spec: "Unlock").

- [ ] **Step 4: Run it to see it pass**

Run: `npx vitest run src/lib/read/mastery.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/read/mastery.ts src/lib/read/mastery.test.ts
git commit -m "feat(read): mastery — known items, unlocks, stage moves, placement"
```

---

### Task 9: Scene layout

**Files:**
- Create: `src/lib/read/scene.ts`
- Test: `src/lib/read/scene.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/read/scene.test.ts
import { describe, expect, it } from 'vitest'
import { layoutScene } from './scene'
import { RELATIONS } from './types'

describe('layoutScene', () => {
  it('in: the animal is behind the thing, peeking over its top', () => {
    const { animal, thing } = layoutScene('in')
    expect(animal.z).toBeLessThan(thing.z)
    expect(animal.top).toBeLessThan(thing.top)
  })

  it('on: the animal sits on top, in front', () => {
    const { animal, thing } = layoutScene('on')
    const animalBottom = animal.top + animal.size / 2
    const thingTop = thing.top - thing.size / 2
    expect(animalBottom).toBeLessThanOrEqual(thingTop + 10) // a little overlap reads as sitting
    expect(animal.z).toBeGreaterThan(thing.z)
  })

  it('under: the animal is below the thing', () => {
    const { animal, thing } = layoutScene('under')
    expect(animal.top).toBeGreaterThan(thing.top)
  })

  it('next to: side by side at the same height', () => {
    const { animal, thing } = layoutScene('next to')
    expect(animal.top).toBe(thing.top)
    expect(animal.left).toBeLessThan(thing.left)
  })

  it('places the animal differently for every position', () => {
    const placements = RELATIONS.map((r) => JSON.stringify(layoutScene(r).animal))
    expect(new Set(placements).size).toBe(RELATIONS.length)
  })
})
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run src/lib/read/scene.test.ts`
Expected: FAIL — `Failed to resolve import "./scene"`.

- [ ] **Step 3: Write the layout**

```ts
// src/lib/read/scene.ts
import type { Relation } from './types'

/** Centre position and size as % of the card; higher z draws in front. */
export interface Placement {
  left: number
  top: number
  size: number
  z: number
}

export interface SceneLayout {
  animal: Placement
  thing: Placement
}

const LAYOUTS: Record<Relation, SceneLayout> = {
  // The animal sits behind the thing and peeks out over its top edge.
  in: { thing: { left: 50, top: 62, size: 62, z: 2 }, animal: { left: 50, top: 42, size: 38, z: 1 } },
  on: { thing: { left: 50, top: 68, size: 56, z: 1 }, animal: { left: 50, top: 28, size: 38, z: 2 } },
  under: { thing: { left: 50, top: 32, size: 56, z: 1 }, animal: { left: 50, top: 74, size: 34, z: 2 } },
  'next to': { thing: { left: 68, top: 56, size: 48, z: 1 }, animal: { left: 28, top: 56, size: 38, z: 2 } },
}

export function layoutScene(relation: Relation): SceneLayout {
  return LAYOUTS[relation]
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx vitest run src/lib/read/scene.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/read/scene.ts src/lib/read/scene.test.ts
git commit -m "feat(read): sentence scene layout"
```

---

### Task 10: Picking a round — requests, choices, hints

**Files:**
- Create: `src/lib/read/seededRng.ts`
- Create: `src/lib/read/pick.ts`
- Test: `src/lib/read/pick.test.ts`

- [ ] **Step 1: Write the deterministic RNG (used by tests)**

```ts
// src/lib/read/seededRng.ts
/** mulberry32: a tiny deterministic RNG so randomised tests reproduce exactly. */
export function seededRng(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
```

- [ ] **Step 2: Write the failing test**

```ts
// src/lib/read/pick.test.ts
import { describe, expect, it } from 'vitest'
import {
  choiceLabel,
  pickRequests,
  pickTargets,
  sentenceHint,
  shuffle,
  soundOut,
  type PictureChoice,
  type SceneChoice,
} from './pick'
import { NEW_PROGRESS, placeAt } from './mastery'
import { groupsFor } from './groups'
import { seededRng } from './seededRng'
import { phonemeOf } from './content/letters'
import { PICTURES } from './content/pictures'
import { SENTENCES } from './content/sentences'
import type { ReadProgress } from './types'

const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1)

describe('pickTargets', () => {
  it('never repeats inside a round while enough items are unlocked', () => {
    for (const seed of SEEDS) expect(new Set(pickTargets(NEW_PROGRESS, seededRng(seed))).size).toBe(5)
  })

  it('only asks unlocked items', () => {
    const allowed = new Set(groupsFor('sounds')[0])
    for (const seed of SEEDS) {
      for (const id of pickTargets(NEW_PROGRESS, seededRng(seed))) expect(allowed.has(id)).toBe(true)
    }
  })

  it('leans on the newest group', () => {
    const p: ReadProgress = { stage: 'sounds', unlocked: 3, firstTry: {} }
    const newest = new Set(groupsFor('sounds')[2])
    let fromNewest = 0
    let total = 0
    for (let seed = 1; seed <= 200; seed++) {
      for (const id of pickTargets(p, seededRng(seed))) {
        total++
        if (newest.has(id)) fromNewest++
      }
    }
    // 70% fresh, plus review that happens to land in the newest group: about 0.8.
    expect(fromNewest / total).toBeGreaterThan(0.6)
  })
})

describe('pickRequests: letter sounds', () => {
  it('has exactly one picture for the sound, spelled with the letter (x: containing it)', () => {
    const p: ReadProgress = { stage: 'sounds', unlocked: 5, firstTry: {} }
    for (const seed of SEEDS) {
      for (const r of pickRequests(p, seededRng(seed))) {
        if (r.stage !== 'sounds') throw new Error('expected a letter request')
        const words = (r.choices as PictureChoice[]).map((c) => c.word)
        const matching = words.filter((w) => {
          const picture = PICTURES.find((pic) => pic.word === w)!
          return picture.phoneme === r.phoneme || phonemeOf(w[0]) === r.phoneme
        })
        expect(matching).toEqual([words[r.answer]])
        if (r.letter !== 'x') expect(words[r.answer].startsWith(r.letter)).toBe(true)
      }
    }
  })

  it('gives the two wrong pictures different first sounds', () => {
    for (const seed of SEEDS) {
      for (const r of pickRequests(NEW_PROGRESS, seededRng(seed))) {
        const wrong = (r.choices as PictureChoice[]).filter((_, i) => i !== r.answer)
        expect(phonemeOf(wrong[0].word[0])).not.toBe(phonemeOf(wrong[1].word[0]))
      }
    }
  })
})

describe('pickRequests: words', () => {
  it('offers the word and two other unlocked words', () => {
    const p = placeAt(NEW_PROGRESS, 'words')
    const unlocked = new Set(groupsFor('words')[0].map((id) => id.replace('word-', '')))
    for (const seed of SEEDS) {
      for (const r of pickRequests(p, seededRng(seed))) {
        if (r.stage !== 'words') throw new Error('expected a word request')
        const words = (r.choices as PictureChoice[]).map((c) => c.word)
        expect(words[r.answer]).toBe(r.word.text)
        expect(new Set(words).size).toBe(3)
        for (const w of words) expect(unlocked.has(w)).toBe(true)
      }
    }
  })

  it('prefers look-alikes, so the first letter alone is not enough', () => {
    const p: ReadProgress = { stage: 'words', unlocked: 3, firstTry: {} }
    let shared = 0
    let total = 0
    for (const seed of SEEDS) {
      for (const r of pickRequests(p, seededRng(seed))) {
        if (r.stage !== 'words') continue
        ;(r.choices as PictureChoice[]).forEach((c, i) => {
          if (i === r.answer) return
          total++
          if ([...c.word].some((ch, k) => r.word.text[k] === ch)) shared++
        })
      }
    }
    expect(shared / total).toBeGreaterThan(0.9)
  })
})

describe('pickRequests: sentences', () => {
  it('offers the scene, the pair in another position, and another animal in that position', () => {
    const p = placeAt(NEW_PROGRESS, 'sentences')
    for (const seed of SEEDS) {
      for (const r of pickRequests(p, seededRng(seed))) {
        if (r.stage !== 'sentences') throw new Error('expected a sentence request')
        const scenes = r.choices as SceneChoice[]
        const target = scenes[r.answer]
        expect(target).toEqual({ kind: 'scene', animal: r.sentence.animal, relation: r.sentence.relation, thing: r.sentence.thing })
        const others = scenes.filter((_, i) => i !== r.answer)
        expect(others.some((s) => s.animal === target.animal && s.relation !== target.relation && s.thing === target.thing)).toBe(true)
        expect(others.some((s) => s.animal !== target.animal && s.relation === target.relation && s.thing === target.thing)).toBe(true)
      }
    }
  })
})

describe('hints and labels', () => {
  it('sounds a word out letter by letter', () => {
    expect(soundOut({ text: 'fox', emoji: '🦊' })).toEqual(['f', 'o', 'ks'])
  })

  it('points at the position words when the position was wrong', () => {
    const s = SENTENCES.find((x) => x.relation === 'next to')!
    expect(sentenceHint(s, { kind: 'scene', animal: s.animal, relation: 'in', thing: s.thing })).toEqual([3, 4])
  })

  it('points at the animal when the animal was wrong', () => {
    const s = SENTENCES[0]
    expect(sentenceHint(s, { kind: 'scene', animal: 'dog', relation: s.relation, thing: s.thing })).toEqual([1])
  })

  it('labels cards for screen readers and tests', () => {
    expect(choiceLabel({ kind: 'picture', word: 'pig', emoji: '🐷' })).toBe('pig')
    expect(choiceLabel({ kind: 'scene', animal: 'cat', relation: 'in', thing: 'box' })).toBe('cat in box')
  })

  it('shuffle keeps every item', () => {
    expect(shuffle([1, 2, 3, 4], seededRng(1)).sort()).toEqual([1, 2, 3, 4])
  })
})
```

- [ ] **Step 3: Run it to see it fail**

Run: `npx vitest run src/lib/read/pick.test.ts`
Expected: FAIL — `Failed to resolve import "./pick"`.

- [ ] **Step 4: Write the picker**

```ts
// src/lib/read/pick.ts
import { RELATIONS, type PhonemeId, type Picture, type ReadProgress, type Relation, type Sentence, type Word } from './types'
import { letterForItem, phonemeOf } from './content/letters'
import { PICTURES } from './content/pictures'
import { WORDS, wordForItem } from './content/words'
import { ANIMALS, sentenceForItem } from './content/sentences'
import { newestGroup, unlockedItems } from './groups'
import { isKnown } from './mastery'

export type Rng = () => number

export interface PictureChoice {
  kind: 'picture'
  word: string
  emoji: string
}

export interface SceneChoice {
  kind: 'scene'
  animal: string
  relation: Relation
  thing: string
}

export type Choice = PictureChoice | SceneChoice

interface RequestBase {
  itemId: string
  /** Three choices in display order. */
  choices: Choice[]
  /** Index of the right choice. */
  answer: number
}

export interface SoundRequest extends RequestBase {
  stage: 'sounds'
  letter: string
  phoneme: PhonemeId
}

export interface WordRequest extends RequestBase {
  stage: 'words'
  word: Word
}

export interface SentenceRequest extends RequestBase {
  stage: 'sentences'
  sentence: Sentence
}

export type ReadRequest = SoundRequest | WordRequest | SentenceRequest

export const ROUND_LENGTH = 5
/** Share of requests aimed at the newest group's not-yet-known items. */
const FRESH_SHARE = 0.7

function pickOne<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)]
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Round targets: mostly not-yet-known items from the newest group, some review, no repeats while possible. */
export function pickTargets(p: ReadProgress, rng: Rng, n = ROUND_LENGTH): string[] {
  const unlocked = unlockedItems(p)
  const fresh = newestGroup(p).filter((id) => !isKnown(p, id))
  const picked: string[] = []
  const notPicked = (ids: readonly string[]) => ids.filter((id) => !picked.includes(id))
  for (let i = 0; i < n; i++) {
    const preferred = notPicked(fresh.length > 0 && rng() < FRESH_SHARE ? fresh : unlocked)
    const rest = notPicked(unlocked)
    picked.push(pickOne(preferred.length > 0 ? preferred : rest.length > 0 ? rest : unlocked, rng))
  }
  return picked
}

function pictureChoice(item: { word: string; emoji: string }): PictureChoice {
  return { kind: 'picture', word: item.word, emoji: item.emoji }
}

function initialSound(picture: Picture): PhonemeId {
  return phonemeOf(picture.word[0])
}

function soundRequest(itemId: string, p: ReadProgress, rng: Rng): SoundRequest {
  const { letter, phoneme } = letterForItem(itemId)
  const filed = PICTURES.filter((pic) => pic.phoneme === phoneme)
  const spelled = filed.filter((pic) => pic.word.startsWith(letter))
  const target = pictureChoice(pickOne(spelled.length > 0 ? spelled : filed, rng))
  // A wrong picture never starts with the target sound (or is filed under it, for x).
  // Prefer sounds the child has met, and give the two wrong pictures different first sounds.
  const met = new Set(unlockedItems(p).map((id) => letterForItem(id).phoneme))
  const candidates = shuffle(
    PICTURES.filter((pic) => pic.phoneme !== phoneme && initialSound(pic) !== phoneme),
    rng,
  )
  const ordered = [
    ...candidates.filter((c) => met.has(initialSound(c))),
    ...candidates.filter((c) => !met.has(initialSound(c))),
  ]
  const first = ordered[0]
  const second = ordered.find((c) => initialSound(c) !== initialSound(first)) ?? ordered[1]
  const choices = shuffle<Choice>([target, pictureChoice(first), pictureChoice(second)], rng)
  return { stage: 'sounds', itemId, letter, phoneme, choices, answer: choices.indexOf(target) }
}

/** Letters in the same place (cat/cap share 2). */
function sharedPlaces(a: string, b: string): number {
  let n = 0
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] === b[i]) n++
  return n
}

function wordRequest(itemId: string, p: ReadProgress, rng: Rng): WordRequest {
  const word = wordForItem(itemId)
  const unlockedWords = unlockedItems(p)
    .map(wordForItem)
    .filter((w) => w.text !== word.text)
  const pool = unlockedWords.length >= 2 ? unlockedWords : WORDS.filter((w) => w.text !== word.text)
  // Look-alikes first, so the child has to read every letter. Shuffle first: ties break randomly (sort is stable).
  const [d1, d2] = shuffle(pool, rng).sort((a, b) => sharedPlaces(b.text, word.text) - sharedPlaces(a.text, word.text))
  const target = pictureChoice({ word: word.text, emoji: word.emoji })
  const choices = shuffle<Choice>(
    [target, pictureChoice({ word: d1.text, emoji: d1.emoji }), pictureChoice({ word: d2.text, emoji: d2.emoji })],
    rng,
  )
  return { stage: 'words', itemId, word, choices, answer: choices.indexOf(target) }
}

function sentenceRequest(itemId: string, rng: Rng): SentenceRequest {
  const sentence = sentenceForItem(itemId)
  const target: SceneChoice = { kind: 'scene', animal: sentence.animal, relation: sentence.relation, thing: sentence.thing }
  const otherPlace: SceneChoice = { ...target, relation: pickOne(RELATIONS.filter((r) => r !== sentence.relation), rng) }
  const otherAnimal: SceneChoice = { ...target, animal: pickOne(ANIMALS.filter((a) => a !== sentence.animal), rng) }
  const choices = shuffle<Choice>([target, otherPlace, otherAnimal], rng)
  return { stage: 'sentences', itemId, sentence, choices, answer: choices.indexOf(target) }
}

/** A full round for a child: targets, three shuffled choices each, and the answer. */
export function pickRequests(p: ReadProgress, rng: Rng, n = ROUND_LENGTH): ReadRequest[] {
  return pickTargets(p, rng, n).map((itemId): ReadRequest => {
    switch (p.stage) {
      case 'sounds':
        return soundRequest(itemId, p, rng)
      case 'words':
        return wordRequest(itemId, p, rng)
      case 'sentences':
        return sentenceRequest(itemId, rng)
    }
  })
}

/** Phonemes to sound a word out, letter by letter. */
export function soundOut(word: Word): PhonemeId[] {
  return [...word.text].map(phonemeOf)
}

/** Word positions (see sentenceText) that a wrong scene got wrong: the position words, else the animal. */
export function sentenceHint(sentence: Sentence, wrong: SceneChoice): number[] {
  if (wrong.relation !== sentence.relation) return sentence.relation.split(' ').map((_, i) => 3 + i)
  return [1]
}

/** Accessible name for a choice card. */
export function choiceLabel(choice: Choice): string {
  return choice.kind === 'picture' ? choice.word : `${choice.animal} ${choice.relation} ${choice.thing}`
}
```

- [ ] **Step 5: Run it to see it pass**

Run: `npx vitest run src/lib/read/pick.test.ts`
Expected: PASS (13 tests).

- [ ] **Step 6: Commit**

```bash
git add src/lib/read/seededRng.ts src/lib/read/pick.ts src/lib/read/pick.test.ts
git commit -m "feat(read): round picking with per-stage distractors and hints"
```

---

### Task 11: Round reducer

**Files:**
- Create: `src/lib/read/round.ts`
- Test: `src/lib/read/round.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/read/round.test.ts
import { describe, expect, it } from 'vitest'
import { currentRequest, roundReducer, startRound, type RoundEvent, type RoundState } from './round'
import type { ReadRequest } from './pick'

function req(itemId: string, answer = 0): ReadRequest {
  return {
    stage: 'words',
    itemId,
    word: { text: itemId, emoji: '❓' },
    answer,
    choices: [0, 1, 2].map((i) => ({ kind: 'picture' as const, word: `${itemId}${i}`, emoji: String(i) })),
  }
}

const run = (s: RoundState, ...events: RoundEvent[]) => events.reduce(roundReducer, s)
const tap = (choice: number): RoundEvent => ({ type: 'tap', choice })
const done: RoundEvent = { type: 'feedbackDone' }

describe('round', () => {
  it('a right tap, then feedback, moves on and records a first-try win', () => {
    const s = run(startRound([req('a'), req('b')]), tap(0))
    expect(s.phase).toBe('right')
    const next = roundReducer(s, done)
    expect(next.index).toBe(1)
    expect(next.results).toEqual([{ itemId: 'a', firstTry: true }])
    expect(currentRequest(next).itemId).toBe('b')
  })

  it('a wrong tap greys the choice out, and the request is no longer first-try', () => {
    let s = run(startRound([req('a')]), tap(1))
    expect(s).toMatchObject({ phase: 'wrong', disabled: [1], wrongTaps: 1, tapped: 1 })
    s = run(s, done, tap(0), done)
    expect(s.results).toEqual([{ itemId: 'a', firstTry: false }])
  })

  it('after two wrong taps only the right choice is left', () => {
    const s = run(startRound([req('a')]), tap(1), done, tap(2), done)
    expect([0, 1, 2].filter((i) => !s.disabled.includes(i))).toEqual([0])
    expect(s.phase).toBe('asking')
  })

  it('ignores taps during feedback and on greyed-out choices', () => {
    let s = run(startRound([req('a')]), tap(1))
    expect(roundReducer(s, tap(0))).toBe(s) // feedback still playing
    s = roundReducer(s, done)
    expect(roundReducer(s, tap(1))).toBe(s) // greyed out
  })

  it('finishes after the last request', () => {
    const s = run(startRound([req('a'), req('b')]), tap(0), done, tap(0), done)
    expect(s.phase).toBe('done')
    expect(s.results).toHaveLength(2)
    expect(roundReducer(s, tap(0))).toBe(s)
  })
})
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run src/lib/read/round.test.ts`
Expected: FAIL — `Failed to resolve import "./round"`.

- [ ] **Step 3: Write the reducer**

```ts
// src/lib/read/round.ts
import type { ReadRequest } from './pick'
import type { RequestResult } from './types'

export type Phase = 'asking' | 'right' | 'wrong' | 'done'

export interface RoundState {
  requests: readonly ReadRequest[]
  index: number
  /** Choices greyed out on the current request. */
  disabled: readonly number[]
  wrongTaps: number
  results: readonly RequestResult[]
  phase: Phase
  /** The choice just tapped (drives the gobble / spit animations). */
  tapped: number | null
}

export type RoundEvent = { type: 'tap'; choice: number } | { type: 'feedbackDone' }

export function startRound(requests: readonly ReadRequest[]): RoundState {
  return { requests, index: 0, disabled: [], wrongTaps: 0, results: [], phase: 'asking', tapped: null }
}

export function currentRequest(s: RoundState): ReadRequest {
  return s.requests[s.index]
}

export function roundReducer(s: RoundState, e: RoundEvent): RoundState {
  switch (e.type) {
    case 'tap': {
      if (s.phase !== 'asking' || s.disabled.includes(e.choice)) return s
      if (e.choice === currentRequest(s).answer) return { ...s, phase: 'right', tapped: e.choice }
      return { ...s, phase: 'wrong', tapped: e.choice, wrongTaps: s.wrongTaps + 1, disabled: [...s.disabled, e.choice] }
    }
    case 'feedbackDone': {
      if (s.phase === 'wrong') return { ...s, phase: 'asking', tapped: null }
      if (s.phase !== 'right') return s
      const results = [...s.results, { itemId: currentRequest(s).itemId, firstTry: s.wrongTaps === 0 }]
      if (s.index + 1 >= s.requests.length) return { ...s, results, phase: 'done', tapped: null }
      return { ...s, results, index: s.index + 1, disabled: [], wrongTaps: 0, phase: 'asking', tapped: null }
    }
  }
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx vitest run src/lib/read/round.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/read/round.ts src/lib/read/round.test.ts
git commit -m "feat(read): round reducer"
```

---

### Task 12: Per-child progress hook

**Files:**
- Create: `src/hooks/useReadProgress.ts`
- Test: `src/hooks/useReadProgress.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// src/hooks/useReadProgress.test.tsx
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useReadProgress } from './useReadProgress'

beforeEach(() => {
  localStorage.clear()
})

describe('useReadProgress', () => {
  it('starts a new child on letter sounds, group 1', () => {
    const { result } = renderHook(() => useReadProgress())
    expect(result.current.progressFor('kidA')).toEqual({ stage: 'sounds', unlocked: 1, firstTry: {} })
  })

  it('saves a round per child and persists it', () => {
    const { result } = renderHook(() => useReadProgress())
    act(() => result.current.saveRound('kidA', [{ itemId: 'letter-s', firstTry: true }], 'r1'))
    expect(result.current.progressFor('kidA').firstTry['letter-s']).toEqual(['r1'])
    expect(result.current.progressFor('kidB').firstTry).toEqual({})
    expect(JSON.parse(localStorage.getItem('st_read_progress')!).kidA.firstTry['letter-s']).toEqual(['r1'])
  })

  it('lets a parent place a child on a stage', () => {
    const { result } = renderHook(() => useReadProgress())
    act(() => result.current.setStage('kidA', 'sentences'))
    expect(result.current.progressFor('kidA')).toMatchObject({ stage: 'sentences', unlocked: 1 })
  })
})
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run src/hooks/useReadProgress.test.tsx`
Expected: FAIL — `Failed to resolve import "./useReadProgress"`.

- [ ] **Step 3: Write the hook**

```ts
// src/hooks/useReadProgress.ts
import { useCallback } from 'react'
import { usePersistentState } from '../lib/storage'
import { NEW_PROGRESS, placeAt, recordRound } from '../lib/read/mastery'
import type { ReadProgress, RequestResult, Stage } from '../lib/read/types'

/** Per-child Read & Feed progress on the usePersistentState seam (BAK-141 swaps it for Supabase). */
export function useReadProgress() {
  const [byChild, setByChild] = usePersistentState<Record<string, ReadProgress>>('st_read_progress', {})

  const progressFor = useCallback((childId: string): ReadProgress => byChild[childId] ?? NEW_PROGRESS, [byChild])

  const saveRound = useCallback(
    (childId: string, results: readonly RequestResult[], roundId: string) => {
      setByChild((prev) => ({ ...prev, [childId]: recordRound(prev[childId] ?? NEW_PROGRESS, results, roundId) }))
    },
    [setByChild],
  )

  const setStage = useCallback(
    (childId: string, stage: Stage) => {
      setByChild((prev) => ({ ...prev, [childId]: placeAt(prev[childId] ?? NEW_PROGRESS, stage) }))
    },
    [setByChild],
  )

  return { progressFor, saveRound, setStage }
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx vitest run src/hooks/useReadProgress.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useReadProgress.ts src/hooks/useReadProgress.test.tsx
git commit -m "feat(read): per-child progress hook"
```

---

### Task 13: UI pieces — sign, choice card, companion

**Files:**
- Modify: `src/styles/global.css` (two keyframes)
- Create: `src/features/read/Sign.tsx`
- Create: `src/features/read/ChoiceCard.tsx`
- Create: `src/features/read/Companion.tsx`
- Test: `src/features/read/pieces.test.tsx`

- [ ] **Step 1: Add the keyframes**

In `src/styles/global.css`, directly above the line `@media (prefers-reduced-motion: reduce) {`, add:

```css
/* Read & Feed: a right picture flies up into the companion, who chomps. */
@keyframes read-gobble {
  0% { transform: translateY(0) scale(1); opacity: 1; }
  100% { transform: translateY(-140px) scale(0.2); opacity: 0; }
}
@keyframes read-chomp {
  0%, 100% { transform: scale(1); }
  30% { transform: scale(1.12, 0.88); }
  60% { transform: scale(0.94, 1.06); }
}
```

The existing reduced-motion block below already shortens these to nothing.

- [ ] **Step 2: Write the failing test**

```tsx
// src/features/read/pieces.test.tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Sign } from './Sign'
import { ChoiceCard } from './ChoiceCard'
import { Companion } from './Companion'
import { speciesFor } from '../creature/species'
import { SENTENCES } from '../../lib/read/content/sentences'
import type { PictureChoice, ReadRequest } from '../../lib/read/pick'

const noop = () => {}
const pictures: PictureChoice[] = [
  { kind: 'picture', word: 'pig', emoji: '🐷' },
  { kind: 'picture', word: 'dog', emoji: '🐶' },
  { kind: 'picture', word: 'cat', emoji: '🐱' },
]

describe('Sign', () => {
  it('letter stage: shows the letter and replays the sound on touch', () => {
    const onReplay = vi.fn()
    const request: ReadRequest = { stage: 'sounds', itemId: 'letter-s', letter: 's', phoneme: 's', choices: pictures, answer: 0 }
    render(<Sign request={request} lit={[]} onLetter={noop} onWord={noop} onReplay={onReplay} />)
    expect(screen.getByLabelText('letter s')).toHaveTextContent('s')
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Hear the sound again' }))
    expect(onReplay).toHaveBeenCalled()
  })

  it('blending: every letter is its own touch target, and hints light them', () => {
    const onLetter = vi.fn()
    const request: ReadRequest = { stage: 'words', itemId: 'word-pig', word: { text: 'pig', emoji: '🐷' }, choices: pictures, answer: 0 }
    render(<Sign request={request} lit={[1]} onLetter={onLetter} onWord={noop} onReplay={noop} />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'letter g' }))
    expect(onLetter).toHaveBeenCalledWith(2)
    expect(screen.getByRole('button', { name: 'letter i' })).toHaveAttribute('data-lit', 'true')
    expect(screen.getByRole('button', { name: 'letter p' })).not.toHaveAttribute('data-lit')
  })

  it('sentences: every word is touchable, "next to" included', () => {
    const onWord = vi.fn()
    const sentence = SENTENCES.find((s) => s.relation === 'next to')!
    const request: ReadRequest = { stage: 'sentences', itemId: `sentence-${sentence.id}`, sentence, choices: [], answer: 0 }
    render(<Sign request={request} lit={[]} onLetter={noop} onWord={onWord} onReplay={noop} />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'word next' }))
    expect(onWord).toHaveBeenCalledWith(3)
  })
})

describe('ChoiceCard', () => {
  it('is named by its word and taps through', () => {
    const onTap = vi.fn()
    render(<ChoiceCard choice={pictures[0]} state="idle" onTap={onTap} />)
    fireEvent.click(screen.getByRole('button', { name: 'pig' }))
    expect(onTap).toHaveBeenCalled()
  })

  it('cannot be tapped once greyed out', () => {
    render(<ChoiceCard choice={pictures[0]} state="disabled" onTap={noop} />)
    expect(screen.getByRole('button', { name: 'pig' })).toBeDisabled()
  })

  it('draws a scene from two emoji', () => {
    render(<ChoiceCard choice={{ kind: 'scene', animal: 'cat', relation: 'in', thing: 'box' }} state="idle" onTap={noop} />)
    const card = screen.getByRole('button', { name: 'cat in box' })
    expect(card).toHaveTextContent('🐱')
    expect(card).toHaveTextContent('📦')
  })
})

describe('Companion', () => {
  it("shows the child's companion by name", () => {
    render(<Companion species={speciesFor('gearwolf')} name="Bolt" mood="eat" chompKey={1} />)
    expect(screen.getByRole('img', { name: 'Bolt the Gearwolf' })).toBeInTheDocument()
  })
})
```

- [ ] **Step 3: Run it to see it fail**

Run: `npx vitest run src/features/read/pieces.test.tsx`
Expected: FAIL — `Failed to resolve import "./Sign"`.

- [ ] **Step 4: Write the sign**

```tsx
// src/features/read/Sign.tsx
import { MC, mcPanel } from '../../design-system'
import { sentenceText } from '../../lib/read/content/sentences'
import type { ReadRequest } from '../../lib/read/pick'

export interface SignProps {
  request: ReadRequest
  /** Letter (blending) or word (sentences) positions lit by a hint. */
  lit: readonly number[]
  onLetter: (index: number) => void
  onWord: (index: number) => void
  onReplay: () => void
}

function tileStyle(lit: boolean) {
  return { background: lit ? MC.gold : MC.warm, borderRadius: 12, transition: 'background 150ms' }
}

/**
 * The request. Touch fires on pointer-down, so a tap and a hold both work and iOS doesn't
 * wait for a click. Letters use Andika (`font-reading`).
 */
export function Sign({ request, lit, onLetter, onWord, onReplay }: SignProps) {
  return (
    <div data-testid="read-sign" className="flex min-h-40 flex-wrap items-center justify-center gap-3" style={mcPanel({ padding: 16 })}>
      {request.stage === 'sounds' && (
        <>
          <span aria-label={`letter ${request.letter}`} className="font-reading text-9xl leading-none text-mc-ink">
            {request.letter}
          </span>
          <button
            type="button"
            onPointerDown={onReplay}
            aria-label="Hear the sound again"
            className="flex h-16 w-16 items-center justify-center text-4xl"
            style={tileStyle(false)}
          >
            🔊
          </button>
        </>
      )}
      {request.stage === 'words' &&
        [...request.word.text].map((ch, i) => (
          <button
            key={i}
            type="button"
            onPointerDown={() => onLetter(i)}
            aria-label={`letter ${ch}`}
            data-lit={lit.includes(i) || undefined}
            className="flex h-24 w-20 items-center justify-center font-reading text-7xl text-mc-ink"
            style={tileStyle(lit.includes(i))}
          >
            {ch}
          </button>
        ))}
      {request.stage === 'sentences' &&
        sentenceText(request.sentence)
          .split(' ')
          .map((word, i) => (
            <button
              key={i}
              type="button"
              onPointerDown={() => onWord(i)}
              aria-label={`word ${word}`}
              data-lit={lit.includes(i) || undefined}
              className="flex h-16 min-w-16 items-center justify-center px-3 font-reading text-4xl text-mc-ink"
              style={tileStyle(lit.includes(i))}
            >
              {word}
            </button>
          ))}
    </div>
  )
}
```

- [ ] **Step 5: Write the choice card**

```tsx
// src/features/read/ChoiceCard.tsx
import type { CSSProperties } from 'react'
import { mcPanel } from '../../design-system'
import { WORDS } from '../../lib/read/content/words'
import { choiceLabel, type Choice, type SceneChoice } from '../../lib/read/pick'
import { layoutScene } from '../../lib/read/scene'

const CARD_PX = 176

export type CardState = 'idle' | 'gobbled' | 'spat' | 'disabled'

export interface ChoiceCardProps {
  choice: Choice
  state: CardState
  onTap: () => void
}

const ANIMATION: Partial<Record<CardState, string>> = {
  gobbled: 'read-gobble 0.6s ease-in forwards',
  spat: 'cb-shake 0.5s',
}

export function ChoiceCard({ choice, state, onTap }: ChoiceCardProps) {
  const style: CSSProperties = {
    ...mcPanel({ width: CARD_PX, height: CARD_PX, padding: 0 }),
    opacity: state === 'disabled' ? 0.35 : 1,
    filter: state === 'disabled' ? 'grayscale(1)' : undefined,
    animation: ANIMATION[state],
  }
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={state === 'disabled'}
      aria-label={choiceLabel(choice)}
      data-state={state}
      className="flex shrink-0 items-center justify-center overflow-hidden"
      style={style}
    >
      {choice.kind === 'picture' ? (
        <span aria-hidden className="text-8xl leading-none">
          {choice.emoji}
        </span>
      ) : (
        <Scene choice={choice} />
      )}
    </button>
  )
}

function emojiFor(word: string): string {
  return WORDS.find((w) => w.text === word)?.emoji ?? '❓'
}

/** Two emoji placed by layoutScene; mcPanel is position: relative, so they sit inside the card. */
function Scene({ choice }: { choice: SceneChoice }) {
  const layout = layoutScene(choice.relation)
  const parts = [
    { key: 'animal', emoji: emojiFor(choice.animal), at: layout.animal },
    { key: 'thing', emoji: emojiFor(choice.thing), at: layout.thing },
  ]
  return (
    <>
      {parts.map(({ key, emoji, at }) => (
        <span
          key={key}
          aria-hidden
          className="absolute leading-none"
          style={{
            left: `${at.left}%`,
            top: `${at.top}%`,
            zIndex: at.z,
            fontSize: (CARD_PX * at.size) / 100,
            transform: 'translate(-50%, -50%)',
          }}
        >
          {emoji}
        </span>
      ))}
    </>
  )
}
```

- [ ] **Step 6: Write the companion**

```tsx
// src/features/read/Companion.tsx
import { CBSprite } from '../../design-system'
import { clipFor, type ClipName, type CreatureSpecies } from '../creature/species'

const DISPLAY_PX = 224

export interface CompanionProps {
  species: CreatureSpecies
  name?: string
  mood: Extract<ClipName, 'idle' | 'eat' | 'celebrate'>
  /** Bump on each right answer to replay the chomp squash. */
  chompKey: number
}

/** The child's companion. Unpainted clips (Gearwolf's eat and celebrate today) fall back to idle. */
export function Companion({ species, name, mood, chompKey }: CompanionProps) {
  const clip = clipFor(species, mood)
  return (
    <div key={chompKey} className="flex justify-center" style={{ animation: chompKey > 0 ? 'read-chomp 0.45s ease-out' : undefined }}>
      <CBSprite
        clip={clip}
        fallback={species.emoji}
        alt={`${name ?? species.name} the ${species.name}`}
        scale={Math.max(1, Math.round(DISPLAY_PX / clip.frameWidth))}
      />
    </div>
  )
}
```

- [ ] **Step 7: Run it to see it pass**

Run: `npx vitest run src/features/read/pieces.test.tsx`
Expected: PASS (7 tests).

- [ ] **Step 8: Commit**

```bash
git add src/styles/global.css src/features/read/Sign.tsx src/features/read/ChoiceCard.tsx src/features/read/Companion.tsx src/features/read/pieces.test.tsx
git commit -m "feat(read): sign, choice card and companion pieces"
```

---

### Task 14: The Read page and the mini-app registry

**Files:**
- Create: `src/features/read/ReadPage.tsx`
- Test: `src/features/read/ReadPage.test.tsx`
- Modify: `src/types.ts` (`MiniAppId`)
- Modify: `src/contexts/AppSettingsContext.tsx` (`ALL_MINI_APPS`)
- Modify: `src/features/shell/navItems.ts` (`MINI_APP_NAV`)
- Modify: `src/features/family-hq/FamilyHqPage.tsx` (`MINI_APP_LABELS`)
- Modify: `src/App.tsx` (route `read`)
- Modify: `src/contexts/AppSettingsContext.test.tsx`, `src/features/family-hq/FamilyHqPage.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/read/ReadPage.test.tsx
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ReadPage, WIN_STARS } from './ReadPage'
import { AppProviders } from '../../contexts/AppProviders'
import { speak } from '../../lib/speech'
import { playClip, playSequence } from '../../lib/clips'
import { SENTENCES } from '../../lib/read/content/sentences'
import type { ReadRequest, SceneChoice } from '../../lib/read/pick'
import type { PhonemeId, ReadProgress } from '../../lib/read/types'
import type { Child } from '../../types'

vi.mock('../../lib/speech', () => ({
  speak: vi.fn(() => true),
  stopSpeaking: vi.fn(),
  speechAvailable: vi.fn(() => false),
}))

vi.mock('../../lib/clips', () => ({
  playClip: vi.fn(async () => {}),
  playSequence: vi.fn(async () => {}),
  preloadClips: vi.fn(),
  unlockAudio: vi.fn(),
}))

const AVA: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const BO: Child = { id: 'kidB', name: 'Bo', avatar: 'data:,', color: '#d6532b' }
const TODAY = '2026-10-07'
const LETTERS = ['s', 'a', 't', 'p', 'i'] as const

function seed(children: Child[] = [AVA, BO]) {
  localStorage.setItem('st_children', JSON.stringify(children))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
}

/** Five letter requests. Choice 0 ("<letter>-right") is always right. */
function lettersRound(): ReadRequest[] {
  return LETTERS.map(
    (letter): ReadRequest => ({
      stage: 'sounds',
      itemId: `letter-${letter}`,
      letter,
      phoneme: letter as PhonemeId,
      answer: 0,
      choices: [
        { kind: 'picture', word: `${letter}-right`, emoji: '✅' },
        { kind: 'picture', word: `${letter}-wrong1`, emoji: '❌' },
        { kind: 'picture', word: `${letter}-wrong2`, emoji: '⭕' },
      ],
    }),
  )
}

function wordsRound(): ReadRequest[] {
  return Array.from(
    { length: 5 },
    (): ReadRequest => ({
      stage: 'words',
      itemId: 'word-pig',
      word: { text: 'pig', emoji: '🐷' },
      answer: 0,
      choices: [
        { kind: 'picture', word: 'pig', emoji: '🐷' },
        { kind: 'picture', word: 'pin', emoji: '📌' },
        { kind: 'picture', word: 'dog', emoji: '🐶' },
      ],
    }),
  )
}

function sentencesRound(): ReadRequest[] {
  const target: SceneChoice = { kind: 'scene', animal: 'cat', relation: 'in', thing: 'box' }
  return Array.from(
    { length: 5 },
    (): ReadRequest => ({
      stage: 'sentences',
      itemId: 'sentence-s01',
      sentence: SENTENCES[0], // the cat is in the box
      answer: 0,
      choices: [target, { ...target, relation: 'on' }, { ...target, animal: 'dog' }],
    }),
  )
}

function renderPage(makeRound: (p: ReadProgress) => ReadRequest[] = lettersRound) {
  return render(
    <AppProviders>
      <ReadPage makeRound={makeRound} />
    </AppProviders>,
  )
}

async function tap(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
  })
}

/** Let the gobble / spit-out beat finish. */
function finishBeat() {
  act(() => {
    vi.advanceTimersByTime(2000)
  })
}

async function answerAllRight() {
  for (const letter of LETTERS) {
    await tap(`${letter}-right`)
    finishBeat()
  }
}

function bonusFor(childId: string): number | undefined {
  return JSON.parse(localStorage.getItem('st_star_stats') ?? '{}').bonusByDate?.[TODAY]?.[childId]
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 7, 10, 0))
  vi.mocked(speak).mockClear()
  vi.mocked(playClip).mockClear()
  vi.mocked(playSequence).mockClear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('ReadPage', () => {
  it('plays the letter sound when a request appears', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    expect(screen.getByLabelText('letter s')).toBeInTheDocument()
    expect(playClip).toHaveBeenCalledWith('s')
  })

  it('a right tap says the picture word after the sound, then moves on', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await tap('s-right')
    expect(speak).toHaveBeenCalledWith('s-right', expect.objectContaining({ enabled: true }))
    finishBeat()
    expect(screen.getByLabelText('letter a')).toBeInTheDocument()
  })

  it('a wrong tap replays the sound and greys the picture out', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    vi.mocked(playClip).mockClear()
    await tap('s-wrong1')
    expect(playClip).toHaveBeenCalledWith('s')
    finishBeat()
    expect(screen.getByRole('button', { name: 's-wrong1' })).toBeDisabled()
  })

  it('after two wrong taps only the right picture can be tapped', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await tap('s-wrong1')
    finishBeat()
    await tap('s-wrong2')
    finishBeat()
    expect(screen.getByRole('button', { name: 's-wrong1' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 's-wrong2' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 's-right' })).toBeEnabled()
  })

  it(`a finished round pays ★${WIN_STARS} once per child per day`, async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await answerAllRight()
    expect(screen.getByRole('status')).toHaveTextContent(`YUM! ★ +${WIN_STARS}`)
    expect(bonusFor('kidA')).toBe(WIN_STARS)
    expect(JSON.parse(localStorage.getItem('st_read_wins')!)).toEqual({ [TODAY]: ['kidA'] })

    await tap('▶ PLAY AGAIN') // same child, same day: no more stars
    await answerAllRight()
    expect(screen.getByRole('status')).toHaveTextContent('YUM! NICE READING!')
    expect(bonusFor('kidA')).toBe(WIN_STARS)

    await tap('Play as Bo') // another child is paid
    await tap('▶ PLAY')
    await answerAllRight()
    expect(bonusFor('kidB')).toBe(WIN_STARS)
  })

  it('records first-try results when the round ends', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await tap('s-wrong1') // s is no longer first-try
    finishBeat()
    await tap('s-right')
    finishBeat()
    for (const letter of LETTERS.slice(1)) {
      await tap(`${letter}-right`)
      finishBeat()
    }
    const progress = JSON.parse(localStorage.getItem('st_read_progress')!).kidA
    expect(progress.firstTry['letter-s']).toBeUndefined()
    expect(progress.firstTry['letter-a']).toHaveLength(1)
  })

  it('switching child mid-round abandons it without recording anything', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await tap('s-right')
    finishBeat()
    await tap('Play as Bo')
    expect(screen.getByRole('button', { name: '▶ PLAY' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('st_read_progress')!)).toEqual({})
  })

  it("builds the round from the chosen child's level", async () => {
    seed()
    localStorage.setItem('st_read_progress', JSON.stringify({ kidB: { stage: 'words', unlocked: 2, firstTry: {} } }))
    const makeRound = vi.fn(wordsRound)
    renderPage(makeRound)
    await tap('Play as Bo')
    await tap('▶ PLAY')
    expect(makeRound).toHaveBeenCalledWith({ stage: 'words', unlocked: 2, firstTry: {} })
  })

  it('blending: touching a letter plays its sound; a wrong tap sounds the word out', async () => {
    seed()
    renderPage(wordsRound)
    await tap('▶ PLAY')
    act(() => {
      fireEvent.pointerDown(screen.getByRole('button', { name: 'letter i' }))
    })
    expect(playClip).toHaveBeenCalledWith('i')
    await tap('pin')
    expect(playSequence).toHaveBeenCalledWith(['p', 'i', 'g'], 250, expect.any(Function))
  })

  it('sentences: touching a word says it; a wrong position lights the position word', async () => {
    seed()
    renderPage(sentencesRound)
    await tap('▶ PLAY')
    act(() => {
      fireEvent.pointerDown(screen.getByRole('button', { name: 'word cat' }))
    })
    expect(speak).toHaveBeenCalledWith('cat', expect.objectContaining({ enabled: true }))
    await tap('cat on box')
    expect(speak).toHaveBeenCalledWith('in', expect.objectContaining({ enabled: true }))
    expect(screen.getByRole('button', { name: 'word in' })).toHaveAttribute('data-lit', 'true')
  })
})
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run src/features/read/ReadPage.test.tsx`
Expected: FAIL — `Failed to resolve import "./ReadPage"`.

- [ ] **Step 3: Write the page**

```tsx
// src/features/read/ReadPage.tsx
import { useEffect, useReducer, useRef, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useStars } from '../../hooks/useStars'
import { useCreature } from '../../hooks/useCreature'
import { useReadProgress } from '../../hooks/useReadProgress'
import { usePersistentState } from '../../lib/storage'
import { dowOf, todayIso } from '../../lib/date'
import { newId } from '../../lib/id'
import { CBSound } from '../../lib/audio'
import { speak, stopSpeaking } from '../../lib/speech'
import { playClip, playSequence, preloadClips, unlockAudio } from '../../lib/clips'
import { CBConfetti, CBCrewDot, MC, mcPanel } from '../../design-system'
import { PHONEMES, phonemeOf } from '../../lib/read/content/letters'
import { sentenceText } from '../../lib/read/content/sentences'
import { pickRequests, sentenceHint, soundOut, type Choice, type PictureChoice, type ReadRequest } from '../../lib/read/pick'
import { currentRequest, roundReducer, startRound, type RoundEvent, type RoundState } from '../../lib/read/round'
import type { ReadProgress, Stage } from '../../lib/read/types'
import { clipFor, speciesFor } from '../creature/species'
import { ChoiceCard, type CardState } from './ChoiceCard'
import { Companion } from './Companion'
import { Sign } from './Sign'

export const WIN_STARS = 5
/** How long the gobble (right) and spit-out (wrong) beats play before the round moves on. */
const RIGHT_MS = 1400
const WRONG_MS = 900
const SOUND_OUT_GAP_MS = 250

const STAGE_LABEL: Record<Stage, string> = { sounds: 'LETTERS', words: 'WORDS', sentences: 'SENTENCES' }

type PageEvent = RoundEvent | { type: 'start'; requests: ReadRequest[] } | { type: 'stop' }

function pageReducer(s: RoundState | null, e: PageEvent): RoundState | null {
  if (e.type === 'start') return startRound(e.requests)
  if (e.type === 'stop') return null
  return s ? roundReducer(s, e) : s
}

export interface ReadPageProps {
  /** Builds a round from a child's progress. Tests inject fixed rounds. */
  makeRound?: (progress: ReadProgress) => ReadRequest[]
}

const randomRound = (progress: ReadProgress) => pickRequests(progress, Math.random)

export function ReadPage({ makeRound = randomRound }: ReadPageProps) {
  const { children: crew } = useFamily()
  const { soundEnabled } = useAppSettings()
  const stars = useStars()
  const { creatureFor } = useCreature()
  const { progressFor, saveRound } = useReadProgress()
  const [wins, setWins] = usePersistentState<Record<string, string[]>>('st_read_wins', {})
  const [playerId, setPlayerId] = useState<string | null>(crew[0]?.id ?? null)
  const [round, dispatch] = useReducer(pageReducer, null)
  const [lit, setLit] = useState<number[]>([])
  const [chomp, setChomp] = useState(0)
  // Frozen when the round starts, so the celebration doesn't flip once the win is recorded.
  const [paysStars, setPaysStars] = useState(false)
  const roundIdRef = useRef('')
  const completedRef = useRef<string | null>(null)
  const requestKeyRef = useRef<string | null>(null)

  const request = round && round.phase !== 'done' ? currentRequest(round) : null
  const phase = round?.phase ?? null
  const index = round?.index ?? -1
  const wrongTaps = round?.wrongTaps ?? 0
  const requestKey = round ? `${roundIdRef.current}:${index}` : null
  const requestPhoneme = request?.stage === 'sounds' ? request.phoneme : null

  useEffect(() => {
    requestKeyRef.current = requestKey
  }, [requestKey])

  // Move on once the right/wrong beat has played.
  useEffect(() => {
    if (phase !== 'right' && phase !== 'wrong') return
    const t = setTimeout(() => dispatch({ type: 'feedbackDone' }), phase === 'right' ? RIGHT_MS : WRONG_MS)
    return () => clearTimeout(t)
  }, [phase, index, wrongTaps])

  // Each new request: clear hint highlights; at the letter stage, play the sound once.
  useEffect(() => {
    if (!requestKey) return
    setLit([])
    if (requestPhoneme) void playClip(requestPhoneme)
  }, [requestKey, requestPhoneme])

  // A completed round: record progress, pay stars once per child per day, celebrate.
  useEffect(() => {
    if (!round || round.phase !== 'done' || !playerId) return
    if (completedRef.current === roundIdRef.current) return
    completedRef.current = roundIdRef.current
    saveRound(playerId, round.results, roundIdRef.current)
    CBSound.play('fanfare')
    const date = todayIso()
    if (paysStars && !(wins[date] ?? []).includes(playerId)) {
      stars.addBonusStars(playerId, WIN_STARS, dowOf(), date)
      setWins((prev) => ({ ...prev, [date]: [...(prev[date] ?? []), playerId] }))
    }
  }, [round, playerId, paysStars, wins, stars, saveRound, setWins])

  // Leaving mid-sentence shouldn't keep talking over the next screen.
  useEffect(() => () => stopSpeaking(), [])

  const creature = playerId ? creatureFor(playerId) : undefined
  const species = speciesFor(creature?.speciesKey ?? 'gearwolf')
  const mood = phase === 'right' ? 'eat' : phase === 'done' ? 'celebrate' : 'idle'

  function say(text: string) {
    speak(text, { enabled: soundEnabled })
  }

  function choosePlayer(id: string) {
    if (id === playerId) return
    setPlayerId(id)
    dispatch({ type: 'stop' }) // switching child abandons the round: nothing is recorded
    stopSpeaking()
  }

  function play() {
    if (!playerId) return
    unlockAudio() // inside the tap: iOS only unlocks audio during a gesture
    preloadClips(PHONEMES)
    roundIdRef.current = newId('round')
    setPaysStars(!(wins[todayIso()] ?? []).includes(playerId))
    dispatch({ type: 'start', requests: makeRound(progressFor(playerId)) })
  }

  /** After a right answer, say what was just read. */
  function reinforce(req: ReadRequest) {
    if (req.stage === 'sounds') {
      const word = (req.choices[req.answer] as PictureChoice).word
      void playClip(req.phoneme).then(() => say(word))
    } else if (req.stage === 'words') {
      say(req.word.text)
    } else {
      say(sentenceText(req.sentence))
    }
  }

  function hint(req: ReadRequest, wrong: Choice) {
    if (req.stage === 'sounds') {
      void playClip(req.phoneme)
    } else if (req.stage === 'words') {
      const key = requestKey
      void playSequence(soundOut(req.word), SOUND_OUT_GAP_MS, (i) => {
        if (requestKeyRef.current === key) setLit([i])
      }).then(() => {
        if (requestKeyRef.current === key) setLit([])
      })
    } else if (wrong.kind === 'scene') {
      const positions = sentenceHint(req.sentence, wrong)
      const words = sentenceText(req.sentence).split(' ')
      setLit(positions)
      say(positions.map((k) => words[k]).join(' '))
    }
  }

  function tapChoice(i: number) {
    if (!round || round.phase !== 'asking' || round.disabled.includes(i)) return
    const req = currentRequest(round)
    dispatch({ type: 'tap', choice: i })
    setLit([])
    if (i === req.answer) {
      CBSound.play('pop')
      setChomp((n) => n + 1)
      reinforce(req)
    } else {
      CBSound.play('nope')
      hint(req, req.choices[i])
    }
  }

  function touchLetter(i: number) {
    if (request?.stage === 'words') void playClip(phonemeOf(request.word.text[i]))
  }

  function touchWord(i: number) {
    if (request?.stage === 'sentences') say(sentenceText(request.sentence).split(' ')[i])
  }

  function replay() {
    if (request?.stage === 'sounds') void playClip(request.phoneme)
  }

  function cardState(i: number): CardState {
    if (!round) return 'idle'
    if (round.tapped === i && round.phase === 'right') return 'gobbled'
    if (round.tapped === i && round.phase === 'wrong') return 'spat'
    if (round.disabled.includes(i)) return 'disabled'
    return 'idle'
  }

  return (
    <div data-testid="read-page" className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-center gap-2" role="group" aria-label="Player">
        {crew.map((c) => {
          const sp = speciesFor(creatureFor(c.id)?.speciesKey ?? 'gearwolf')
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => choosePlayer(c.id)}
              aria-pressed={playerId === c.id}
              aria-label={`Play as ${c.name}`}
              title={c.name}
              className="flex h-16 w-16 items-center justify-center"
            >
              <CBCrewDot
                child={c}
                size={52}
                ring={playerId === c.id ? MC.gold : MC.ink}
                companion={{ idle: clipFor(sp, 'idle'), celebrate: clipFor(sp, 'celebrate'), emoji: sp.emoji }}
              />
            </button>
          )
        })}
        {playerId && <span className="ml-auto font-display text-sm text-mc-mute">{STAGE_LABEL[progressFor(playerId).stage]}</span>}
      </div>

      {crew.length === 0 && <p className="text-center font-body text-mc-mute">Add a hero in Family HQ to start reading.</p>}

      {request && <Sign request={request} lit={lit} onLetter={touchLetter} onWord={touchWord} onReplay={replay} />}

      <Companion species={species} name={creature?.name} mood={mood} chompKey={chomp} />

      {round && request && (
        <div className="flex flex-wrap justify-center gap-4" role="group" aria-label="Choices">
          {request.choices.map((choice, i) => (
            <ChoiceCard key={`${requestKey}-${i}`} choice={choice} state={cardState(i)} onTap={() => tapChoice(i)} />
          ))}
        </div>
      )}

      {phase === 'done' && (
        <p role="status" className="text-center font-display text-3xl text-mc-ink">
          {paysStars ? `YUM! ★ +${WIN_STARS}` : 'YUM! NICE READING!'}
        </p>
      )}

      {(phase === null || phase === 'done') && playerId && (
        <div className="flex justify-center">
          <button type="button" onClick={play} className="h-20 min-w-48 px-8 font-display text-3xl text-mc-ink" style={mcPanel({ background: MC.gold })}>
            {phase === 'done' ? '▶ PLAY AGAIN' : '▶ PLAY'}
          </button>
        </div>
      )}

      {phase === 'done' && paysStars && <CBConfetti />}
    </div>
  )
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx vitest run src/features/read/ReadPage.test.tsx`
Expected: PASS (10 tests).

- [ ] **Step 5: Register the mini-app**

`src/types.ts` — replace

```ts
export type MiniAppId = 'quests' | 'focus' | 'days' | 'creature'
```

with

```ts
export type MiniAppId = 'quests' | 'focus' | 'days' | 'creature' | 'read'
```

`src/contexts/AppSettingsContext.tsx` — replace

```ts
const ALL_MINI_APPS: MiniAppId[] = ['quests', 'focus', 'days', 'creature']
```

with

```ts
const ALL_MINI_APPS: MiniAppId[] = ['quests', 'focus', 'days', 'creature', 'read']
```

`src/features/shell/navItems.ts` — after the `creature:` entry add:

```ts
  read: { id: 'read', label: 'Read', icon: '📖', path: '/read' },
```

`src/features/family-hq/FamilyHqPage.tsx` — replace

```ts
const MINI_APP_LABELS: Record<MiniAppId, string> = { quests: '🚀 Quests', focus: '⏱️ Focus', days: '🗓️ Days', creature: '🐾 Creature' }
```

with

```ts
const MINI_APP_LABELS: Record<MiniAppId, string> = {
  quests: '🚀 Quests',
  focus: '⏱️ Focus',
  days: '🗓️ Days',
  creature: '🐾 Creature',
  read: '📖 Read',
}
```

`src/App.tsx` — add `import { ReadPage } from './features/read/ReadPage'` next to the `SoundsPage` import, and after `{ path: 'creature', element: <CreaturePage /> },` add:

```tsx
            { path: 'read', element: <ReadPage /> },
```

- [ ] **Step 6: Update the two tests that list every mini-app**

`src/contexts/AppSettingsContext.test.tsx`, in `toggles mini-apps but refuses to disable the last one`, after `act(() => result.current.toggleMiniApp('creature'))` add:

```ts
    act(() => result.current.toggleMiniApp('read'))
```

`src/features/family-hq/FamilyHqPage.test.tsx`, in `mini-apps tab: toggles are disabled without parent mode and cannot disable the last one`, after `await user.click(screen.getByRole('button', { name: /creature/i }))` add:

```ts
    await user.click(screen.getByRole('button', { name: /📖 read/i }))
```

- [ ] **Step 7: Run the affected suites, typecheck and lint**

Run: `npx vitest run src/features/read src/contexts/AppSettingsContext.test.tsx src/features/family-hq src/features/shell && npm run typecheck && npm run lint`
Expected: all PASS, exit 0.

- [ ] **Step 8: Commit**

```bash
git add src/features/read/ReadPage.tsx src/features/read/ReadPage.test.tsx src/types.ts src/contexts/AppSettingsContext.tsx src/contexts/AppSettingsContext.test.tsx src/features/shell/navItems.ts src/features/family-hq/FamilyHqPage.tsx src/features/family-hq/FamilyHqPage.test.tsx src/App.tsx
git commit -m "feat(read): Read & Feed page, registered as mini-app #6"
```

---

### Task 15: Family HQ reading levels

**Files:**
- Create: `src/features/family-hq/ReadingLevels.tsx`
- Test: `src/features/family-hq/ReadingLevels.test.tsx`
- Modify: `src/features/family-hq/FamilyHqPage.tsx` (render it in the Mini-apps tab)

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/family-hq/ReadingLevels.test.tsx
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { ReadingLevels } from './ReadingLevels'
import { AppProviders } from '../../contexts/AppProviders'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { WORDS } from '../../lib/read/content/words'
import type { Child } from '../../types'

const AVA: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const BO: Child = { id: 'kidB', name: 'Bo', avatar: 'data:,', color: '#d6532b' }

let settingsApi: ReturnType<typeof useAppSettings>
function Harness() {
  settingsApi = useAppSettings()
  return <ReadingLevels />
}

function renderLevels() {
  localStorage.setItem('st_children', JSON.stringify([AVA, BO]))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
  return render(
    <AppProviders>
      <Harness />
    </AppProviders>,
  )
}

function enterParentMode() {
  act(() => {
    settingsApi.enterParentMode('1234')
  })
}

const stored = () => JSON.parse(localStorage.getItem('st_read_progress')!)

beforeEach(() => {
  localStorage.clear()
})

describe('ReadingLevels', () => {
  it("shows each child's level and progress; changing it needs parent mode", () => {
    localStorage.setItem(
      'st_read_progress',
      JSON.stringify({ kidA: { stage: 'words', unlocked: 1, firstTry: { 'word-cat': ['a', 'b', 'c'] } } }),
    )
    renderLevels()
    expect(screen.getByRole('button', { name: 'Ava: Words' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(`knows 1 of ${WORDS.length} words`)).toBeInTheDocument()
    expect(screen.getByText('knows 0 of 26 sounds')).toBeInTheDocument() // Bo is new: letter sounds
    expect(screen.getByRole('button', { name: 'Bo: Sentences' })).toBeDisabled()
  })

  it('a parent can move a child to another level (persisted)', async () => {
    const user = userEvent.setup()
    renderLevels()
    enterParentMode()
    await user.click(screen.getByRole('button', { name: 'Bo: Sentences' }))
    expect(screen.getByRole('button', { name: 'Bo: Sentences' })).toHaveAttribute('aria-pressed', 'true')
    expect(stored().kidB).toMatchObject({ stage: 'sentences', unlocked: 1 })
  })

  it("tapping a child's current level keeps their unlocks", async () => {
    localStorage.setItem('st_read_progress', JSON.stringify({ kidA: { stage: 'words', unlocked: 3, firstTry: {} } }))
    const user = userEvent.setup()
    renderLevels()
    enterParentMode()
    await user.click(screen.getByRole('button', { name: 'Ava: Words' }))
    expect(stored().kidA.unlocked).toBe(3)
  })
})
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run src/features/family-hq/ReadingLevels.test.tsx`
Expected: FAIL — `Failed to resolve import "./ReadingLevels"`.

- [ ] **Step 3: Write the panel**

```tsx
// src/features/family-hq/ReadingLevels.tsx
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useReadProgress } from '../../hooks/useReadProgress'
import { knownCount } from '../../lib/read/mastery'
import { stageTotal } from '../../lib/read/groups'
import { STAGES, type Stage } from '../../lib/read/types'
import { CBCaption } from '../../design-system'

const LEVEL: Record<Stage, string> = { sounds: 'Letters', words: 'Words', sentences: 'Sentences' }
const UNIT: Record<Stage, string> = { sounds: 'sounds', words: 'words', sentences: 'sentences' }

/** Family HQ → Mini-apps: each child's Read & Feed level (parent mode) and one line of progress. */
export function ReadingLevels() {
  const { children: crew } = useFamily()
  const { parentMode } = useAppSettings()
  const { progressFor, setStage } = useReadProgress()

  return (
    <div className="mt-4">
      <CBCaption rot={-1}>READING LEVELS</CBCaption>
      <div className="mt-2 flex flex-col gap-2" role="group" aria-label="Reading levels">
        {crew.map((c) => {
          const p = progressFor(c.id)
          return (
            <div key={c.id} className="flex flex-wrap items-center gap-2 border-[3px] border-cb-ink bg-cb-paper-hi px-3 py-2">
              <span className="min-w-20 font-display">{c.name}</span>
              {STAGES.map((stage) => (
                <button
                  key={stage}
                  type="button"
                  disabled={!parentMode}
                  aria-pressed={p.stage === stage}
                  aria-label={`${c.name}: ${LEVEL[stage]}`}
                  // Re-tapping the current level must not reset its unlocks.
                  onClick={() => p.stage !== stage && setStage(c.id, stage)}
                  className={`border-[3px] border-cb-ink px-3 py-2 font-display disabled:opacity-40 ${p.stage === stage ? 'bg-cb-yellow' : 'bg-cb-paper-hi'}`}
                >
                  {LEVEL[stage]}
                </button>
              ))}
              <span className="font-body text-sm">
                knows {knownCount(p)} of {stageTotal(p.stage)} {UNIT[p.stage]}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Show it in the Mini-apps tab**

In `src/features/family-hq/FamilyHqPage.tsx`, add `import { ReadingLevels } from './ReadingLevels'` with the other imports, then replace

```tsx
                {set.emoji} {set.label}
              </button>
            ))}
          </div>
        </div>
      )}
```

with

```tsx
                {set.emoji} {set.label}
              </button>
            ))}
          </div>

          <ReadingLevels />
        </div>
      )}
```

- [ ] **Step 5: Run the tests to see them pass**

Run: `npx vitest run src/features/family-hq`
Expected: PASS (ReadingLevels 3 + existing Family HQ tests).

- [ ] **Step 6: Commit**

```bash
git add src/features/family-hq/ReadingLevels.tsx src/features/family-hq/ReadingLevels.test.tsx src/features/family-hq/FamilyHqPage.tsx
git commit -m "feat(read): reading levels in Family HQ"
```

---

### Task 16: The remaining clips, the clip test, offline caching (needs `OPENAI_API_KEY`)

**Files:**
- Create: `public/sounds/phonics/*.mp3` (the other 19), update `manifest.json`
- Test: `src/lib/read/content/clips.test.ts`
- Modify: `vite.config.ts` (`includeAssets`)

If `OPENAI_API_KEY` is not set, skip this task and report it as blocked on the key. Without clips the game still runs (sounds are silent, visual hints still work), so everything else can ship. Do not add the clip test without the clips — it would fail.

- [ ] **Step 1: Generate the rest**

If Task 5 ran, generate only the 19 sounds it didn't make (so the clips Leon may already have heard don't change):

Run: `node scripts/phonics/generate.mjs --only s,a,i,n,m,o,e,u,r,h,f,l,j,v,w,ks,y,z,kw`
Expected: 19 `ok` lines, exit 0.

If Task 5 was skipped, run `node scripts/phonics/generate.mjs --all` instead (25 `ok` lines).

- [ ] **Step 2: Check lengths**

Run: `for f in public/sounds/phonics/*.mp3; do printf "%s " "$(basename "$f")"; ffprobe -v error -show_entries format=duration -of csv=p=0 "$f"; done`
Expected: 25 files. Short sounds (b d g k p t j h w y) ≤ 0.2 s, `kw` ≤ 0.27 s, vowels ≤ 0.45 s, long sounds ≤ 0.75 s.

- [ ] **Step 3: Write the clip test**

```ts
// src/lib/read/content/clips.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PHONEMES } from './letters'

const dir = join(process.cwd(), 'public', 'sounds', 'phonics')

describe('phonics clips', () => {
  it('has a clip and a manifest entry for every phoneme', () => {
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
    for (const id of PHONEMES) {
      expect(existsSync(join(dir, `${id}.mp3`)), `${id}.mp3`).toBe(true)
      expect(manifest[id]?.id, `manifest entry for ${id}`).toBe(id)
    }
  })
})
```

Run: `npx vitest run src/lib/read/content/clips.test.ts`
Expected: PASS.

- [ ] **Step 4: Precache the clips for offline play**

In `vite.config.ts`, replace

```ts
      includeAssets: ['apple-touch-icon.png'],
```

with

```ts
      includeAssets: ['apple-touch-icon.png', 'sounds/phonics/*.mp3'],
```

Run: `npm run build && grep -o 'sounds/phonics/[a-z]*\.mp3' dist/sw.js | sort -u | wc -l`
Expected: build exit 0, then `25`.

- [ ] **Step 5: Commit**

```bash
git add public/sounds/phonics src/lib/read/content/clips.test.ts vite.config.ts
git commit -m "feat(read): all 25 phonics clips, precached for offline play"
```

---

### Task 17: Glossary

**Files:**
- Modify: `CONTEXT.md`

- [ ] **Step 1: Update the glossary**

Replace

```md
- **Daily jar** — the day's earned-star total: task stars + Focus/Days bonus stars.
```

with

```md
- **Daily jar** — the day's earned-star total: task stars + Focus/Days/Read bonus stars.
```

Replace

```md
- **Bonus star event** — a Focus mission or Days-game award; unified in one table.
```

with

```md
- **Bonus star event** — a Focus mission, Days-game or Read & Feed award; unified in one table.
```

Replace

```md
- **Mini-app** — an optional surface in the nav: Quests, Focus, Days (≥1 must stay enabled).
```

with

```md
- **Mini-app** — an optional surface in the nav: Quests, Focus, Days, Creature, Read (≥1 must stay enabled).
```

After the line that starts `- **Days ("Time Explorer")**`, add:

```md
- **Read & Feed** — a phonics mini-app: the child reads a request (a letter sound, a word or a
  sentence) and feeds the matching picture to their companion. Per-child levels (Letters →
  Words → Sentences) unlock by mastery; the first round per child per day pays 5 stars.
```

- [ ] **Step 2: Commit**

```bash
git add CONTEXT.md
git commit -m "docs(read): Read & Feed in the glossary"
```

---

### Task 18: Verify, open the PR, report

**Files:** none new.

- [ ] **Step 1: Run every required check and keep the exit codes**

```bash
npm run delivery:check; echo "delivery:check exit=$?"
npm run typecheck; echo "typecheck exit=$?"
npm run lint; echo "lint exit=$?"
npm test; echo "test exit=$?"
npm run build; echo "build exit=$?"
```

Expected: five `exit=0` lines. Keep the `Tests  N passed` line from `npm test` for the PR. A failure is a failure: fix it, don't report around it.

- [ ] **Step 2: Browser pass**

Use the Browser pane: `preview_start` with name `dev` (from `.claude/launch.json`). The app runs in local mode without Supabase variables.

1. Seed one child in the page's console, then reload:
   `localStorage.setItem('st_children', JSON.stringify([{ id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }])); location.reload()`
   (If a login screen appears, read `src/features/auth/RequireAuth.tsx` for the local-mode path.)
2. `resize_window` to 768×1024, navigate to `/read`, tap **▶ PLAY**.
3. In the console, check, and record each result:
   - no page scroll: `document.documentElement.scrollHeight <= innerHeight` → `true`
   - touch targets: `[...document.querySelectorAll('[data-testid=read-page] button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width < 64 || r.height < 64).length` → `0`
4. Play one round (at the letter stage the right picture's word starts with the letter shown; the card's accessible name is the word). Confirm the status line reads `YUM! ★ +5`.
5. `read_console_messages` with `onlyErrors: true` → none.
6. `resize_window` 320×568: `document.documentElement.scrollWidth <= innerWidth` → `true`.
7. Navigate to `/family` → MINI-APPS tab: the READING LEVELS row for Ava shows a "knows …" line.
8. Navigate to `/sounds`: 26 `Play` buttons.
9. `resize_window` preset `desktop` to reset.

Say plainly in the PR what you could not check: you cannot hear audio or judge how it looks; the gobble/chomp animation timing is unverified by eye.

- [ ] **Step 3: Push and open the PR**

```bash
git push -u origin claude/read-and-feed
```

Write the PR body to `"$(git rev-parse --git-dir)/PR_BODY.md"` (inside git's own directory, so it can never be staged), then run `gh pr create --base main --head claude/read-and-feed --title "feat(read): Read & Feed phonics mini-game (mini-app #6)" --body-file "$(git rev-parse --git-dir)/PR_BODY.md"`. The body contains:

- **What:** one paragraph from the spec's Problem and Decisions, links to the spec and plan.
- **Rules kept:** pre-reader first, tap only, no fail state, stars like Days, no DB change.
- **Existing installs:** the game is off on the family iPad until a parent turns it on in **Family HQ → Mini-apps → 📖 Read** — which is also the listen gate.
- **Verification:** the five exit codes and the test count from Step 1; the browser results from Step 2; what was not verified.
- **Blocked (if any):** Tasks 5/16 skipped for lack of `OPENAI_API_KEY`.
- **Conflicts to expect:** PRs #98 / #99 / #100 touch the same registry lines (`MiniAppId`, `ALL_MINI_APPS`, nav, labels, routes) and `index.html`; resolve on rebase, whichever lands second.
- **Risk:** Medium (`src/`, `public/`, `scripts/`, `index.html`, `vite.config.ts`; no database, auth or migration). Kill switch `auto_merge_enabled: false` → held for Leon to merge.
- **Undo:** `git revert <merge-sha>` after merge.
- **Follow-ups:** Supabase sync (`READ` in `bonus_source`), an sh/ch/th level, recorded clips if any AI sound is poor.
- End with the PR attribution line your harness specifies.

- [ ] **Step 4: Report in chat (not in a file)**

Your final message states: the PR link; the five exit codes and test count; what is blocked and on what (the key); the listen ask — "open `/sounds`, tap b d g k p t, about two minutes: clean sounds or 'buh, duh'?"; that turning the game on in Family HQ is his gate; and that merging is his call because of the kill switch.

---

## Amendments made during the build (2026-10-07/08)

The task text above is the plan as written. Reviews during the build changed the shipped code; the spec (`docs/superpowers/specs/2026-10-07-read-and-feed-design.md`) was updated to match. Deviations, by task:

| Task | Change | Commit |
|---|---|---|
| 2 | `playClip` settles even if the AudioContext never plays (timer + `stop()`); clip ids typed `PhonemeId`; `getAudioContext()` also resumes Safari's `interrupted` state; mute re-checked after loading; stronger tests | `2acc1c1` |
| 3 | Generator writes the manifest after each clip, trims silence at both edges, requires `--only`/`--all`, checks for ffmpeg up front, documents exporting the key with `read -rs` | `1337b02` |
| 4 | `SoundsPage`'s `play` takes a `PhonemeId` | `8b6c1d5` |
| 6 | Pictures kids name differently replaced (alligator → crocodile, nut/net → ninja, gift → ghost, sock → snail, hen → helicopter, cup is ☕, mug dropped); `Picture.aka` + `namesOf`/`soundsLike`; s06 "on the bag", s11 "in the tub"; stricter content tests | `b4291d7`, `59df2c9` |
| 7–9 | Word groups split into near-equal chunks of ≤ 6 (`letterGroupOf` replaces `wordGroupIndex`); `unlocked` clamped for stale data; 3-round cap and scene edge tests | `12fc507` |
| 10–11 | Distractors exclude any picture that `soundsLike` the target; a same-first-letter word is always a word distractor; /k/ never offers /kw/; single-name pictures preferred as right answers; *in* only with containers; reducer ignores invalid taps and an empty round starts done | `b2ada2d` |
| 13 | Cards 152 px; *in* layout shows the animal's top half; the big letter is a button; keyboard activation; no selection/callout on hold; chomp on a sprite-sized wrapper | `ef76615` |
| 14 | `primeSpeech()` in the PLAY tap; `speak()` reports `onEnd`; `stopClips()`; beats wait for their audio (cap 4 s); audio stops on PLAY/switch/leave; speech uses the current sound setting; confetti on every finished round; empty-round guard | `599f523`, `1fc9ede`, `3c838f3` |
| 15, 17 | Level buttons wrap together; stronger levels test; glossary note that `READ` joins `bonus_source` with BAK-141 | `559803f` |
| 16 | Split: **16a** (precache glob for clips + Google Fonts runtime caching) shipped in `84aabb4`; **16** (generate the clips + clip test) is blocked on `OPENAI_API_KEY`, as is **Task 5** (the spike) | `84aabb4` |
| final review | `playSequence` holds the last step for one gap (the last letter now lights when muted); `placeAt` clears the placed and later stages' history so a move back sticks (Task 8's "History is kept" no longer holds); `useReadProgress` tolerates corrupt or newer saved progress | `690e406`, `cb76921`, `bdd82f2` |

### Remaining work (needs `OPENAI_API_KEY`)

1. Export the key without leaving it in shell history: `read -rs OPENAI_API_KEY && export OPENAI_API_KEY`.
2. Spike: `node scripts/phonics/generate.mjs --only b,d,g,k,p,t`, then listen on `/sounds`. If they sound like "buh, duh", adjust `input`/`INSTRUCTIONS`, try `--voice`, shorten `trimMs`, or drop in recordings.
3. The rest: `node scripts/phonics/generate.mjs --only s,a,i,n,m,o,e,u,r,h,f,l,j,v,w,ks,y,z,kw`.
4. Check the x clip has no leading pause: `ffmpeg -hide_banner -i public/sounds/phonics/ks.mp3 -af silencedetect=n=-45dB:d=0.02 -f null - 2>&1 | grep silence_start` prints nothing.
5. Add `src/lib/read/content/clips.test.ts` (Task 16 Step 3), run the checks, and confirm `npm run build && grep -o 'sounds/phonics/[a-z]*\.mp3' dist/sw.js | sort -u | wc -l` prints `25`.
