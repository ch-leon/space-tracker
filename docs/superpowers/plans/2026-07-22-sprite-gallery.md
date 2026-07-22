# Sprite Dev Gallery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A dev-only `/sprites` route where Leon drops sprite-sheet PNGs into `public/sprites/<species>/` and immediately sees every clip animating at game scale, plus a CBSprite load-cache so clip switches never flash the emoji fallback.

**Architecture:** A pure-render page beside the existing `/preview` gallery that iterates `STARTER_SPECIES` × `CLIP_NAMES` through the real `CBSprite` pipeline. The only behavioral change is inside `CBSprite`: a module-level `Map<string, 'loaded' | 'failed'>` seeded before first paint so known sheets render instantly.

**Tech Stack:** React 18 + TypeScript, Vitest + RTL, existing design system (`cbPanel`, `CBDots`, `CBCaption`, `CBSprite`).

**Spec:** `docs/superpowers/specs/2026-07-22-sprite-gallery-design.md`

---

## File map

| File | Action | Responsibility |
|---|---|---|
| `src/design-system/CBSprite.tsx` | Modify | Per-src load-state cache |
| `src/design-system/CBSprite.test.tsx` | Modify | New cache tests |
| `src/features/preview/SpriteGalleryPage.tsx` | Create | The gallery page |
| `src/features/preview/SpriteGalleryPage.test.tsx` | Create | Gallery tests |
| `src/App.tsx` | Modify | `/sprites` route |

---

### Task 1: CBSprite load-state cache (TDD)

**Files:**
- Modify: `src/design-system/CBSprite.tsx`
- Test: `src/design-system/CBSprite.test.tsx`

- [ ] **Step 1.1: Add the failing tests**

Append to the `describe('CBSprite', ...)` block in `src/design-system/CBSprite.test.tsx`
(note: import `__clearSpriteLoadCache` — added in step 1.3 — alongside `CBSprite`, and
call it in the existing `beforeEach` so tests stay isolated):

```typescript
  it('renders the sheet immediately on remount once that src has loaded before', () => {
    const { unmount } = render(<CBSprite clip={clip} fallback="🐣" alt="sprite" />)
    const sheet = screen.getByRole('img', { name: 'sprite' }).querySelector('img') as HTMLImageElement
    act(() => {
      sheet.dispatchEvent(new Event('load'))
    })
    unmount()
    // Second mount, same src: no fallback flash — frame div present from first paint.
    render(<CBSprite clip={clip} fallback="🐣" alt="sprite2" />)
    expect(screen.queryByText('🐣')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'sprite2' }).querySelector('[data-frame]')).toBeInTheDocument()
  })

  it('shows the fallback for a src that previously failed', () => {
    const { unmount } = render(<CBSprite clip={clip} fallback="🐣" alt="sprite" />)
    const sheet = screen.getByRole('img', { name: 'sprite' }).querySelector('img') as HTMLImageElement
    act(() => {
      sheet.dispatchEvent(new Event('error'))
    })
    unmount()
    render(<CBSprite clip={clip} fallback="🐣" alt="sprite2" />)
    expect(screen.getByText('🐣')).toBeInTheDocument()
  })
```

And in the existing `beforeEach`:

```typescript
  beforeEach(() => {
    vi.useFakeTimers()
    mockMatchMedia(false)
    __clearSpriteLoadCache()
  })
```

- [ ] **Step 1.2: Run tests to verify the new ones fail**

Run: `npm test -- src/design-system/CBSprite.test.tsx`
Expected: FAIL — `__clearSpriteLoadCache` is not exported (and after adding a stub
export, the remount test fails because the second mount shows the fallback).

- [ ] **Step 1.3: Implement the cache**

In `src/design-system/CBSprite.tsx`, add above the component (after
`prefersReducedMotion`):

```typescript
// Sheets load once per session; remembering the outcome lets clip switches and
// remounts of an already-loaded sheet skip the emoji-fallback flash entirely.
const loadCache = new Map<string, 'loaded' | 'failed'>()

/** Test hook: reset the module-level cache between tests. */
export function __clearSpriteLoadCache(): void {
  loadCache.clear()
}
```

Replace the component's state initialization and the clip-change effect:

```typescript
export function CBSprite({ clip, fallback, alt, scale = 4 }: CBSpriteProps) {
  const [loaded, setLoaded] = useState(() => loadCache.get(clip.src) === 'loaded')
  const [failed, setFailed] = useState(() => loadCache.get(clip.src) === 'failed')
  const [frame, setFrame] = useState(0)
  const clipRef = useRef(clip)

  // Restart from frame 0 whenever the clip changes; seed load state from the cache.
  useEffect(() => {
    if (clipRef.current.src !== clip.src) {
      clipRef.current = clip
      setLoaded(loadCache.get(clip.src) === 'loaded')
      setFailed(loadCache.get(clip.src) === 'failed')
      setFrame(0)
    }
  }, [clip])
```

