# Quests Mission Strip Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Quests page's three progress surfaces with one animated "Mission Strip" journey scene, add animated crew avatars (CBAvatar), and put the task cards on a chrome diet — per `docs/superpowers/specs/2026-08-12-quests-mission-strip-design.md`.

**Architecture:** Pure journey math in `src/lib/journey.ts` (TDD, the `stars.ts` pattern). Two new design-system components: `CBAvatar` (CBSprite-backed animated avatar with static-image fallback) and `CBRocketJourney` (presentational scene). A quests-feature `MissionStrip` wires data. `CBCrewDot` renders `CBAvatar` internally so every crew dot in the app animates for free once art lands. All new motion is CSS keyframes/transitions, so the existing global `prefers-reduced-motion` override (wildcard `!important` in `src/styles/global.css`) silences it with zero extra code.

**Tech Stack:** React 18 + TypeScript + Tailwind v4, Vitest + RTL. No new dependencies, no data-model changes.

**Branch:** `claude/quests-mission-strip` (based on `origin/main`, includes #17). Spec correction discovered while planning: `RocketArt.tsx` is also consumed by `FocusPage` — it is **not** deleted, only `RocketRail.tsx`, `HeroBanner.tsx`, and `shapePlan.ts` (+ its test) go.

**Conventions that bind every task:** deterministic randomness via `hashStr` only (never `Math.random()`); colours from the `CB` palette only; comic invariants (3.5px ink borders, hard offset shadows) via `cbPanel`/`CB_BORDER`/`CB_SHADOW`; commits end with `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`.

Run all commands from the repo root: `/Users/leoncreed-baker/Documents/Cavehole/Space tracker/.claude/worktrees/tamagotchi-creature-feature-86160e`

---

### Task 1: Journey math (`src/lib/journey.ts`) — TDD

**Files:**
- Create: `src/lib/journey.test.ts`
- Create: `src/lib/journey.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/journey.test.ts
import { describe, expect, it } from 'vitest'
import { JOURNEY_MILESTONES, journeyState } from './journey'

describe('journeyState', () => {
  it('maps pct to a 0..1 x position', () => {
    expect(journeyState(0).x).toBe(0)
    expect(journeyState(50).x).toBe(0.5)
    expect(journeyState(100).x).toBe(1)
  })

  it('clamps out-of-range pct', () => {
    expect(journeyState(-20).x).toBe(0)
    expect(journeyState(140).x).toBe(1)
    expect(journeyState(140).landed).toBe(true)
  })

  it('is landed only at 100 or more', () => {
    expect(journeyState(99.9).landed).toBe(false)
    expect(journeyState(100).landed).toBe(true)
  })

  it('exposes the three milestones with passed state, inclusive at the boundary', () => {
    expect(JOURNEY_MILESTONES).toEqual([0.25, 0.5, 0.75])
    expect(journeyState(24.9).milestones.map((m) => m.passed)).toEqual([false, false, false])
    expect(journeyState(25).milestones.map((m) => m.passed)).toEqual([true, false, false])
    expect(journeyState(75).milestones.map((m) => m.passed)).toEqual([true, true, true])
  })

  it('milestones carry their track position', () => {
    expect(journeyState(0).milestones.map((m) => m.at)).toEqual([0.25, 0.5, 0.75])
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/lib/journey.test.ts`
Expected: FAIL — cannot resolve `./journey`.

- [ ] **Step 3: Implement**

```ts
// src/lib/journey.ts
// Pure math for the Mission Strip rocket journey. UI-free so it is trivially testable
// (the stars.ts pattern) — the scene component consumes this and adds no logic.

export interface JourneyMilestone {
  /** Position along the track, 0..1. */
  at: number
  passed: boolean
}

export interface JourneyState {
  /** Rocket position along the track, 0..1 (pct clamped). */
  x: number
  landed: boolean
  milestones: JourneyMilestone[]
}

export const JOURNEY_MILESTONES: readonly number[] = [0.25, 0.5, 0.75]

export function journeyState(pct: number): JourneyState {
  const clamped = Math.min(100, Math.max(0, pct))
  const x = clamped / 100
  return {
    x,
    landed: clamped >= 100,
    milestones: JOURNEY_MILESTONES.map((at) => ({ at, passed: x >= at })),
  }
}
```

- [ ] **Step 4: Run the test again**

Run: `npx vitest run src/lib/journey.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/journey.ts src/lib/journey.test.ts
git commit -m "feat(quests): pure journey math for the mission strip (TDD)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Motion keyframes in `global.css`

**Files:**
- Modify: `src/styles/global.css` (append after the existing `@keyframes cb-shake` block, around line 115 — keep all keyframes together, ABOVE the `@media (prefers-reduced-motion: reduce)` block at ~line 142 so the global override silences them)

- [ ] **Step 1: Add the keyframes**

```css
/* Mission Strip journey scene. All CSS-driven so the reduced-motion override below
   freezes the whole scene without component logic. */
@keyframes cb-flame-flicker {
  0% { transform: scale(1); opacity: 1; }
  50% { transform: scale(0.72, 0.9); opacity: 0.75; }
  100% { transform: scale(1.08, 1); opacity: 1; }
}
@keyframes cb-rocket-bob {
  0%, 100% { translate: 0 0; }
  50% { translate: 0 -4px; }
}
@keyframes cb-star-drift {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}
@keyframes cb-exhaust-puff {
  from { opacity: 0.9; transform: translate(0, -50%) scale(0.4); }
  to { opacity: 0; transform: translate(-28px, -50%) scale(1.6); }
}
```

- [ ] **Step 2: Verify the build still passes**

Run: `npm run build`
Expected: exit 0.

- [ ] **Step 3: Commit**

```bash
git add src/styles/global.css
git commit -m "feat(design): journey-scene keyframes (flame, bob, star drift, exhaust)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: `CBAvatar` + animate every `CBCrewDot` — TDD

Animated avatar with graceful degradation: probes `/sprites/avatars/<childId>/idle.png`; until that sheet exists (Leon authors art later) it renders the current static avatar image identically to today. `CBCrewDot` swaps its `<img>` for `CBAvatar`, which upgrades every crew dot in the app (cards, crew filter, rocket portholes, Family HQ) in one place.

**Sheet conventions (same pipeline as creature sprites):** horizontal strips, 32×32 frames. `idle.png` 4 frames @ 4fps (blink/bob), `celebrate.png` 6 frames @ 8fps, at `public/sprites/avatars/<childId>/`.

**Files:**
- Create: `src/design-system/CBAvatar.test.tsx`
- Create: `src/design-system/CBAvatar.tsx`
- Modify: `src/design-system/CBCrewDot.tsx`
- Modify: `src/design-system/index.ts`

- [ ] **Step 1: Write the failing test**

```tsx
// src/design-system/CBAvatar.test.tsx
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, act } from '@testing-library/react'
import { CBAvatar, avatarClip } from './CBAvatar'
import { __clearSpriteLoadCache } from './CBSprite'

const child = { childId: 'leo', name: 'Leo', staticSrc: 'data:image/svg+xml;utf8,x' }

function probe(container: HTMLElement): HTMLImageElement {
  // The off-screen sheet probe is the only <img> with an empty alt.
  const img = container.querySelector('img[alt=""]')
  if (!img) throw new Error('probe img not rendered')
  return img as HTMLImageElement
}

describe('CBAvatar', () => {
  it('builds sheet clips from the childId convention', () => {
    expect(avatarClip('leo', 'idle')).toEqual({
      src: '/sprites/avatars/leo/idle.png',
      frameWidth: 32,
      frameHeight: 32,
      frameCount: 4,
      fps: 4,
    })
    expect(avatarClip('leo', 'celebrate').frameCount).toBe(6)
  })

  it('renders the static avatar image while no sheet has loaded', () => {
    __clearSpriteLoadCache()
    render(<CBAvatar {...child} />)
    const img = screen.getByAltText('Leo') as HTMLImageElement
    expect(img.src).toContain('data:image/svg+xml')
  })

  it('keeps the static image when the sheet probe errors', () => {
    __clearSpriteLoadCache()
    const { container } = render(<CBAvatar {...child} />)
    fireEvent.error(probe(container))
    expect(screen.getByAltText('Leo').tagName).toBe('IMG')
  })

  it('switches to the sprite player once the idle sheet loads', () => {
    __clearSpriteLoadCache()
    const { container } = render(<CBAvatar {...child} />)
    fireEvent.load(probe(container))
    // CBSprite renders role="img" with the accessible name.
    expect(screen.getByRole('img', { name: 'Leo' })).toBeInTheDocument()
    expect(screen.queryByAltText('Leo')).toBeNull()
  })

  it('plays celebrate once on signal, then returns to idle', () => {
    __clearSpriteLoadCache()
    vi.useFakeTimers()
    const { container, rerender } = render(<CBAvatar {...child} celebrateSignal={0} />)
    fireEvent.load(probe(container))
    rerender(<CBAvatar {...child} celebrateSignal={1} />)
    expect(container.innerHTML).toContain('celebrate.png')
    act(() => {
      vi.advanceTimersByTime(6 / 8 * 1000 + 50)
    })
    expect(container.innerHTML).toContain('idle.png')
    expect(container.innerHTML).not.toContain('celebrate.png')
    vi.useRealTimers()
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/design-system/CBAvatar.test.tsx`
Expected: FAIL — cannot resolve `./CBAvatar`.

- [ ] **Step 3: Implement `CBAvatar`**

```tsx
// src/design-system/CBAvatar.tsx
/* eslint-disable react-refresh/only-export-components -- component + clip helper co-located by design */
import { useEffect, useRef, useState } from 'react'
import { CBSprite, type CBSpriteClip } from './CBSprite'

export type CBAvatarClipName = 'idle' | 'celebrate'

// Sheet conventions for Leon's avatar art: horizontal 32×32 strips per clip at
// public/sprites/avatars/<childId>/<clip>.png. Mirrors the creature pipeline.
const CLIPS: Record<CBAvatarClipName, Omit<CBSpriteClip, 'src'>> = {
  idle: { frameWidth: 32, frameHeight: 32, frameCount: 4, fps: 4 },
  celebrate: { frameWidth: 32, frameHeight: 32, frameCount: 6, fps: 8 },
}

export function avatarClip(childId: string, name: CBAvatarClipName): CBSpriteClip {
  return { src: `/sprites/avatars/${childId}/${name}.png`, ...CLIPS[name] }
}

export interface CBAvatarProps {
  childId: string
  /** Accessible name. */
  name: string
  /** Today's static avatar (data URI) — rendered identically to the pre-CBAvatar look
   * until an idle sheet exists for this child. */
  staticSrc: string
  /** Square size in px (default 40). */
  size?: number
  /** Increment to play the celebrate clip once, then return to idle. */
  celebrateSignal?: number
}

export function CBAvatar({ childId, name, staticSrc, size = 40, celebrateSignal = 0 }: CBAvatarProps) {
  const idle = avatarClip(childId, 'idle')
  const [sheetOk, setSheetOk] = useState(false)
  const [clipName, setClipName] = useState<CBAvatarClipName>('idle')
  const lastSignal = useRef(celebrateSignal)

  useEffect(() => {
    if (celebrateSignal === lastSignal.current) return
    lastSignal.current = celebrateSignal
    if (!sheetOk) return
    setClipName('celebrate')
    const clip = CLIPS.celebrate
    const id = setTimeout(() => setClipName('idle'), (clip.frameCount / clip.fps) * 1000)
    return () => clearTimeout(id)
  }, [celebrateSignal, sheetOk])

  return (
    <div style={{ width: size, height: size, position: 'relative' }}>
      {/* Probe the idle sheet off-screen; browsers cache it so CBSprite re-loads free. */}
      <img src={idle.src} alt="" aria-hidden style={{ display: 'none' }} onLoad={() => setSheetOk(true)} />
      {sheetOk ? (
        <CBSprite clip={avatarClip(childId, clipName)} fallback="🧑‍🚀" alt={name} scale={size / idle.frameWidth} />
      ) : (
        <img
          src={staticSrc}
          alt={name}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center' }}
        />
      )}
    </div>
  )
}
```

- [ ] **Step 4: Swap `CBCrewDot`'s `<img>` for `CBAvatar`**

In `src/design-system/CBCrewDot.tsx`, extend `CrewChild` with the optional id and render `CBAvatar`. Replace the whole file body with:

```tsx
import { CB } from './tokens'
import { CBAvatar } from './CBAvatar'

export interface CrewChild {
  /** Child id — enables the animated sprite avatar. Optional so plain portraits still work. */
  id?: string
  name: string
  avatar: string
}

export interface CBCrewDotProps {
  child: CrewChild
  done?: boolean
  locked?: boolean
  size?: number
  ring?: string
  /** Bump to play the child's celebrate clip once (passed through to CBAvatar). */
  celebrateSignal?: number
}

/** Round inked crew portrait with a green tick when done. */
export function CBCrewDot({ child, done = false, locked = false, size = 40, ring = CB.ink, celebrateSignal }: CBCrewDotProps) {
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }} title={child.name}>
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          overflow: 'hidden',
          border: `3px solid ${done ? CB.green : ring}`,
          background: CB.paperHi,
          boxShadow: `2px 2px 0 0 ${CB.ink}`,
          filter: locked ? 'grayscale(1) opacity(0.5)' : 'none',
        }}
      >
        <CBAvatar
          childId={child.id ?? ''}
          name={child.name}
          staticSrc={child.avatar}
          size={size - 6 /* inside the 3px ring */}
          celebrateSignal={celebrateSignal}
        />
      </div>
      {done && (
        <div
          style={{
            position: 'absolute',
            right: -4,
            bottom: -4,
            width: size * 0.42,
            height: size * 0.42,
            borderRadius: '50%',
            background: CB.green,
            border: `2.5px solid ${CB.ink}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: size * 0.24,
            color: '#fff',
            fontWeight: 900,
          }}
        >
          ✓
        </div>
      )}
    </div>
  )
}
```

(An empty `childId` probes `/sprites/avatars//idle.png`, which 404s → static image, i.e. today's behaviour.)

