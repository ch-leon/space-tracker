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