And record outcomes in the probe img handlers:

```typescript
        onLoad={() => {
          loadCache.set(clip.src, 'loaded')
          setLoaded(true)
        }}
        onError={() => {
          loadCache.set(clip.src, 'failed')
          setFailed(true)
        }}
```

- [ ] **Step 1.4: Run tests to verify they pass**

Run: `npm test -- src/design-system/CBSprite.test.tsx`
Expected: PASS (all, including the four pre-existing tests).

- [ ] **Step 1.5: Commit**

```bash
git add src/design-system/CBSprite.tsx src/design-system/CBSprite.test.tsx
git commit -m "feat(design-system): CBSprite per-src load cache — no fallback flash on clip switch

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: SpriteGalleryPage (TDD)

**Files:**
- Create: `src/features/preview/SpriteGalleryPage.tsx`
- Test: `src/features/preview/SpriteGalleryPage.test.tsx`

- [ ] **Step 2.1: Write the failing tests**

Create `src/features/preview/SpriteGalleryPage.test.tsx`:

```typescript
import { render, screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SpriteGalleryPage } from './SpriteGalleryPage'
import { CLIP_NAMES, STARTER_SPECIES } from '../creature/species'

function mockMatchMedia() {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    onchange: null,
    dispatchEvent: vi.fn(),
  }))
}

describe('SpriteGalleryPage', () => {
  beforeEach(() => {
    mockMatchMedia()
  })

  it('renders a section per starter species with a sprite per clip', () => {
    render(<SpriteGalleryPage />)
    for (const species of STARTER_SPECIES) {
      expect(screen.getByRole('heading', { name: new RegExp(species.name, 'i') })).toBeInTheDocument()
      for (const clipName of CLIP_NAMES) {
        expect(screen.getByRole('img', { name: `${species.name} ${clipName}` })).toBeInTheDocument()
      }
    }
  })

  it('shows per-species loaded-sheet counters (0/7 before any art exists)', () => {
    render(<SpriteGalleryPage />)
    expect(screen.getAllByText(`0/${CLIP_NAMES.length} sheets loaded`)).toHaveLength(STARTER_SPECIES.length)
  })

  it('scale toggle changes rendered sprite dimensions', () => {
    render(<SpriteGalleryPage />)
    const species = STARTER_SPECIES[0]
    const sprite = () => screen.getByRole('img', { name: `${species.name} idle` }) as HTMLElement
    const clip = species.clips.idle
    expect(sprite().style.width).toBe(`${clip.frameWidth * 4}px`) // default 4×
    fireEvent.click(screen.getByRole('button', { name: '2×' }))
    expect(sprite().style.width).toBe(`${clip.frameWidth * 2}px`)
    fireEvent.click(screen.getByRole('button', { name: '6×' }))
    expect(sprite().style.width).toBe(`${clip.frameWidth * 6}px`)
  })
})
```

- [ ] **Step 2.2: Run tests to verify they fail**

Run: `npm test -- src/features/preview/SpriteGalleryPage.test.tsx`
Expected: FAIL — cannot resolve `./SpriteGalleryPage`.

- [ ] **Step 2.3: Write the implementation**

Create `src/features/preview/SpriteGalleryPage.tsx`:

```typescript
import { useEffect, useState } from 'react'
import { CB, CBCaption, CBDots, CBSprite, cbPanel } from '../../design-system'
import { CLIP_NAMES, STARTER_SPECIES } from '../creature/species'

const SCALES = [2, 4, 6] as const

function useReducedMotionFlag(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return reduced
}

