# Creature Companion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Creature" mini-app where each child adopts, names, and cares for one Tamagotchi-style pixel-sprite companion by spending stars on Feed/Clean/Train actions against real-time-decaying hunger/cleanliness/energy stats.

**Architecture:** Pure derived-stat logic in `src/lib/creature.ts` (TDD, the `stars.ts` twin); persisted state via the `usePersistentState` localStorage seam (`st_creatures`, `st_creature_care`) exactly like the Star Shop's `st_purchases` — the BAK-141 Supabase adapter later replaces the seam. A generic `CBSprite` pixel-sprite player joins the design system; the feature registers as a fourth toggleable mini-app.

**Tech Stack:** React 18 + TypeScript + Tailwind v4, Vitest + React Testing Library, existing Comic Book design system (`cbPanel`, `CBDots`, `CBCaption`, `CBCrewDot`, `CBBurst`), `CBSound` Web-Audio cues, React Router v6.

**Spec:** `docs/superpowers/specs/2026-07-15-creature-companion-design.md`

**Verification commands (run per task where stated):**
- `npm test` — Vitest, all tests
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` — ESLint
- `npm run build` — typecheck + vite build

---

## File map

| File | Action | Responsibility |
|---|---|---|
| `src/types.ts` | Modify | Add `Creature`, `CareAction`, `CreatureCareEvent`; widen `MiniAppId` (Task 7 only) |
| `src/lib/creature.ts` | Create | Pure economy/decay/mood logic + constants (TDD) |
| `src/lib/creature.test.ts` | Create | TDD tests for the above |
| `src/design-system/CBSprite.tsx` | Create | Generic pixel sprite-sheet player (panel-framed, reduced-motion-safe, emoji fallback) |
| `src/design-system/CBSprite.test.tsx` | Create | Sprite player tests |
| `src/design-system/index.ts` | Modify | Export `CBSprite` |
| `src/features/creature/species.ts` | Create | Static starter-species registry (clip metadata, like `rewards.ts`) |
| `src/features/creature/species.test.ts` | Create | Registry integrity tests |
| `src/hooks/useCreature.ts` | Create | Persisted creature + care-event state, ticking clock, derived stats |
| `src/hooks/useCreature.test.tsx` | Create | Hook tests |
| `src/features/creature/StarterPicker.tsx` | Create | First-run species choice + naming |
| `src/features/creature/CreaturePage.tsx` | Create | Main care screen (stacked layout) |
| `src/features/creature/CreaturePage.test.tsx` | Create | Page behaviour tests |
| `src/contexts/AppSettingsContext.tsx` | Modify | Add `'creature'` to `ALL_MINI_APPS` |
| `src/features/shell/navItems.ts` | Modify | Add creature nav entry |
| `src/features/family-hq/FamilyHqPage.tsx` | Modify | Add creature toggle label |
| `src/App.tsx` | Modify | Add `/creature` route |

Sprite art note: real animated sheets are authored by Leon later. `CBSprite` renders a
large emoji fallback whenever a sheet URL fails to load (or is empty), so every task here
ships and tests without a single PNG existing. Dropping finished art into
`public/sprites/<species>/` + updating `species.ts` metadata is a data change, no code.

---

### Task 1: Creature domain types + decay math (TDD)

**Files:**
- Modify: `src/types.ts` (append after the `Purchase` interface block, do NOT touch `MiniAppId` yet)
- Create: `src/lib/creature.ts`
- Test: `src/lib/creature.test.ts`

- [ ] **Step 1.1: Add domain types to `src/types.ts`**

Append after the `Purchase` interface (around line 62), before `RewardCategory`:

```typescript
export type CareAction = 'feed' | 'clean' | 'train'

/** A child's companion creature. One per child in v1; the shape allows more later. */
export interface Creature {
  id: string
  childId: string
  speciesKey: string
  name: string
  /** ISO timestamp — also the decay origin for stats never cared for. */
  createdAt: string
}

/** Append-only care log entry. Stats are derived from these, never stored. */
export interface CreatureCareEvent {
  id: string
  creatureId: string
  action: CareAction
  /** ISO timestamp. */
  at: string
}
```

- [ ] **Step 1.2: Write the failing tests**

Create `src/lib/creature.test.ts`:

```typescript
import { describe, expect, it } from 'vitest'
import {
  CARE_COSTS,
  DECAY_HOURS,
  LOW_STAT_THRESHOLD,
  STAT_FOR_ACTION,
  computeStat,
  computeStats,
  moodFor,
} from './creature'
import type { Creature, CreatureCareEvent } from '../types'

const T0 = '2026-07-15T08:00:00.000Z'

function hoursAfter(iso: string, h: number): string {
  return new Date(Date.parse(iso) + h * 3_600_000).toISOString()
}

const creature: Creature = {
  id: 'cr_1',
  childId: 'c1',
  speciesKey: 'ember',
  name: 'Blaze',
  createdAt: T0,
}

function careEvent(action: CreatureCareEvent['action'], at: string): CreatureCareEvent {
  return { id: `ev_${action}_${at}`, creatureId: 'cr_1', action, at }
}

describe('constants', () => {
  it('actions map onto their stats', () => {
    expect(STAT_FOR_ACTION).toEqual({ feed: 'hunger', clean: 'cleanliness', train: 'energy' })
  })

  it('costs match the spec (feed 2, clean 2, train 3)', () => {
    expect(CARE_COSTS).toEqual({ feed: 2, clean: 2, train: 3 })
  })
})

describe('computeStat', () => {
  it('is 100 immediately after care', () => {
    expect(computeStat(T0, T0, 24)).toBe(100)
  })

  it('decays linearly to 0 over the configured hours', () => {
    expect(computeStat(T0, hoursAfter(T0, 12), 24)).toBe(50)
    expect(computeStat(T0, hoursAfter(T0, 24), 24)).toBe(0)
  })

  it('clamps at 0 after the decay window', () => {
    expect(computeStat(T0, hoursAfter(T0, 48), 24)).toBe(0)
  })

  it('clamps at 100 if the care timestamp is in the future (clock skew)', () => {
    expect(computeStat(hoursAfter(T0, 1), T0, 24)).toBe(100)
  })
})