- [ ] **Step 5: Export from the design system**

In `src/design-system/index.ts`, after the `CBSprite` export lines, add:

```ts
export { CBAvatar, avatarClip } from './CBAvatar'
export type { CBAvatarProps, CBAvatarClipName } from './CBAvatar'
```

- [ ] **Step 6: Run the new test, then the full suite**

Run: `npx vitest run src/design-system/CBAvatar.test.tsx` → PASS.
Run: `npx vitest run` → expect PASS. If any existing test asserted on the crew-dot `<img>` element directly (e.g. `getByAltText` still works — CBAvatar's fallback keeps the same alt), fix only genuinely broken assertions, preserving intent.

- [ ] **Step 7: Commit**

```bash
git add src/design-system/CBAvatar.tsx src/design-system/CBAvatar.test.tsx src/design-system/CBCrewDot.tsx src/design-system/index.ts
git commit -m "feat(design): CBAvatar animated avatars; CBCrewDot renders them everywhere

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: `CBRocketJourney` scene — TDD

Presentational only: consumes `journeyState`, renders starfield/path/milestones/rocket/passengers. All numbers arrive via props; the scene is `aria-hidden` decoration (the readout text lives in MissionStrip).

**Files:**
- Create: `src/design-system/CBRocketJourney.test.tsx`
- Create: `src/design-system/CBRocketJourney.tsx`
- Modify: `src/design-system/index.ts`

- [ ] **Step 1: Write the failing test**

```tsx
// src/design-system/CBRocketJourney.test.tsx
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { CBRocketJourney } from './CBRocketJourney'

const crew = [
  { id: 'leo', name: 'Leo', avatar: 'data:,a' },
  { id: 'mia', name: 'Mia', avatar: 'data:,b' },
]

describe('CBRocketJourney', () => {
  it('positions the rocket wrapper by pct via the translateX trick', () => {
    const { container } = render(<CBRocketJourney pct={40} passengers={crew} />)
    const rocket = container.querySelector('[data-testid="journey-rocket"]') as HTMLElement
    expect(rocket.style.transform).toBe('translateX(40%)')
  })

  it('clamps and lands at 100', () => {
    const { container } = render(<CBRocketJourney pct={130} passengers={crew} />)
    const rocket = container.querySelector('[data-testid="journey-rocket"]') as HTMLElement
    expect(rocket.style.transform).toBe('translateX(100%)')
    expect(container.querySelector('[data-landed="true"]')).not.toBeNull()
  })

  it('renders three milestones with passed state', () => {
    const { container } = render(<CBRocketJourney pct={50} passengers={crew} />)
    const stones = container.querySelectorAll('[data-testid="journey-milestone"]')
    expect(stones).toHaveLength(3)
    expect(Array.from(stones).map((s) => s.getAttribute('data-passed'))).toEqual(['true', 'true', 'false'])
  })

  it('renders a porthole per passenger', () => {
    const { container } = render(<CBRocketJourney pct={0} passengers={crew} />)
    expect(container.querySelectorAll('[data-testid="journey-passenger"]')).toHaveLength(2)
  })

  it('starfield is deterministic across renders', () => {
    const a = render(<CBRocketJourney pct={0} passengers={crew} />)
    const b = render(<CBRocketJourney pct={0} passengers={crew} />)
    const styles = (r: ReturnType<typeof render>) =>
      Array.from(r.container.querySelectorAll('[data-testid="journey-star"]')).map((s) => (s as HTMLElement).style.cssText)
    expect(styles(a)).toEqual(styles(b))
    expect(styles(a).length).toBeGreaterThan(0)
  })

  it('is decorative — hidden from the accessibility tree', () => {
    const { container } = render(<CBRocketJourney pct={0} passengers={crew} />)
    expect((container.firstChild as HTMLElement).getAttribute('aria-hidden')).toBe('true')
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/design-system/CBRocketJourney.test.tsx`
Expected: FAIL — cannot resolve `./CBRocketJourney`.

- [ ] **Step 3: Implement**

```tsx
// src/design-system/CBRocketJourney.tsx
import { useEffect, useRef, useState } from 'react'
import { journeyState } from '../lib/journey'
import { hashStr } from '../lib/hash'
import { CB } from './tokens'
import { CBCrewDot, type CrewChild } from './CBCrewDot'

export interface CBRocketJourneyProps {
  /** Progress percent, 0..100 (clamped inside). */
  pct: number
  /** Crew riding the rocket (1 when a filter is active). */
  passengers: CrewChild[]
}

interface Star {
  left: number // % of layer width
  top: number // % of scene height
  sizePx: number
}

// Deterministic starfield — hashStr, never Math.random (no re-render jitter).
function makeStars(layer: string, count: number): Star[] {
  return Array.from({ length: count }, (_, i) => {
    const h = hashStr(`${layer}-${i}`)
    return { left: h % 100, top: (h >> 7) % 88, sizePx: 2 + ((h >> 3) % 3) }
  })
}
const FAR_STARS = makeStars('far', 14)
const NEAR_STARS = makeStars('near', 8)

const MILESTONE_EMOJI = ['🌙', '🪐', '⭐'] as const

function StarLayer({ stars, duration, testId }: { stars: Star[]; duration: string; testId?: string }) {
  // The layer is 200% wide and loops -50% for a seamless drift; stars are drawn twice.
  return (
    <div
      className="pointer-events-none absolute inset-y-0 left-0"
      style={{ width: '200%', animation: `cb-star-drift ${duration} linear infinite` }}
    >
      {[0, 1].map((half) =>
        stars.map((s, i) => (
          <span
            key={`${half}-${i}`}
            data-testid={half === 0 ? testId : undefined}
            className="absolute rounded-full"
            style={{
              left: `${half * 50 + s.left / 2}%`,
              top: `${s.top}%`,
              width: s.sizePx,
              height: s.sizePx,
              background: CB.paperHi,
              opacity: 0.8,
            }}
          />
        )),
      )}
    </div>
  )
}

/** Decorative rocket-journey scene for progress display. Numbers/labels are the
 * caller's job (this whole scene is aria-hidden). All motion is CSS, so the global
 * reduced-motion override freezes it. */
export function CBRocketJourney({ pct, passengers }: CBRocketJourneyProps) {
  const { x, landed, milestones } = journeyState(pct)

  // Exhaust puffs fire on forward motion: key them by a counter so each flight
  // renders a fresh burst that animates once (forwards fill) and stays invisible.
  const prevX = useRef(x)
  const [flight, setFlight] = useState(0)
  useEffect(() => {
    if (x > prevX.current) setFlight((f) => f + 1)
    prevX.current = x
  }, [x])

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden" data-landed={landed || undefined}>
      <StarLayer stars={FAR_STARS} duration="70s" testId="journey-star" />
      <StarLayer stars={NEAR_STARS} duration="38s" />

      {/* Flight path */}
      <div
        className="absolute left-3 right-3 top-1/2"
        style={{ borderTop: `2px dashed ${CB.paperHi}66`, transform: 'translateY(-50%)' }}
      />

      {/* Milestones + landing planet */}
      {milestones.map((m, i) => (
        <span
          key={m.at}
          data-testid="journey-milestone"
          data-passed={m.passed}
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-base sm:text-lg"
          style={{
            left: `${m.at * 100}%`,
            opacity: m.passed ? 1 : 0.35,
            filter: m.passed ? 'none' : 'grayscale(1)',
            transition: 'opacity 400ms var(--ease-cb-out), filter 400ms var(--ease-cb-out)',
          }}
        >
          {MILESTONE_EMOJI[i]}
        </span>
      ))}
      <span
        className="absolute right-1 top-1/2 -translate-y-1/2 text-xl sm:text-2xl"
        style={{ transform: landed ? 'translateY(-50%) scale(1.25)' : 'translateY(-50%)', transition: 'transform 400ms var(--ease-cb-out)' }}
      >
        {landed ? '🌍✨' : '🌍'}
      </span>

      {/* Rocket track: inset-x so 0%..100% keeps the rocket inside the panel. The
          full-width wrapper translates by x% of its own (== track) width — the same
          GPU trick the old RocketRail used vertically. */}
      <div className="absolute inset-y-0 left-4 right-10">
        <div
          data-testid="journey-rocket"
          className="absolute inset-0"
          style={{ transform: `translateX(${x * 100}%)`, transition: 'transform 800ms cubic-bezier(0.34, 1.2, 0.4, 1)' }}
        >
          <div
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ animation: 'cb-rocket-bob 2.4s ease-in-out infinite' }}
          >
            {/* Exhaust puffs — re-keyed per flight so they animate exactly once. */}
            {flight > 0 && !landed && (
              <span key={flight} className="absolute right-full top-1/2 flex" aria-hidden>
                {[0, 1, 2].map((p) => (
                  <span
                    key={p}
                    className="absolute text-xs"
                    style={{ animation: `cb-exhaust-puff 700ms ease-out ${p * 90}ms forwards`, opacity: 0 }}
                  >
                    ☁️
                  </span>
                ))}
              </span>
            )}
            {/* Flame trails the rocket while in flight. */}
            {!landed && (
              <span
                className="absolute right-full top-1/2 -translate-y-1/2 text-sm"
                style={{ animation: 'cb-flame-flicker 220ms ease-in-out infinite alternate', transformOrigin: 'right center' }}
              >
                🔥
              </span>
            )}
            <span className="block text-2xl sm:text-3xl" style={{ transform: 'rotate(45deg)' }}>
              🚀
            </span>
            {/* Crew pod: overlapping avatar heads riding along. */}
            <span className="absolute -top-4 left-1/2 flex -translate-x-1/2">
              {passengers.map((c, i) => (
                <span key={c.id ?? c.name} data-testid="journey-passenger" style={{ marginLeft: i === 0 ? 0 : -8 }}>
                  <CBCrewDot child={c} size={22} ring={CB.paperHi} />
                </span>
              ))}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Export from the design system**

In `src/design-system/index.ts` add:

```ts
export { CBRocketJourney } from './CBRocketJourney'
export type { CBRocketJourneyProps } from './CBRocketJourney'
```

- [ ] **Step 5: Run the test**

Run: `npx vitest run src/design-system/CBRocketJourney.test.tsx`
Expected: PASS (6 tests).

- [ ] **Step 6: Commit**

```bash
git add src/design-system/CBRocketJourney.tsx src/design-system/CBRocketJourney.test.tsx src/design-system/index.ts
git commit -m "feat(design): CBRocketJourney animated journey scene (TDD)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: `MissionStrip` — TDD

The single progress surface: blue comic panel, caption chip, journey scene, one ★ readout, lucky badge, whoosh on progress increase.

**Files:**
- Create: `src/features/quests/MissionStrip.test.tsx`
- Create: `src/features/quests/MissionStrip.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/quests/MissionStrip.test.tsx
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MissionStrip } from './MissionStrip'
import { CBSound } from '../../lib/audio'
import { dowOf } from '../../lib/date'

vi.mock('../../lib/audio', () => ({ CBSound: { play: vi.fn() } }))

const crew = [
  { id: 'leo', name: 'Leo', avatar: 'data:,a', color: '#e8362a' },
  { id: 'mia', name: 'Mia', avatar: 'data:,b', color: '#2b6fd6' },
]

const stats = { earned: 20, goal: 135, pct: 15, lucky: false }

describe('MissionStrip', () => {
  beforeEach(() => vi.mocked(CBSound.play).mockClear())

  it('captions today as TODAY\'S MISSION! and renders one ★ readout', () => {
    render(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={stats} />)
    expect(screen.getByText("TODAY'S MISSION!")).toBeInTheDocument()
    expect(screen.getAllByText(/★\s*20\s*\/\s*135/)).toHaveLength(1)
  })

  it('captions another day by name', () => {
    const other = dowOf() === 'Mon' ? 'Tue' : 'Mon'
    render(<MissionStrip selectedDay={other} filteredChild={undefined} crew={crew} stats={stats} />)
    expect(screen.getByText(new RegExp("'S MISSION!"))).not.toHaveTextContent("TODAY'S")
  })

  it("captions a filtered child's jar and rides them solo", () => {
    const { container } = render(<MissionStrip selectedDay={dowOf()} filteredChild={crew[0]} crew={crew} stats={stats} />)
    expect(screen.getByText("LEO'S JAR!")).toBeInTheDocument()
    expect(container.querySelectorAll('[data-testid="journey-passenger"]')).toHaveLength(1)
  })

  it('shows the lucky-day badge only on lucky days', () => {
    const { rerender } = render(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={stats} />)
    expect(screen.queryByText(/LUCKY/)).toBeNull()
    rerender(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={{ ...stats, lucky: true }} />)
    expect(screen.getByText(/LUCKY/)).toBeInTheDocument()
  })

  it('plays a whoosh when pct increases, not when it falls or holds', () => {
    const { rerender } = render(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={stats} />)
    expect(CBSound.play).not.toHaveBeenCalled()
    rerender(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={{ ...stats, pct: 30 }} />)
    expect(CBSound.play).toHaveBeenCalledWith('whoosh')
    vi.mocked(CBSound.play).mockClear()
    rerender(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={{ ...stats, pct: 22 }} />)
    expect(CBSound.play).not.toHaveBeenCalled()
  })

  it('is labelled as the progress region', () => {
    render(<MissionStrip selectedDay={dowOf()} filteredChild={undefined} crew={crew} stats={stats} />)
    expect(screen.getByLabelText("Today's progress")).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/features/quests/MissionStrip.test.tsx`
Expected: FAIL — cannot resolve `./MissionStrip`.

- [ ] **Step 3: Implement**

```tsx
// src/features/quests/MissionStrip.tsx
import { useEffect, useRef } from 'react'
import { CB, CBCaption, CBRocketJourney, cbPanel } from '../../design-system'
import { CBSound } from '../../lib/audio'
import { dowOf } from '../../lib/date'
import type { Child, DayOfWeek } from '../../types'

const DAY_NAMES: Record<string, string> = {
  Mon: 'MONDAY',
  Tue: 'TUESDAY',
  Wed: 'WEDNESDAY',
  Thu: 'THURSDAY',
  Fri: 'FRIDAY',
  Sat: 'SATURDAY',
  Sun: 'SUNDAY',
}

export interface MissionStripProps {
  selectedDay: DayOfWeek
  filteredChild: Child | undefined
  crew: Child[]
  stats: { earned: number; goal: number; pct: number; lucky: boolean }
}

/** THE progress surface for the Quests page — one panel replacing the old mission-jar
 * banner, RocketRail and HeroBanner. The only place the ★ readout renders. */
export function MissionStrip({ selectedDay, filteredChild, crew, stats }: MissionStripProps) {
  const caption = filteredChild
    ? `${filteredChild.name.toUpperCase()}'S JAR!`
    : selectedDay === dowOf()
      ? "TODAY'S MISSION!"
      : `${DAY_NAMES[selectedDay]}'S MISSION!`

  // Whoosh on forward progress only (the completion pop itself is played elsewhere).
  const prevPct = useRef(stats.pct)
  useEffect(() => {
    if (stats.pct > prevPct.current) CBSound.play('whoosh')
    prevPct.current = stats.pct
  }, [stats.pct])

  return (
    <section
      aria-label="Today's progress"
      className="relative h-20 overflow-hidden sm:h-24"
      style={cbPanel({ background: CB.blue })}
    >
      <CBRocketJourney pct={stats.pct} passengers={filteredChild ? [filteredChild] : crew} />

      <div className="pointer-events-none absolute left-2 top-2">
        <CBCaption rot={-1.5}>{caption}</CBCaption>
      </div>

      <div className="pointer-events-none absolute bottom-1.5 right-2 text-right">
        <span className="font-display text-lg leading-none text-white sm:text-xl">{Math.round(stats.pct)}%</span>
        <p className="font-body text-xs font-bold text-white">
          ★ {stats.earned} / {stats.goal}
          {stats.lucky && <span className="ml-1 text-cb-yellow">LUCKY DAY! ✨</span>}
        </p>
      </div>
    </section>
  )
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run src/features/quests/MissionStrip.test.tsx`
Expected: PASS (6 tests). (`Child` in `src/types` has `id/name/avatar/color`, matching the fixtures.)

- [ ] **Step 5: Commit**

```bash
git add src/features/quests/MissionStrip.tsx src/features/quests/MissionStrip.test.tsx
git commit -m "feat(quests): MissionStrip — the single progress surface (TDD)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: Wire MissionStrip into QuestsPage; delete RocketRail + HeroBanner

**Files:**
- Modify: `src/features/quests/QuestsPage.tsx`
- Delete: `src/features/quests/RocketRail.tsx`, `src/features/quests/HeroBanner.tsx`
- Modify: `src/features/quests/QuestsPage.test.tsx` (only assertions that referenced the removed surfaces)

- [ ] **Step 1: Rewrite QuestsPage's layout section**

Apply these changes to `src/features/quests/QuestsPage.tsx` (current line refs):

1. Delete imports of `useViewport` (line 5), `RocketRail` (12), `HeroBanner` (13), and drop `CBCaption`/`cbPanel`/`dowOf`/`CB` from imports **if now unused** (`dowOf` moves into MissionStrip; keep whatever the remaining code still uses — after this edit the file no longer uses `CB`, `CBCaption` [check the empty-state block: it uses `cbPanel` — keep `cbPanel` and `CB`]). Add `import { MissionStrip } from './MissionStrip'`.
2. Delete the `DAY_NAMES` constant (lines 18–26) — it lives in MissionStrip now.
3. Delete `const { phone } = useViewport()` (line 38).
4. Keep `dayStats` (line 47) exactly as is.
5. Delete the hero-panel block (lines 54–57: `bedtimeTasks`, `heroActivityId`) — Task 7 removes the prop it fed.
6. Replace the outer wrapper `className={phone ? '' : 'flex items-start gap-4'}` (line 65) with no className (plain `<div>`), and remove the inner `<div className="min-w-0 flex-1">` wrapper pair (lines 66/133) — single column now.
7. Replace lines 77–90 (the `{phone && <HeroBanner …/>}` line AND the whole mission-jar `<div style={cbPanel(...)}>…</div>` block) with:

```tsx
        <MissionStrip selectedDay={selectedDay} filteredChild={filteredChild} crew={crew} stats={dayStats} />
```

8. In the `ChapterStrip` render (line 118), delete the `heroActivityId={…}` prop line (Task 7 deletes the prop itself; doing both sides there keeps each commit green — so ONLY delete it here if you do it together with Task 7's ChapterStrip change; otherwise leave a literal `heroActivityId={undefined}`. Simplest: leave `heroActivityId={undefined}` in this task, Task 7 removes it).
9. Delete `{!phone && <RocketRail …/>}` (line 135).
10. `filteredChild` (line 62) is now used by MissionStrip — keep it.
11. Delete the files:

```bash
git rm src/features/quests/RocketRail.tsx src/features/quests/HeroBanner.tsx
```

(`RocketArt.tsx` stays — `FocusPage` imports it.)

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: exit 0 (nothing else imports the deleted files — verify with `grep -rn "RocketRail\|HeroBanner" src/` → only QuestsPage history; no hits).

- [ ] **Step 3: Update QuestsPage tests**

Run: `npx vitest run src/features/quests/QuestsPage.test.tsx`

Expected breakages and their fixes (preserve each test's intent):
- Any assertion on the old jar text pattern `★ N / M stars` → the strip renders `★ N / M` (no trailing " stars") — update the regex/string.
- Any `getAllByLabelText("Today's progress")` ambiguity disappears (was on both rail and banner); `getByLabelText("Today's progress")` should now find exactly the MissionStrip `<section>`.
- The celebration test (line 124) keys off pct ≥ 100 via state, not the removed components — should still pass unchanged.

Then: `npx vitest run` → all green.

- [ ] **Step 4: Commit**

```bash
git add -A src/features/quests
git commit -m "feat(quests): MissionStrip replaces mission jar, RocketRail and HeroBanner

Single progress surface; single-column page layout.

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 7: Card chrome diet — uniform grid, no mosaic, no auto-rows-fr

**Files:**
- Modify: `src/features/quests/ChapterStrip.tsx`
- Modify: `src/features/quests/StoryPanel.tsx`
- Modify: `src/features/quests/QuestsPage.tsx` (drop `heroActivityId={undefined}` leftover)
- Delete: `src/features/quests/shapePlan.ts`, `src/features/quests/shapePlan.test.ts`
- Modify: `src/features/quests/QuestsPage.test.tsx` (shape-dependent assertions, if any)

- [ ] **Step 1: Simplify ChapterStrip**

In `src/features/quests/ChapterStrip.tsx`:
- Remove the `getPanelShape` import (line 3) and the `heroActivityId` prop (interface line 14–15, destructure line 34).
- Change the grid (line 54) from `grid auto-rows-fr grid-cols-12 gap-3` to:

```tsx
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
```

- In the `StoryPanel` mapping (lines 55–65): delete the `index={i}` and `shape={…}` props (and the now-unused `i` param).

- [ ] **Step 2: Put StoryPanel on the diet**

Replace `src/features/quests/StoryPanel.tsx` with:

```tsx
import { useState } from 'react'
import { CB, CBBurst, CBCaption, CBCrewDot, cbPanel } from '../../design-system'
import { rotationFor } from '../../lib/hash'
import type { Activity, Child } from '../../types'

export interface StoryPanelProps {
  activity: Activity
  crew: Child[]
  isComplete: (childId: string) => boolean
  onToggle: (childId: string) => void
  /** Parent-mode only — omit to hide the edit affordance entirely. */
  onEdit?: () => void
}

export function StoryPanel({ activity, crew, isComplete, onToggle, onEdit }: StoryPanelProps) {
  const assignedCrew = crew.filter((c) => activity.assignees.includes(c.id))
  const isEvent = activity.type === 'EVENT'
  const doneCount = assignedCrew.filter((c) => isComplete(c.id)).length
  const allDone = !isEvent && assignedCrew.length > 0 && doneCount === assignedCrew.length
  const partiallyDone = !isEvent && doneCount > 0 && !allDone
  const rot = rotationFor(activity.id, 1)

  // Bumping a child's counter fires their avatar's celebrate clip on completion.
  const [cheers, setCheers] = useState<Record<string, number>>({})
  const toggle = (childId: string) => {
    if (!isComplete(childId)) setCheers((c) => ({ ...c, [childId]: (c[childId] ?? 0) + 1 }))
    onToggle(childId)
  }

  return (
    <div
      className="cb-interactive cb-lift cb-pop relative"
      style={cbPanel({ padding: 14, background: CB.paperHi, transform: `rotate(${rot}deg)` })}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          aria-hidden
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg"
          style={{ background: CB.paper, border: `2.5px solid ${CB.ink}` }}
        >
          {activity.icon}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {!isEvent && (
            <span className="border-2 border-cb-ink bg-cb-yellow px-1.5 py-0.5 font-display text-xs">
              +★{activity.stars}
            </span>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              title={`Edit ${activity.title}`}
              className="border-2 border-cb-ink bg-cb-paper-hi px-1 py-0.5 text-xs"
            >
              ✎
            </button>
          )}
        </div>
      </div>

      <h3 className="mt-2 font-display text-base leading-tight">{activity.title}</h3>
      {activity.description && <p className="mt-0.5 font-body text-xs text-cb-mute">{activity.description}</p>}

      {partiallyDone && (
        <div className="mt-1 inline-block">
          <CBCaption color={CB.orange} rot={0} style={{ fontSize: 12, padding: '2px 8px' }}>
            IN PROGRESS
          </CBCaption>
        </div>
      )}

      <div className={`mt-2 flex items-center gap-2 ${isEvent ? 'justify-start' : 'justify-end'}`}>
        {isEvent ? (
          <CBCaption color={CB.blue} rot={0} style={{ color: CB.paperHi }}>
            {activity.time ?? 'TODAY'}
          </CBCaption>
        ) : (
          <div className="flex gap-1" role="group" aria-label={`Who did ${activity.title}`}>
            {assignedCrew.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => toggle(c.id)}
                aria-pressed={isComplete(c.id)}
                aria-label={`${c.name} did ${activity.title}`}
                className="cb-bump"
              >
                <CBCrewDot child={c} done={isComplete(c.id)} size={44} celebrateSignal={cheers[c.id] ?? 0} />
              </button>
            ))}
          </div>
        )}
      </div>

      {allDone && (
        <>
          <span className="sr-only">All done!</span>
          <div aria-hidden className="absolute -right-3 -top-3">
            <CBBurst size={60} fill={CB.red} text="DONE!" rot={8} slap />
          </div>
        </>
      )}
    </div>
  )
}
```

What changed vs. today: no `shape`/`index` props, no `#N` badge, the 44px yellow `CBBurst` becomes a small `+★N` tag in the header, rotation ±1.5° → ±1°, one DONE! burst size, crew-dot buttons gain accessible names (fixes the a11y gap the measurement pass flagged), and completion taps fire the avatar celebrate clip.

- [ ] **Step 3: Delete shapePlan + drop the leftover prop**

```bash
git rm src/features/quests/shapePlan.ts src/features/quests/shapePlan.test.ts
```

In `src/features/quests/QuestsPage.tsx`, delete the `heroActivityId={undefined}` line left by Task 6.

- [ ] **Step 4: Run the suite; fix shape-dependent assertions**

Run: `npx vitest run`
Expected breakages: none known beyond possible KA-POW! text (only rendered for hero shape before — the celebration/DONE assertions in `QuestsPage.test.tsx` use crew-dot flows, and the IN PROGRESS test is shape-independent). Fix anything that asserted `#1` badges or `KA-POW!` to the new chrome, preserving intent.

- [ ] **Step 5: Commit**

```bash
git add -A src/features/quests
git commit -m "feat(quests): card chrome diet — uniform grid, no mosaic/auto-rows-fr

Fixes the half-empty hardcoded hero card and sibling row inflation; names
the crew completion buttons.

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 8: Slim the DayPicker tabs

**Files:**
- Modify: `src/features/quests/DayPicker.tsx:20-25`

- [ ] **Step 1: Lighter tab styling**

Replace the `className` array (lines 20–25) with:

```tsx
            className={[
              'shrink-0 border-2 border-cb-ink px-2.5 py-1.5 font-display text-xs',
              active ? 'bg-cb-yellow' : 'bg-cb-paper-hi cb-raise',
            ].join(' ')}
```

(Border 3px→2px, text-sm→text-xs, px-3→px-2.5, active tab loses the translate+offset shadow. `py-1.5` stays — tap height for kids.)

- [ ] **Step 2: Verify**

Run: `npx vitest run src/features/quests/QuestsPage.test.tsx`
Expected: PASS (day-picker test at line 180 selects by role/name, not classes).

- [ ] **Step 3: Commit**

```bash
git add src/features/quests/DayPicker.tsx
git commit -m "feat(quests): slim day-picker tabs

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 9: Avatars section in the /sprites dev gallery

So Leon's avatar sheets get the same drop-PNG-refresh-judge workflow as creatures.

**Files:**
- Modify: `src/features/preview/SpriteGalleryPage.tsx`
- Modify: `src/features/preview/SpriteGalleryPage.test.tsx` (add one test)

- [ ] **Step 1: Add the failing test**

Append to the existing describe block in `SpriteGalleryPage.test.tsx` (match the file's existing render helper/providers — it already renders the page under the app's providers; reuse that):

```tsx
  it('shows an avatar preview per crew member', () => {
    renderGallery() // reuse the file's existing helper
    expect(screen.getByText(/AVATARS/i)).toBeInTheDocument()
    // Seed family has 3 children; each gets a CBAvatar preview (static fallback in jsdom).
    expect(screen.getAllByTestId('gallery-avatar')).toHaveLength(3)
  })
```

Run: `npx vitest run src/features/preview/SpriteGalleryPage.test.tsx` → the new test FAILS.

- [ ] **Step 2: Implement the section**

In `SpriteGalleryPage.tsx`: import `useFamily` from `../../contexts/FamilyContext` and `CBAvatar` from `../../design-system`; read `const { children: crew } = useFamily()`; after the species grid, append a section following the page's existing panel styling:

```tsx
      <section className="mt-8">
        <CBCaption rot={-1}>AVATARS</CBCaption>
        <p className="mt-1 font-body text-xs text-cb-mute">
          Drop sheets at public/sprites/avatars/&lt;childId&gt;/idle.png (32×32 ×4 @4fps) and
          celebrate.png (32×32 ×6 @8fps), then refresh.
        </p>
        <div className="mt-3 flex flex-wrap gap-6">
          {crew.map((c) => (
            <div key={c.id} data-testid="gallery-avatar" className="text-center">
              <CBAvatar childId={c.id} name={c.name} staticSrc={c.avatar} size={96} />
              <p className="mt-1 font-display text-sm">{c.name}</p>
              <p className="font-body text-[10px] text-cb-mute">sprites/avatars/{c.id}/</p>
            </div>
          ))}
        </div>
      </section>
```

(Adapt imports/structure to the file's actual layout — read it first; it already imports `CBCaption`.)

- [ ] **Step 3: Run and commit**

Run: `npx vitest run src/features/preview/SpriteGalleryPage.test.tsx` → PASS.

```bash
git add src/features/preview/SpriteGalleryPage.tsx src/features/preview/SpriteGalleryPage.test.tsx
git commit -m "feat(sprites): avatar previews in the dev gallery

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 10: Full verification + browser pass + re-measure

**Files:** none (verification only; small fixes as found)

- [ ] **Step 1: Full local checks**

Run each; all must exit 0:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

- [ ] **Step 2: Browser verification (dev server + Browser pane)**

Start the `dev` launch config; at desktop 1280×800 on `/quests` verify:
- ONE progress surface: strip with caption chip, %+★ readout bottom-right, three milestone emoji, landing planet, rocket with flame + crew pod (static avatar heads until art lands).
- Completing a crew dot: rocket glides forward (~800ms), puffs fire once, whoosh plays (sound on), milestone lights when crossed, card shows DONE! at full completion — and sibling cards do NOT grow.
- Crew filter: strip captions `<NAME>'S JAR!`, solo passenger.
- 100%: landing planet scales up, Celebration overlay still fires.
- Mobile 375×812: first task card visibly on the initial screen; strip h-20 reads cleanly.
- Reduced motion (DevTools emulation): stars/flame/bob frozen, position updates instant.

- [ ] **Step 3: Re-measure against spec targets**

Via javascript_tool on `/quests` (desktop, empty state): count `border≥2px or box-shadow` elements above the fold — target ≤30 (was 58). On mobile: `getBoundingClientRect().top` of the first task card — target ≤~250px (was 485). Record both numbers in the run's `verification.md`.

- [ ] **Step 4: Commit any verification fixes, then hand off**

Follow the repo's dev-loop conventions from here: run artifacts under `.agent-loop/runs/<run-id>/`, PR against `main`, fresh-context review, merge policy per `.agent-loop/`.

---

## Self-review notes (already applied)

- Spec coverage: strip (T5–6), journey scene + animation (T2, T4), avatars incl. Family HQ via CBCrewDot (T3), card diet + both measured bugs (T7), DayPicker slim (T8), gallery pipeline promise (T9), testing + re-measure targets (T10). Deletion list corrected: RocketArt survives (Focus consumer).
- Types consistent: `CrewChild` gains optional `id`; `Child` (has `id/name/avatar/color`) satisfies it structurally everywhere it's passed.
- No placeholder steps; every code step carries the code.