/** Counts sheets that actually load, independent of CBSprite's internals. */
function useLoadedCount(srcs: string[]): number {
  const [count, setCount] = useState(0)
  useEffect(() => {
    let alive = true
    setCount(0)
    for (const src of srcs) {
      const img = new Image()
      img.onload = () => {
        if (alive) setCount((c) => c + 1)
      }
      img.src = src
    }
    return () => {
      alive = false
    }
    // srcs derive from the static registry — join is a stable identity for the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [srcs.join()])
  return count
}

function SpeciesSection({ speciesIndex, scale }: { speciesIndex: number; scale: number }) {
  const species = STARTER_SPECIES[speciesIndex]
  const loadedCount = useLoadedCount(CLIP_NAMES.map((n) => species.clips[n].src))
  return (
    <section className="mb-8 p-5" style={cbPanel()}>
      <div className="absolute inset-0 overflow-hidden">
        <CBDots color={species.color} size={12} opacity={0.1} />
      </div>
      <div className="relative mb-4 flex items-end justify-between gap-4">
        <h2 className="font-display text-3xl uppercase text-cb-ink">
          {species.emoji} {species.name}
        </h2>
        <span className="font-body text-sm font-bold text-cb-mute">
          {loadedCount}/{CLIP_NAMES.length} sheets loaded
        </span>
      </div>
      <div className="relative flex flex-wrap gap-5">
        {CLIP_NAMES.map((clipName) => {
          const clip = species.clips[clipName]
          return (
            <div key={clipName} className="flex flex-col items-center gap-1">
              <div className="border-[3px] border-cb-ink bg-cb-paper-hi p-2">
                <CBSprite clip={clip} fallback={species.emoji} alt={`${species.name} ${clipName}`} scale={scale} />
              </div>
              <div className="font-display text-sm uppercase text-cb-ink">{clipName}</div>
              <div className="font-body text-xs font-bold text-cb-mute">
                {clip.frameWidth}×{clip.frameHeight} · {clip.frameCount}f · {clip.fps}fps
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

/** Dev-only sprite-sheet gallery (like /preview): save a PNG under public/sprites/<key>/,
 * refresh, and judge every clip through the real CBSprite pipeline. Not in the nav. */
export function SpriteGalleryPage() {
  const [scale, setScale] = useState<number>(4)
  const reduced = useReducedMotionFlag()

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <CBCaption color={CB.yellow} rot={-2}>
            ★ DEV TOOL
          </CBCaption>
          <h1 className="font-display text-4xl uppercase leading-[0.9] text-cb-ink">SPRITE GALLERY</h1>
        </div>
        <div className="flex gap-2" role="group" aria-label="Sprite scale">
          {SCALES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScale(s)}
              aria-pressed={scale === s}
              className="border-[3px] border-cb-ink px-3 py-1 font-display"
              style={{ background: scale === s ? CB.yellow : CB.paperHi }}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>

      {reduced && (
        <div className="mb-4 px-4 py-2 font-body text-sm font-bold text-cb-mute" style={cbPanel()}>
          prefers-reduced-motion is on — sprites hold frame 0 (expected, not a bug).
        </div>
      )}

      {STARTER_SPECIES.map((s, i) => (
        <SpeciesSection key={s.key} speciesIndex={i} scale={scale} />
      ))}

      <p className="mb-8 font-body text-sm font-bold text-cb-mute">
        Workflow: save a sheet to <code>public/sprites/&lt;species&gt;/&lt;clip&gt;.png</code> (horizontal strip), refresh this
        page. Frame size / count / fps live in <code>src/features/creature/species.ts</code>.
      </p>
    </div>
  )
}
```

- [ ] **Step 2.4: Run tests to verify they pass**

Run: `npm test -- src/features/preview/SpriteGalleryPage.test.tsx`
Expected: PASS. (jsdom never fires `Image.onload`, so the counter stays 0 — exactly what
the counter test asserts.)

- [ ] **Step 2.5: Commit**

```bash
git add src/features/preview/SpriteGalleryPage.tsx src/features/preview/SpriteGalleryPage.test.tsx
git commit -m "feat(preview): sprite gallery dev page — all species clips at game scale

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Route + full gate

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 3.1: Add the route**

In `src/App.tsx`, add the import after the `PreviewGallery` import (line 12):

```typescript
import { SpriteGalleryPage } from './features/preview/SpriteGalleryPage'
```

Add the route after the `preview` route (line 27):

```typescript
        // Sprite-sheet art iteration gallery — dev tool, stays out of the nav.
        { path: 'sprites', element: <SpriteGalleryPage /> },
```

- [ ] **Step 3.2: Full gate**

Run: `npm run typecheck && npm run lint && npm test && npm run build`
Expected: all green.

- [ ] **Step 3.3: Browser check**

Open the dev server at `/sprites`: 4 species sections × 7 clips, all showing emoji
fallbacks with metadata labels and `0/7 sheets loaded`; scale buttons resize sprites.
Drop any test PNG at `public/sprites/ember/idle.png` and refresh: the idle cell renders
it and the counter reads `1/7`.

- [ ] **Step 3.4: Commit**

```bash
git add src/App.tsx
git commit -m "feat(preview): register /sprites dev route

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```