describe('computeStats', () => {
  it('uses createdAt as the decay origin when there are no care events', () => {
    const stats = computeStats(creature, [], hoursAfter(T0, DECAY_HOURS.hunger))
    expect(stats.hunger).toBe(0)
  })

  it('uses the most recent matching care event per stat', () => {
    const events = [
      careEvent('feed', hoursAfter(T0, 1)),
      careEvent('feed', hoursAfter(T0, 5)), // most recent feed
      careEvent('clean', hoursAfter(T0, 2)),
    ]
    const now = hoursAfter(T0, 5)
    const stats = computeStats(creature, events, now)
    expect(stats.hunger).toBe(100) // fed right now
    expect(stats.cleanliness).toBeLessThan(100) // cleaned 3h ago
    expect(stats.energy).toBeLessThan(stats.cleanliness) // never trained, decaying since T0
  })

  it('ignores events belonging to other creatures', () => {
    const foreign: CreatureCareEvent = { id: 'x', creatureId: 'cr_OTHER', action: 'feed', at: hoursAfter(T0, 5) }
    const stats = computeStats(creature, [foreign], hoursAfter(T0, 5))
    expect(stats.hunger).toBeLessThan(100)
  })
})

describe('moodFor', () => {
  it('is happy when every stat is above the low threshold', () => {
    expect(moodFor({ hunger: 100, cleanliness: 100, energy: 100 })).toBe('happy')
    expect(moodFor({ hunger: LOW_STAT_THRESHOLD + 1, cleanliness: 50, energy: 50 })).toBe('happy')
  })

  it('reflects the lowest low stat', () => {
    expect(moodFor({ hunger: 10, cleanliness: 80, energy: 80 })).toBe('hungry')
    expect(moodFor({ hunger: 80, cleanliness: 10, energy: 80 })).toBe('dirty')
    expect(moodFor({ hunger: 80, cleanliness: 80, energy: 10 })).toBe('tired')
  })

  it('breaks ties in priority order hunger > cleanliness > energy', () => {
    expect(moodFor({ hunger: 0, cleanliness: 0, energy: 0 })).toBe('hungry')
    expect(moodFor({ hunger: 50, cleanliness: 0, energy: 0 })).toBe('dirty')
  })
})
```

- [ ] **Step 1.3: Run tests to verify they fail**

Run: `npm test -- src/lib/creature.test.ts`
Expected: FAIL — `Cannot find module './creature'` (or equivalent resolve error).

- [ ] **Step 1.4: Write the implementation**

Create `src/lib/creature.ts`:

```typescript
// Pure creature-care economy. The stars.ts twin: no React, no persistence — stats are
// always derived from the append-only care-event log, never stored.

import type { CareAction, Creature, CreatureCareEvent } from '../types'

export type CreatureStatKey = 'hunger' | 'cleanliness' | 'energy'

export interface CreatureStats {
  hunger: number
  cleanliness: number
  energy: number
}

export type CreatureMood = 'happy' | 'hungry' | 'dirty' | 'tired'

/** Star cost per care action (flat, v1). */
export const CARE_COSTS: Record<CareAction, number> = { feed: 2, clean: 2, train: 3 }

/** Which stat each action restores to full. */
export const STAT_FOR_ACTION: Record<CareAction, CreatureStatKey> = {
  feed: 'hunger',
  clean: 'cleanliness',
  train: 'energy',
}

/** Hours for a stat to fall 100 → 0 untouched. Staggered so needs don't empty in lockstep. */
export const DECAY_HOURS: Record<CreatureStatKey, number> = {
  hunger: 24,
  cleanliness: 36,
  energy: 48,
}

/** Below this a stat drags the creature's mood down. */
export const LOW_STAT_THRESHOLD = 30

export const STAT_MAX = 100

/** Linear decay from 100 at `lastCaredAtIso` to 0 after `decayHours`, clamped both ends. */
export function computeStat(lastCaredAtIso: string, nowIso: string, decayHours: number): number {
  const hoursSince = (Date.parse(nowIso) - Date.parse(lastCaredAtIso)) / 3_600_000
  const value = STAT_MAX - (STAT_MAX / decayHours) * hoursSince
  return Math.max(0, Math.min(STAT_MAX, value))
}

/** All three stats, derived from the most recent matching care event (or createdAt). */
export function computeStats(creature: Creature, events: CreatureCareEvent[], nowIso: string): CreatureStats {
  const lastFor = (action: CareAction): string => {
    let last = creature.createdAt
    for (const e of events) {
      if (e.creatureId === creature.id && e.action === action && Date.parse(e.at) > Date.parse(last)) last = e.at
    }
    return last
  }
  return {
    hunger: computeStat(lastFor('feed'), nowIso, DECAY_HOURS.hunger),
    cleanliness: computeStat(lastFor('clean'), nowIso, DECAY_HOURS.cleanliness),
    energy: computeStat(lastFor('train'), nowIso, DECAY_HOURS.energy),
  }
}

/** Mood = worst low stat, ties broken hunger > cleanliness > energy; happy otherwise. */
export function moodFor(stats: CreatureStats): CreatureMood {
  const low: [CreatureMood, number][] = []
  if (stats.hunger <= LOW_STAT_THRESHOLD) low.push(['hungry', stats.hunger])
  if (stats.cleanliness <= LOW_STAT_THRESHOLD) low.push(['dirty', stats.cleanliness])
  if (stats.energy <= LOW_STAT_THRESHOLD) low.push(['tired', stats.energy])
  if (low.length === 0) return 'happy'
  let worst = low[0]
  for (const candidate of low.slice(1)) {
    if (candidate[1] < worst[1]) worst = candidate
  }
  return worst[0]
}
```

- [ ] **Step 1.5: Run tests to verify they pass**

Run: `npm test -- src/lib/creature.test.ts`
Expected: PASS (all tests).

- [ ] **Step 1.6: Typecheck and commit**

Run: `npm run typecheck` — expected clean.

```bash
git add src/types.ts src/lib/creature.ts src/lib/creature.test.ts
git commit -m "feat(creature): domain types + pure decay/mood economy (TDD)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: `CBSprite` design-system pixel-sprite player

**Files:**
- Create: `src/design-system/CBSprite.tsx`
- Modify: `src/design-system/index.ts`
- Test: `src/design-system/CBSprite.test.tsx`

