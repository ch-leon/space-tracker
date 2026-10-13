import { useEffect, useMemo, useState } from 'react'
import { MC, CBAvatar, CBCaption, CBDots, CBSprite, mcPanel } from '../../design-system'
import { useFamily } from '../../contexts/FamilyContext'
import { CLIP_NAMES, COLLECTION_SPECIES, LOCO_CLIP_NAMES, STARTER_SPECIES, locoClipFor } from '../creature/species'

/** 128× frames need small scales; legacy 32× still readable at 2–3×. */
const SCALES = [1, 2, 3] as const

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
  }, [srcs])
  return count
}

function SpeciesSection({
  species,
  scale,
  badge,
}: {
  species: (typeof STARTER_SPECIES)[number]
  scale: number
  badge?: string
}) {
  // Registry is static per species — memoize so useLoadedCount's effect only re-runs
  // when the species actually changes, not on every render.
  const careSrcs = useMemo(() => CLIP_NAMES.map((n) => species.clips[n].src), [species.clips])
  const locoSrcs = useMemo(
    () => LOCO_CLIP_NAMES.map((n) => locoClipFor(species, n).src).filter((src, i, arr) => arr.indexOf(src) === i),
    [species],
  )
  const srcs = useMemo(() => [...careSrcs, ...locoSrcs], [careSrcs, locoSrcs])
  const loadedCount = useLoadedCount(srcs)
  const total = CLIP_NAMES.length + (species.loco ? Object.keys(species.loco).length : 0)
  return (
    <section className="mb-8 p-5" style={mcPanel()}>
      <div className="absolute inset-0 overflow-hidden">
        <CBDots color={species.color} size={12} opacity={0.1} />
      </div>
      <div className="relative mb-4 flex items-end justify-between gap-4">
        <h2 className="font-display text-3xl uppercase text-mc-ink">
          {species.emoji} {species.name}
          {badge && <span className="ml-2 font-body text-sm font-bold text-mc-mute">{badge}</span>}
        </h2>
        <span className="font-body text-sm font-bold text-mc-mute">
          {loadedCount}/{total} sheets loaded
        </span>
      </div>
      <div className="relative flex flex-wrap gap-5">
        {CLIP_NAMES.map((clipName) => {
          const clip = species.clips[clipName]
          return (
            <div key={clipName} className="flex flex-col items-center gap-1">
              <div className="rounded-xl border-2 border-mc-ink bg-mc-paper-hi p-2">
                <CBSprite clip={clip} fallback={species.emoji} alt={`${species.name} ${clipName}`} scale={scale} />
              </div>
              <div className="font-display text-sm uppercase text-mc-ink">{clipName}</div>
              <div className="font-body text-xs font-bold text-mc-mute">
                {clip.frameWidth}×{clip.frameHeight} · {clip.frameCount}f · {clip.fps}fps
              </div>
            </div>
          )
        })}
        {species.loco &&
          (Object.keys(species.loco) as Array<keyof NonNullable<typeof species.loco>>).map((clipName) => {
            const clip = locoClipFor(species, clipName)
            return (
              <div key={clipName} className="flex flex-col items-center gap-1">
                <div className="rounded-xl border-2 border-mc-ink bg-mc-paper-hi p-2">
                  <CBSprite clip={clip} fallback={species.emoji} alt={`${species.name} ${clipName}`} scale={scale} />
                </div>
                <div className="font-display text-sm uppercase text-mc-ink">{clipName}</div>
                <div className="font-body text-xs font-bold text-mc-mute">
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
  const [scale, setScale] = useState<number>(1)
  const reduced = useReducedMotionFlag()
  const { children: crew } = useFamily()

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <CBCaption color={MC.gold} rot={-2}>
            ★ DEV TOOL
          </CBCaption>
          <h1 className="font-display text-4xl uppercase leading-[0.9] text-mc-ink">SPRITE GALLERY</h1>
        </div>
        <div className="flex gap-2" role="group" aria-label="Sprite scale">
          {SCALES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScale(s)}
              aria-pressed={scale === s}
              className="rounded-xl border-2 border-mc-ink px-3 py-1 font-display"
              style={{ background: scale === s ? MC.gold : MC.paperHi }}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>

      {reduced && (
        <div className="mb-4 px-4 py-2 font-body text-sm font-bold text-mc-mute" style={mcPanel()}>
          prefers-reduced-motion is on — sprites hold frame 0 (expected, not a bug).
        </div>
      )}

      {STARTER_SPECIES.map((s) => (
        <SpeciesSection key={s.key} species={s} scale={scale} badge="starter" />
      ))}
      {COLLECTION_SPECIES.map((s) => (
        <SpeciesSection key={s.key} species={s} scale={scale} badge="collection" />
      ))}

      <p className="mb-8 font-body text-sm font-bold text-mc-mute">
        Workflow: save a sheet to <code>public/sprites/&lt;species&gt;/&lt;clip&gt;.png</code> (horizontal strip), refresh this
        page. Frame size / count / fps live in <code>src/features/creature/species.ts</code>.
      </p>

      <section className="mt-8">
        <CBCaption rot={-1}>AVATARS</CBCaption>
        <p className="mt-1 font-body text-xs text-mc-mute">
          Drop sheets at public/sprites/avatars/&lt;childId&gt;/idle.png (32×32 ×4 @4fps) and
          celebrate.png (32×32 ×6 @8fps), then refresh.
        </p>
        <div className="mt-3 flex flex-wrap gap-6">
          {crew.map((c) => (
            <div key={c.id} data-testid="gallery-avatar" className="text-center">
              <CBAvatar childId={c.id} name={c.name} staticSrc={c.avatar} size={96} />
              <p className="mt-1 font-display text-sm">{c.name}</p>
              <p className="font-body text-[10px] text-mc-mute">sprites/avatars/{c.id}/</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
