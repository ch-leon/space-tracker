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

// Probe outcomes are remembered per sheet URL for the session: a board full of crew
// dots must not re-request a missing sheet (404) on every mount.
const probeCache = new Map<string, 'ok' | 'fail'>()

/** Test hook: reset the module-level probe cache between tests. */
export function __clearAvatarProbeCache(): void {
  probeCache.clear()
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
  const celebrate = avatarClip(childId, 'celebrate')
  const [idleOk, setIdleOk] = useState(() => probeCache.get(idle.src) === 'ok')
  const [celebrateOk, setCelebrateOk] = useState(() => probeCache.get(celebrate.src) === 'ok')
  const [clipName, setClipName] = useState<CBAvatarClipName>('idle')
  const lastSignal = useRef(celebrateSignal)

  useEffect(() => {
    if (celebrateSignal === lastSignal.current) return
    lastSignal.current = celebrateSignal
    // Only play celebrate when that sheet is confirmed present — otherwise CBSprite
    // would flash the emoji fallback for the whole clip window.
    if (!idleOk || !celebrateOk) return
    setClipName('celebrate')
    const clip = CLIPS.celebrate
    const id = setTimeout(() => setClipName('idle'), (clip.frameCount / clip.fps) * 1000)
    return () => clearTimeout(id)
  }, [celebrateSignal, idleOk, celebrateOk])

  const probe = (src: string, onOk: () => void) => (
    <img
      src={src}
      alt=""
      aria-hidden
      style={{ display: 'none' }}
      onLoad={() => {
        probeCache.set(src, 'ok')
        onOk()
      }}
      onError={() => {
        probeCache.set(src, 'fail')
      }}
    />
  )

  return (
    <div style={{ width: size, height: size, position: 'relative' }}>
      {/* Probe sheets off-screen once per session; browsers cache them so CBSprite
          re-loads free. The celebrate probe only runs once idle exists. */}
      {probeCache.get(idle.src) === undefined && probe(idle.src, () => setIdleOk(true))}
      {idleOk && probeCache.get(celebrate.src) === undefined && probe(celebrate.src, () => setCelebrateOk(true))}
      {idleOk ? (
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