A generic sprite-sheet player: horizontal-strip PNG, fixed frame size, stepped by a JS
interval (`image-rendering: pixelated`). Holds frame 0 under `prefers-reduced-motion`
(the global CSS rule only covers CSS animations, not JS stepping, so the component must
check `matchMedia` itself). Renders a large emoji fallback until/unless the sheet loads —
this is what ships before Leon's art exists.

- [ ] **Step 2.1: Write the failing tests**

Create `src/design-system/CBSprite.test.tsx`:

```typescript
import { render, screen, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CBSprite } from './CBSprite'

function mockMatchMedia(reduced: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? reduced : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    // legacy API some libs touch
    addListener: vi.fn(),
    removeListener: vi.fn(),
    onchange: null,
    dispatchEvent: vi.fn(),
  }))
}

const clip = { src: '/sprites/test/idle.png', frameWidth: 32, frameHeight: 32, frameCount: 4, fps: 8 }

describe('CBSprite', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockMatchMedia(false)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the emoji fallback until the sheet image loads', () => {
    render(<CBSprite clip={clip} fallback="🐣" alt="Blaze the ember" />)
    expect(screen.getByText('🐣')).toBeInTheDocument()
  })

  it('exposes the alt text for screen readers', () => {
    render(<CBSprite clip={clip} fallback="🐣" alt="Blaze the ember" />)
    expect(screen.getByRole('img', { name: 'Blaze the ember' })).toBeInTheDocument()
  })

  it('steps background-position frames on a timer once loaded', () => {
    render(<CBSprite clip={clip} fallback="🐣" alt="sprite" />)
    const sprite = screen.getByRole('img', { name: 'sprite' })
    const sheet = sprite.querySelector('img') as HTMLImageElement
    act(() => {
      sheet.dispatchEvent(new Event('load'))
    })
    const frameDiv = sprite.querySelector('[data-frame]') as HTMLElement
    expect(frameDiv.dataset.frame).toBe('0')
    act(() => {
      vi.advanceTimersByTime(1000 / clip.fps + 1)
    })
    expect(frameDiv.dataset.frame).toBe('1')
  })

  it('holds frame 0 when prefers-reduced-motion is set', () => {
    mockMatchMedia(true)
    render(<CBSprite clip={clip} fallback="🐣" alt="sprite" />)
    const sprite = screen.getByRole('img', { name: 'sprite' })
    const sheet = sprite.querySelector('img') as HTMLImageElement
    act(() => {
      sheet.dispatchEvent(new Event('load'))
    })
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    const frameDiv = sprite.querySelector('[data-frame]') as HTMLElement
    expect(frameDiv.dataset.frame).toBe('0')
  })
})
```

- [ ] **Step 2.2: Run tests to verify they fail**

Run: `npm test -- src/design-system/CBSprite.test.tsx`
Expected: FAIL — cannot resolve `./CBSprite`.

- [ ] **Step 2.3: Write the implementation**

Create `src/design-system/CBSprite.tsx`:

```typescript
import { useEffect, useRef, useState } from 'react'

export interface CBSpriteClip {
  /** Horizontal-strip sprite sheet URL (frames left→right). */
  src: string
  frameWidth: number
  frameHeight: number
  frameCount: number
  fps: number
}

export interface CBSpriteProps {
  clip: CBSpriteClip
  /** Emoji shown while the sheet hasn't loaded (or fails) — lets features ship before art. */
  fallback: string
  /** Accessible name, e.g. "Blaze the ember, happy". */
  alt: string
  /** Display scale factor for the pixel frame (default 4). */
  scale?: number
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Pixel sprite-sheet player. JS-stepped (the global reduced-motion CSS rule only covers
 * CSS animations), so it checks prefers-reduced-motion itself and holds frame 0.
 */
export function CBSprite({ clip, fallback, alt, scale = 4 }: CBSpriteProps) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [frame, setFrame] = useState(0)
  const clipRef = useRef(clip)

  // Restart from frame 0 whenever the clip changes.
  useEffect(() => {
    if (clipRef.current.src !== clip.src) {
      clipRef.current = clip
      setLoaded(false)
      setFailed(false)
      setFrame(0)
    }
  }, [clip])

  useEffect(() => {
    if (!loaded || prefersReducedMotion() || clip.frameCount <= 1) return
    const id = setInterval(() => {
      setFrame((f) => (f + 1) % clip.frameCount)
    }, 1000 / clip.fps)
    return () => clearInterval(id)
  }, [loaded, clip.frameCount, clip.fps, clip.src])

  const showSheet = loaded && !failed
  const w = clip.frameWidth * scale
  const h = clip.frameHeight * scale

  return (
    <div role="img" aria-label={alt} style={{ width: w, height: h, position: 'relative' }}>
      {/* Probe/load the sheet off-screen; the visible frame is a background crop. */}
      <img
        src={clip.src}
        alt=""
        aria-hidden
        style={{ display: 'none' }}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
      {showSheet ? (
        <div
          data-frame={frame}
          style={{
            width: w,
            height: h,
            imageRendering: 'pixelated',
            backgroundImage: `url(${clip.src})`,
            backgroundRepeat: 'no-repeat',
            backgroundSize: `${clip.frameWidth * clip.frameCount * scale}px ${h}px`,
            backgroundPosition: `-${frame * w}px 0`,
          }}
        />
      ) : (
        <div
          data-frame={0}
          style={{ width: w, height: h, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: h * 0.6, lineHeight: 1 }}
        >
          {fallback}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2.4: Export from the design system**

In `src/design-system/index.ts`, append:

```typescript
export { CBSprite } from './CBSprite'
export type { CBSpriteProps, CBSpriteClip } from './CBSprite'
```

- [ ] **Step 2.5: Run tests to verify they pass**

Run: `npm test -- src/design-system/CBSprite.test.tsx`
Expected: PASS. Note: if the "steps frames" test is flaky on interval timing, advance by exactly `Math.ceil(1000 / clip.fps)` ms — do not switch to real timers.

- [ ] **Step 2.6: Commit**

```bash
git add src/design-system/CBSprite.tsx src/design-system/CBSprite.test.tsx src/design-system/index.ts
git commit -m "feat(design-system): CBSprite pixel sprite-sheet player

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Starter species registry

**Files:**
- Create: `src/features/creature/species.ts`
- Test: `src/features/creature/species.test.ts`

Static in-code catalog, mirroring `src/features/shop/rewards.ts`. Every species declares
all seven clips; the sheet PNGs don't exist yet (CBSprite's emoji fallback covers that).
Frame metadata uses one shared default (32×32, 4 frames, 6fps) that Leon can adjust
per-clip when the real art lands.

