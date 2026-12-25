import { useEffect, useRef } from 'react'
import { MC, CBBurst, CBConfetti, CBCrewDot, mcPanel, type CrewChild } from '../../design-system'
import { CBSound } from '../../lib/audio'

export interface CelebrationProps {
  onDismiss: () => void
  /** Faces in the picture-first overlay (filtered child, or the whole crew). */
  crew: CrewChild[]
}

/** Full-screen full-day celebration. Dismiss on tap anywhere, Escape, or the button —
 * keyboard users must never be locked behind a click-only overlay. */
export function Celebration({ onDismiss, crew }: CelebrationProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    triggerRef.current = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    CBSound.play('fanfare')
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        onDismiss()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      triggerRef.current?.focus()
    }
  }, [onDismiss])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Full star day"
      onClick={onDismiss}
      className="cb-overlay-in fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/50"
    >
      <CBConfetti />
      <div className="cb-pop-in text-center" style={mcPanel({ padding: 32, background: MC.paperHi })}>
        <div className="flex justify-center" data-testid="celebration-crew">
          {crew.map((c, i) => (
            <div
              key={c.id ?? c.name}
              style={{
                marginLeft: i === 0 ? 0 : -16,
                animation: `cb-rocket-bob 1.2s ease-in-out ${i * 80}ms infinite`,
              }}
            >
              <CBCrewDot child={c} size={88} done />
            </div>
          ))}
        </div>
        <div className="mt-1 font-display text-7xl leading-none" aria-hidden>
          ⭐
        </div>
        <div className="mx-auto mt-1 w-fit">
          <CBBurst size={110} fill={MC.night} text={'KA-POW!'} textColor={MC.paperHi} fontSize={18} rot={-4} slap />
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDismiss()
          }}
          aria-label="Close"
          className="mt-4 rounded-xl border-2 border-mc-ink bg-mc-gold px-5 py-3 font-display text-4xl leading-none"
        >
          ★
        </button>
        <p className="mt-2 font-body text-sm font-bold text-mc-mute">or tap anywhere</p>
      </div>
    </div>
  )
}
