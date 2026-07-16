import { useEffect, useRef } from 'react'
import { CB, CBBurst, CBConfetti, cbPanel } from '../../design-system'

export interface CelebrationProps {
  onDismiss: () => void
}

/** Full-screen full-day celebration. Dismiss on tap anywhere, Escape, or the button —
 * keyboard users must never be locked behind a click-only overlay. */
export function Celebration({ onDismiss }: CelebrationProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    triggerRef.current = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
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
      <div className="cb-pop-in text-center" style={cbPanel({ padding: 32, background: CB.paperHi })}>
        <CBBurst size={180} fill={CB.red} text={'KA-POW!\nFULL STAR\nDAY!'} fontSize={22} rot={-4} slap />
        <button
          ref={closeRef}
          type="button"
          onClick={onDismiss}
          className="mt-4 border-[3px] border-cb-ink bg-cb-yellow px-6 py-2 font-display text-lg"
        >
          ★ CLOSE
        </button>
        <p className="mt-2 font-body text-sm font-bold text-cb-mute">or tap anywhere</p>
      </div>
    </div>
  )
}