- [ ] **Step 3.1: Write the failing tests**

Create `src/features/creature/species.test.ts`:

```typescript
import { describe, expect, it } from 'vitest'
import { CLIP_NAMES, STARTER_SPECIES, clipFor, speciesFor } from './species'

describe('starter species registry', () => {
  it('offers at least 3 starters with unique keys', () => {
    expect(STARTER_SPECIES.length).toBeGreaterThanOrEqual(3)
    const keys = STARTER_SPECIES.map((s) => s.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('every species declares every clip with sane metadata', () => {
    for (const species of STARTER_SPECIES) {
      for (const name of CLIP_NAMES) {
        const clip = species.clips[name]
        expect(clip.src).toContain(`/sprites/${species.key}/`)
        expect(clip.frameCount).toBeGreaterThan(0)
        expect(clip.fps).toBeGreaterThan(0)
      }
    }
  })

  it('speciesFor finds by key and falls back to the first starter for unknown keys', () => {
    expect(speciesFor('ember').key).toBe('ember')
    expect(speciesFor('nonsense').key).toBe(STARTER_SPECIES[0].key)
  })

  it('clipFor falls back to idle for a clip name the species lacks', () => {
    const species = STARTER_SPECIES[0]
    // simulate art-not-ready by asking for a clip we removed
    const stripped = { ...species, clips: { ...species.clips } }
    // @ts-expect-error — deliberately deleting to simulate missing art
    delete stripped.clips.celebrate
    expect(clipFor(stripped, 'celebrate')).toBe(stripped.clips.idle)
  })
})
```

- [ ] **Step 3.2: Run tests to verify they fail**

Run: `npm test -- src/features/creature/species.test.ts`
Expected: FAIL — cannot resolve `./species`.

- [ ] **Step 3.3: Write the implementation**

Create `src/features/creature/species.ts`:

```typescript
import type { CBSpriteClip } from '../../design-system'

/**
 * Static starter-species catalog — the seam the future creature-collection generalises.
 * Deliberately code, not data (same choice as the Star Shop's rewards.ts).
 * Sheet PNGs are authored art dropped into public/sprites/<key>/; until they exist,
 * CBSprite renders the species emoji fallback.
 */

export const CLIP_NAMES = ['idle', 'eat', 'clean', 'train', 'sleep', 'celebrate', 'sad'] as const
export type ClipName = (typeof CLIP_NAMES)[number]

export interface CreatureSpecies {
  key: string
  name: string
  /** Blurb shown on the starter picker card. */
  description: string
  /** Emoji stand-in until sprite sheets exist (also the load-failure fallback). */
  emoji: string
  /** Card accent — one of the CB palette colors. */
  color: string
  clips: Record<ClipName, CBSpriteClip>
}

/** Shared default frame metadata; per-clip values are tuned when real art lands. */
function clip(speciesKey: string, name: ClipName): CBSpriteClip {
  return { src: `/sprites/${speciesKey}/${name}.png`, frameWidth: 32, frameHeight: 32, frameCount: 4, fps: 6 }
}

function clips(speciesKey: string): Record<ClipName, CBSpriteClip> {
  return Object.fromEntries(CLIP_NAMES.map((n) => [n, clip(speciesKey, n)])) as Record<ClipName, CBSpriteClip>
}

export const STARTER_SPECIES: readonly CreatureSpecies[] = [
  { key: 'ember', name: 'Ember', description: 'A fiery little hothead with a big heart.', emoji: '🔥', color: '#e8362a', clips: clips('ember') },
  { key: 'splash', name: 'Splash', description: 'A bubbly water sprite who loves bath time.', emoji: '💧', color: '#2b6fd6', clips: clips('splash') },
  { key: 'sprout', name: 'Sprout', description: 'A leafy pal who grows on you.', emoji: '🌱', color: '#37b46e', clips: clips('sprout') },
  { key: 'zappy', name: 'Zappy', description: 'A crackling spark that never sits still.', emoji: '⚡', color: '#ffcf2e', clips: clips('zappy') },
]

/** Lookup by key; unknown keys fall back to the first starter (defensive for old saves). */
export function speciesFor(key: string): CreatureSpecies {
  return STARTER_SPECIES.find((s) => s.key === key) ?? STARTER_SPECIES[0]
}

/** Clip lookup with idle fallback so features never crash on not-yet-authored art. */
export function clipFor(species: CreatureSpecies, name: ClipName): CBSpriteClip {
  return species.clips[name] ?? species.clips.idle
}
```

- [ ] **Step 3.4: Run tests to verify they pass**

Run: `npm test -- src/features/creature/species.test.ts`
Expected: PASS.

- [ ] **Step 3.5: Commit**

```bash
git add src/features/creature/species.ts src/features/creature/species.test.ts
git commit -m "feat(creature): starter species registry with clip metadata

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: `useCreature` hook

**Files:**
- Create: `src/hooks/useCreature.ts`
- Test: `src/hooks/useCreature.test.tsx`

Owns `st_creatures` + `st_creature_care` persisted arrays and a ticking `now` so stats
decay on screen. Star spending stays OUTSIDE this hook — the page composes
`useStars().spendStars` with `logCare` exactly like ShopPage composes `spendStars` with
`setPurchases`. Localstorage keys must survive the BAK-141 adapter swap, so shapes match
the spec's future SQL 1:1.

- [ ] **Step 4.1: Write the failing tests**

Create `src/hooks/useCreature.test.tsx`:

```typescript
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCreature } from './useCreature'
import { DECAY_HOURS } from '../lib/creature'

describe('useCreature', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-15T08:00:00.000Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('has no creature for a child before adoption', () => {
    const { result } = renderHook(() => useCreature())
    expect(result.current.creatureFor('c1')).toBeUndefined()
  })

  it('adopt creates a named creature for the child and persists it', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')
    expect(creature).toMatchObject({ childId: 'c1', speciesKey: 'ember', name: 'Blaze' })
    expect(JSON.parse(localStorage.getItem('st_creatures')!)).toHaveLength(1)
  })

  it('adopt refuses a second creature for the same child (v1 rule)', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
      result.current.adopt('c1', 'splash', 'Drip')
    })
    expect(result.current.creatureFor('c1')!.name).toBe('Blaze')
    expect(JSON.parse(localStorage.getItem('st_creatures')!)).toHaveLength(1)
  })

  it('stats start full and decay as time passes', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')!
    expect(result.current.statsFor(creature).hunger).toBe(100)
    act(() => {
      vi.advanceTimersByTime((DECAY_HOURS.hunger / 2) * 3_600_000)
    })
    expect(result.current.statsFor(creature).hunger).toBeCloseTo(50, 0)
  })

  it('logCare restores the matching stat to full', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')!
    act(() => {
      vi.advanceTimersByTime(12 * 3_600_000)
    })
    expect(result.current.statsFor(creature).hunger).toBeLessThan(100)
    act(() => {
      result.current.logCare(creature.id, 'feed')
    })
    expect(result.current.statsFor(creature).hunger).toBe(100)
    expect(JSON.parse(localStorage.getItem('st_creature_care')!)).toHaveLength(1)
  })
})
```

- [ ] **Step 4.2: Run tests to verify they fail**

Run: `npm test -- src/hooks/useCreature.test.tsx`
Expected: FAIL — cannot resolve `./useCreature`.

- [ ] **Step 4.3: Write the implementation**

Create `src/hooks/useCreature.ts`:

```typescript
import { useCallback, useEffect, useState } from 'react'
import { usePersistentState } from '../lib/storage'
import { newId } from '../lib/id'
import { computeStats, type CreatureStats } from '../lib/creature'
import type { CareAction, Creature, CreatureCareEvent } from '../types'

/** How often on-screen stats re-derive while the page is open. */
const TICK_MS = 30_000

/**
 * Creature ownership + care log, on the usePersistentState seam (BAK-141 swaps this
 * for Supabase). Star spending is deliberately NOT here — pages compose
 * useStars().spendStars with logCare, mirroring how ShopPage buys rewards.
 */
export function useCreature() {
  const [creatures, setCreatures] = usePersistentState<Creature[]>('st_creatures', [])
  const [careEvents, setCareEvents] = usePersistentState<CreatureCareEvent[]>('st_creature_care', [])
  const [nowIso, setNowIso] = useState(() => new Date().toISOString())

  useEffect(() => {
    const id = setInterval(() => setNowIso(new Date().toISOString()), TICK_MS)
    return () => clearInterval(id)
  }, [])

  const creatureFor = useCallback((childId: string): Creature | undefined => creatures.find((c) => c.childId === childId), [creatures])

  /** One creature per child in v1 — a second adopt for the same child is a no-op. */
  const adopt = useCallback(
    (childId: string, speciesKey: string, name: string) => {
      setCreatures((prev) => {
        if (prev.some((c) => c.childId === childId)) return prev
        return [...prev, { id: newId('creature'), childId, speciesKey, name, createdAt: new Date().toISOString() }]
      })
    },
    [setCreatures],
  )

  /** Append a care event (restores its stat by construction — stats derive from events). */
  const logCare = useCallback(
    (creatureId: string, action: CareAction) => {
      const at = new Date().toISOString()
      setCareEvents((prev) => [...prev, { id: newId('care'), creatureId, action, at }])
      setNowIso(at) // reflect the restored stat immediately, not at the next tick
    },
    [setCareEvents],
  )

  const statsFor = useCallback((creature: Creature): CreatureStats => computeStats(creature, careEvents, nowIso), [careEvents, nowIso])

  return { creatureFor, adopt, logCare, statsFor, nowIso }
}
```

- [ ] **Step 4.4: Run tests to verify they pass**

Run: `npm test -- src/hooks/useCreature.test.tsx`
Expected: PASS.

- [ ] **Step 4.5: Commit**

```bash
git add src/hooks/useCreature.ts src/hooks/useCreature.test.tsx
git commit -m "feat(creature): useCreature hook — persisted ownership + care log, derived stats

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: StarterPicker

**Files:**
- Create: `src/features/creature/StarterPicker.tsx`

Tested through CreaturePage in Task 6 (its only consumer — no separate test file).

- [ ] **Step 5.1: Write the component**

Create `src/features/creature/StarterPicker.tsx`:

```typescript
import { useState } from 'react'
import { CB, CBCaption, CBDots, CBSprite, cbPanel } from '../../design-system'
import { CBSound } from '../../lib/audio'
import { hashStr } from '../../lib/hash'
import { STARTER_SPECIES, clipFor } from './species'
import type { Child } from '../../types'

interface StarterPickerProps {
  child: Child
  onAdopt: (speciesKey: string, name: string) => void
}

/** First-run flow: pick a starter species, name it, adopt. */
export function StarterPicker({ child, onAdopt }: StarterPickerProps) {
  const [speciesKey, setSpeciesKey] = useState<string | null>(null)
  const [name, setName] = useState('')
  const canAdopt = speciesKey != null && name.trim().length > 0

  return (
    <div className="mx-auto max-w-3xl">
      <CBCaption color={CB.yellow} rot={-2}>
        ★ A NEW FRIEND
      </CBCaption>
      <h1 className="mb-6 font-display text-5xl uppercase leading-[0.9] text-cb-ink">
        {child.name}, PICK YOUR <span className="text-cb-red">CREATURE!</span>
      </h1>

      <div className="mb-6 grid grid-cols-2 gap-5 sm:grid-cols-4">
        {STARTER_SPECIES.map((species) => {
          const selected = speciesKey === species.key
          const rot = ((hashStr(species.key) % 100) / 100 - 0.5) * 2
          return (
            <button
              key={species.key}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                CBSound.play('pop')
                setSpeciesKey(species.key)
              }}
              className="relative flex flex-col items-center gap-2 p-4"
              style={{
                ...cbPanel(),
                transform: `rotate(${rot}deg) ${selected ? 'scale(1.04)' : ''}`,
                background: selected ? species.color : CB.paperHi,
              }}
            >
              <div className="absolute inset-0 overflow-hidden">
                <CBDots color={species.color} size={12} opacity={selected ? 0.25 : 0.14} />
              </div>
              <div className="relative">
                <CBSprite clip={clipFor(species, 'idle')} fallback={species.emoji} alt={species.name} scale={2} />
              </div>
              <div className="relative font-display text-xl uppercase text-cb-ink">{species.name}</div>
              <p className="relative font-body text-xs font-bold leading-tight text-cb-mute">{species.description}</p>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-end gap-4 p-5" style={cbPanel()}>
        <label className="flex flex-col gap-1 font-display text-sm uppercase tracking-wide text-cb-ink">
          Name your creature
          <input
            type="text"
            value={name}
            maxLength={16}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Blaze"
            className="border-[3.5px] border-cb-ink bg-white px-3 py-2 font-body text-lg font-bold"
          />
        </label>
        <button
          type="button"
          disabled={!canAdopt}
          onClick={() => {
            CBSound.play('tada')
            onAdopt(speciesKey!, name.trim())
          }}
          className="border-[3.5px] border-cb-ink px-6 py-3 font-display text-xl tracking-wide disabled:opacity-40"
          style={{ background: canAdopt ? CB.red : CB.paper, color: canAdopt ? '#fff' : CB.mute, boxShadow: canAdopt ? `3px 3px 0 0 ${CB.ink}` : 'none' }}
        >
          ADOPT!
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 5.2: Typecheck**

Run: `npm run typecheck`
Expected: clean.

- [ ] **Step 5.3: Commit**

```bash
git add src/features/creature/StarterPicker.tsx
git commit -m "feat(creature): starter species picker + naming flow

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: CreaturePage (care screen)

**Files:**
- Create: `src/features/creature/CreaturePage.tsx`
- Test: `src/features/creature/CreaturePage.test.tsx`

Stacked layout per the approved design: pilot picker (multi-child, mirroring FocusPage) →
sprite panel with mood → three stat bars → Feed/Clean/Train buttons with star costs +
star-bank chip. Action taps: insufficient balance → `nope` + shake (Shop pattern);
success → care sound, transient action clip (~1.5s), then celebrate (~1s) if all stats
are full, then back to the mood clip.

Sound mapping (existing synth cues only): feed → `pop`, clean → `whoosh`, train → `tada`,
denied → `nope`.

Mood → clip mapping: `happy → idle`, `hungry → sad`, `dirty → sad`, `tired → sleep`.

- [ ] **Step 6.1: Write the failing tests**

Create `src/features/creature/CreaturePage.test.tsx`. The existing test setup gives
components real contexts — mirror how `src/features/focus/FocusPage.test.tsx` wraps
providers (open that file and copy its provider/render helper verbatim if it differs
from below):

```typescript
import { render, screen, fireEvent, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../contexts/AuthContext'
import { FamilyProvider } from '../../contexts/FamilyContext'
import { AppSettingsProvider } from '../../contexts/AppSettingsContext'
import { CreaturePage } from './CreaturePage'
import { CARE_COSTS } from '../../lib/creature'
import type { Child } from '../../types'

function seedChild(): Child {
  const child: Child = { id: 'c1', name: 'Milo', avatar: '🦊', color: '#ffcf2e' }
  // Seed all three FamilyContext keys or it falls back to SEED_CHILDREN demo data
  // (same setup as src/features/focus/FocusPage.test.tsx lines 14-16).
  localStorage.setItem('st_children', JSON.stringify([child]))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
  return child
}

function seedStars(earned: number) {
  localStorage.setItem(
    'st_star_stats',
    JSON.stringify({
      totalStarsEarned: earned,
      totalStarsSpent: 0,
      completionHistory: [],
      streakAwardedDates: [],
      currentStreak: 0,
      longestStreak: 0,
      bonusByDate: {},
    }),
  )
}

function renderPage() {
  return render(
    <AuthProvider>
      <FamilyProvider>
        <AppSettingsProvider>
          <CreaturePage />
        </AppSettingsProvider>
      </FamilyProvider>
    </AuthProvider>,
  )
}

describe('CreaturePage', () => {
  beforeEach(() => {
    localStorage.clear()
    seedChild()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-15T08:00:00.000Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the starter picker when the child has no creature', () => {
    seedStars(20)
    renderPage()
    expect(screen.getByText(/PICK YOUR/i)).toBeInTheDocument()
  })

  it('adopting a starter creates the creature and shows the care screen', () => {
    seedStars(20)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /Ember/i }))
    fireEvent.change(screen.getByLabelText(/name your creature/i), { target: { value: 'Blaze' } })
    fireEvent.click(screen.getByRole('button', { name: /ADOPT!/i }))
    expect(screen.getByText(/Blaze/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: new RegExp(`FEED.*${CARE_COSTS.feed}`) })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('st_creatures')!)).toHaveLength(1)
  })

  it('a care action spends stars and logs a care event', () => {
    seedStars(20)
    localStorage.setItem(
      'st_creatures',
      JSON.stringify([{ id: 'cr_1', childId: 'c1', speciesKey: 'ember', name: 'Blaze', createdAt: '2026-07-15T00:00:00.000Z' }]),
    )
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /FEED/i }))
    expect(JSON.parse(localStorage.getItem('st_creature_care')!)).toHaveLength(1)
    const stats = JSON.parse(localStorage.getItem('st_star_stats')!)
    expect(stats.totalStarsSpent).toBe(CARE_COSTS.feed)
  })

  it('care buttons are disabled when the balance cannot cover the cost', () => {
    seedStars(1) // less than any action cost
    localStorage.setItem(
      'st_creatures',
      JSON.stringify([{ id: 'cr_1', childId: 'c1', speciesKey: 'ember', name: 'Blaze', createdAt: '2026-07-15T00:00:00.000Z' }]),
    )
    renderPage()
    const feed = screen.getByRole('button', { name: /FEED/i })
    fireEvent.click(feed)
    expect(localStorage.getItem('st_creature_care') ?? '[]').toBe('[]')
    const stats = JSON.parse(localStorage.getItem('st_star_stats')!)
    expect(stats.totalStarsSpent).toBe(0)
  })
})
```

(Storage keys verified against `src/contexts/FamilyContext.tsx:27-29` and the
`st_star_stats` shape against `src/hooks/useStars.ts` `INITIAL_STATS`. If a test fails on
seeding, re-check those two files — do not weaken the assertions.)

- [ ] **Step 6.2: Run tests to verify they fail**

Run: `npm test -- src/features/creature/CreaturePage.test.tsx`
Expected: FAIL — cannot resolve `./CreaturePage`.

- [ ] **Step 6.3: Write the implementation**

Create `src/features/creature/CreaturePage.tsx`:

```typescript
import { useEffect, useRef, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { useStars } from '../../hooks/useStars'
import { useCreature } from '../../hooks/useCreature'
import { CARE_COSTS, LOW_STAT_THRESHOLD, STAT_FOR_ACTION, STAT_MAX, moodFor, type CreatureMood } from '../../lib/creature'
import { CBSound } from '../../lib/audio'
import { CB, CBCaption, CBCrewDot, CBDots, CBSprite, cbPanel } from '../../design-system'
import { StarterPicker } from './StarterPicker'
import { clipFor, speciesFor, type ClipName } from './species'
import type { CareAction } from '../../types'

const MOOD_CLIP: Record<CreatureMood, ClipName> = { happy: 'idle', hungry: 'sad', dirty: 'sad', tired: 'sleep' }
const ACTION_CLIP: Record<CareAction, ClipName> = { feed: 'eat', clean: 'clean', train: 'train' }
const ACTION_SOUND: Record<CareAction, 'pop' | 'whoosh' | 'tada'> = { feed: 'pop', clean: 'whoosh', train: 'tada' }
const MOOD_LABEL: Record<CreatureMood, string> = { happy: 'FEELING GREAT!', hungry: 'SO HUNGRY…', dirty: 'NEEDS A BATH!', tired: 'SO SLEEPY…' }

const ACTIONS: { action: CareAction; label: string; icon: string; color: string }[] = [
  { action: 'feed', label: 'FEED', icon: '🍎', color: CB.red },
  { action: 'clean', label: 'CLEAN', icon: '🫧', color: CB.blue },
  { action: 'train', label: 'TRAIN', icon: '🏋️', color: CB.green },
]

interface StatBarProps {
  label: string
  value: number
  color: string
}

function StatBar({ label, value, color }: StatBarProps) {
  return (
    <div>
      <div className="mb-1 flex justify-between font-display text-sm uppercase tracking-wide text-cb-ink">
        <span>{label}</span>
        <span>{Math.round(value)}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={STAT_MAX}
        className="h-5 border-[3px] border-cb-ink bg-white"
      >
        <div className="h-full" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  )
}

export function CreaturePage() {
  const { children: crew } = useFamily()
  const stars = useStars()
  const { creatureFor, adopt, logCare, statsFor } = useCreature()

  const [heroId, setHeroId] = useState<string | null>(crew[0]?.id ?? null)
  const [transientClip, setTransientClip] = useState<ClipName | null>(null)
  const [denied, setDenied] = useState<CareAction | null>(null)
  const clipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (clipTimerRef.current) clearTimeout(clipTimerRef.current)
  }, [])

  const hero = crew.find((c) => c.id === heroId) ?? crew[0]
  if (!hero) {
    return (
      <div className="p-6 font-body font-bold text-cb-mute" style={cbPanel()}>
        Add a hero in Family HQ first — creatures need someone to look after them!
      </div>
    )
  }

  const creature = creatureFor(hero.id)
  if (!creature) {
    return <StarterPicker child={hero} onAdopt={(speciesKey, name) => adopt(hero.id, speciesKey, name)} />
  }

  const species = speciesFor(creature.speciesKey)
  const stats = statsFor(creature)
  const mood = moodFor(stats)
  const clipName = transientClip ?? MOOD_CLIP[mood]

  function care(action: CareAction) {
    const cost = CARE_COSTS[action]
    if (!stars.spendStars(cost)) {
      CBSound.play('nope')
      setDenied(action)
      setTimeout(() => setDenied((d) => (d === action ? null : d)), 500)
      return
    }
    CBSound.play(ACTION_SOUND[action])
    logCare(creature.id, action)
    // Predict post-action stats here: statsFor inside the timeout would be a stale
    // closure over pre-action events. The acted stat is full by construction.
    const after = { ...stats, [STAT_FOR_ACTION[action]]: STAT_MAX }
    const allGood = after.hunger > LOW_STAT_THRESHOLD && after.cleanliness > LOW_STAT_THRESHOLD && after.energy > LOW_STAT_THRESHOLD
    if (clipTimerRef.current) clearTimeout(clipTimerRef.current)
    setTransientClip(ACTION_CLIP[action])
    clipTimerRef.current = setTimeout(() => {
      if (allGood) {
        setTransientClip('celebrate')
        clipTimerRef.current = setTimeout(() => setTransientClip(null), 1000)
      } else {
        setTransientClip(null)
      }
    }, 1500)
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <CBCaption color={CB.yellow} rot={-2}>
            ★ MY CREATURE
          </CBCaption>
          <h1 className="font-display text-4xl uppercase leading-[0.9] text-cb-ink">
            {creature.name} <span className="text-cb-mute text-2xl">the {species.name}</span>
          </h1>
        </div>
        {crew.length > 1 && (
          <div className="flex gap-2" role="group" aria-label="Whose creature">
            {crew.map((c) => (
              <button key={c.id} type="button" onClick={() => setHeroId(c.id)} aria-pressed={c.id === hero.id} title={c.name}>
                <CBCrewDot child={c} size={44} ring={c.id === hero.id ? CB.yellow : undefined} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Sprite panel — the creature's comic frame */}
      <div className="relative flex flex-col items-center gap-2 overflow-hidden px-6 py-8" style={cbPanel()}>
        <CBDots color={species.color} size={12} opacity={0.14} />
        <div className="relative">
          <CBSprite clip={clipFor(species, clipName)} fallback={species.emoji} alt={`${creature.name} the ${species.name}, ${mood}`} scale={5} />
        </div>
        <div className="relative font-display text-lg tracking-wide" style={{ color: mood === 'happy' ? CB.green : CB.red }}>
          {MOOD_LABEL[mood]}
        </div>
      </div>

      {/* Stat bars */}
      <div className="flex flex-col gap-3 p-5" style={cbPanel()}>
        <StatBar label="Hunger" value={stats.hunger} color={CB.red} />
        <StatBar label="Cleanliness" value={stats.cleanliness} color={CB.blue} />
        <StatBar label="Energy" value={stats.energy} color={CB.green} />
      </div>

      {/* Actions + star bank */}
      <div className="flex items-stretch gap-3">
        {ACTIONS.map(({ action, label, icon, color }) => {
          const cost = CARE_COSTS[action]
          const afford = cost <= stars.available
          return (
            <button
              key={action}
              type="button"
              onClick={() => care(action)}
              className={`flex flex-1 flex-col items-center gap-1 border-[3.5px] border-cb-ink py-3 font-display text-lg tracking-wide ${
                denied === action ? 'animate-[cb-shake_0.4s]' : ''
              }`}
              style={{
                background: afford ? color : CB.paper,
                color: afford ? '#fff' : CB.mute,
                boxShadow: afford ? `3px 3px 0 0 ${CB.ink}` : 'none',
                textShadow: afford ? `1.5px 1.5px 0 ${CB.ink}` : 'none',
              }}
            >
              <span className="text-2xl">{icon}</span>
              <span>
                {label} ★{cost}
              </span>
            </button>
          )
        })}
      </div>

      <div className="flex items-center gap-3 px-5 py-3" style={cbPanel({ background: CB.paperHi })}>
        <span className="text-2xl">⭐</span>
        <span className="font-body text-sm font-bold text-cb-mute">
          Star bank: <span className="text-cb-ink">{stars.available}</span> — caring for {creature.name} spends the same stars as the Shop.
        </span>
      </div>
    </div>
  )
}
```

(CBCrewDot usage verified against `src/features/focus/FocusPage.tsx:123-129` — it's a
plain portrait; the wrapping `<button>` provides the interaction, `ring` marks selection.
Note: `child.avatar` renders via `<img src>`, and the seed data uses an emoji string —
that's true of FocusPage today too, so match whatever the existing pages do.)

- [ ] **Step 6.4: Run tests to verify they pass**

Run: `npm test -- src/features/creature/CreaturePage.test.tsx`
Expected: PASS.

- [ ] **Step 6.5: Commit**

```bash
git add src/features/creature/CreaturePage.tsx src/features/creature/CreaturePage.test.tsx
git commit -m "feat(creature): care screen — sprite panel, stat bars, feed/clean/train

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 7: Register the mini-app

**Files:**
- Modify: `src/types.ts` (line 89: the `MiniAppId` union)
- Modify: `src/contexts/AppSettingsContext.tsx` (line 27: `ALL_MINI_APPS`)
- Modify: `src/features/shell/navItems.ts` (the `MINI_APP_NAV` record)
- Modify: `src/features/family-hq/FamilyHqPage.tsx` (line 18: `MINI_APP_LABELS`)
- Modify: `src/App.tsx` (route)

All five edits in one task because widening the `MiniAppId` union makes every
`Record<MiniAppId, …>` fail typecheck until all are updated.

- [ ] **Step 7.1: Widen the union in `src/types.ts`**

```typescript
export type MiniAppId = 'quests' | 'focus' | 'days' | 'creature'
```

- [ ] **Step 7.2: Add to `ALL_MINI_APPS` in `src/contexts/AppSettingsContext.tsx`**

```typescript
const ALL_MINI_APPS: MiniAppId[] = ['quests', 'focus', 'days', 'creature']
```

(Existing installs whose persisted `st_mini_apps` predates this won't include
`'creature'` — that's correct behaviour: it shows as OFF until a parent toggles it on.
New installs get it enabled by default. No migration code needed.)

- [ ] **Step 7.3: Add the nav entry in `src/features/shell/navItems.ts`**

```typescript
export const MINI_APP_NAV: Record<MiniAppId, NavItem> = {
  quests: { id: 'quests', label: 'Quests', icon: '🚀', path: '/quests' },
  focus: { id: 'focus', label: 'Focus', icon: '⏱️', path: '/focus' },
  days: { id: 'days', label: 'Days', icon: '🗓️', path: '/days' },
  creature: { id: 'creature', label: 'Creature', icon: '🐾', path: '/creature' },
}
```

- [ ] **Step 7.4: Add the toggle label in `src/features/family-hq/FamilyHqPage.tsx`**

```typescript
const MINI_APP_LABELS: Record<MiniAppId, string> = { quests: '🚀 Quests', focus: '⏱️ Focus', days: '🗓️ Days', creature: '🐾 Creature' }
```

- [ ] **Step 7.5: Add the route in `src/App.tsx`**

Add the import:

```typescript
import { CreaturePage } from './features/creature/CreaturePage'
```

Add after the `days` route:

```typescript
{ path: 'creature', element: <CreaturePage /> },
```

- [ ] **Step 7.6: Verify everything**

Run: `npm run typecheck && npm run lint && npm test`
Expected: all clean/green. The full suite matters here — widening `MiniAppId` can break
existing tests that enumerate mini-apps (e.g. AppSettings/Shell/FamilyHq tests asserting
three entries). Fix any such test by including `'creature'`, not by weakening it.

- [ ] **Step 7.7: Commit**

```bash
git add src/types.ts src/contexts/AppSettingsContext.tsx src/features/shell/navItems.ts src/features/family-hq/FamilyHqPage.tsx src/App.tsx
git commit -m "feat(creature): register Creature as a toggleable mini-app

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 8: Full verification + browser pass

- [ ] **Step 8.1: Full local gate**

Run: `npm run typecheck && npm run lint && npm test && npm run build`
Expected: all pass, build succeeds.

- [ ] **Step 8.2: Browser verification (dev server)**

Start the dev server (via the project's preview tooling, not a raw shell). Then verify:

1. Nav shows the 🐾 Creature tab (fresh profile → clear localStorage first).
2. `/creature` shows the StarterPicker; pick a species, name it "Blaze", ADOPT!
3. Care screen renders: emoji-fallback sprite in an inked panel, three full stat bars,
   three action buttons showing ★ costs, star bank chip.
4. With 0 stars earned: all three buttons pale/disabled-looking; tapping plays `nope` +
   shake, no spend recorded.
5. Earn stars (complete a task in Quests), return: buttons colored; FEED spends 2★ (check
   the Shop's star bank matches) and the hunger bar snaps to 100.
6. In Family HQ (parent mode): the 🐾 Creature toggle turns the tab off and on.
7. DevTools → localStorage: `st_creatures` has the creature, `st_creature_care` grows by
   one entry per action.

- [ ] **Step 8.3: Final commit (if the browser pass required fixes)**

```bash
git add -A && git commit -m "fix(creature): browser-pass fixes

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Out of scope for this plan (per spec)

- Supabase migration + RLS tests (BAK-141 adapter work)
- Creature collection/capture, adventures, training mini-game, item tiers, accessories
- Real sprite-sheet art (Leon authors; drops into `public/sprites/<key>/` + tunes
  `species.ts` metadata — no code change)
