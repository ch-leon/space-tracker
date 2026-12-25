import { useCallback, useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

export interface CBDialogProps {
  open: boolean
  label: string
  onClose: () => void
  /** Either static content, or a render prop receiving the same `close()` (with
   * focus-restore) that Escape uses — so an in-dialog Cancel/Save button behaves
   * identically to dismissing the dialog any other way. */
  children: ReactNode | ((close: () => void) => ReactNode)
  panelStyle?: CSSProperties
  panelClassName?: string
}

/**
 * Shared modal shell: overlay, Escape-to-close, a Tab focus trap, and focus-return to
 * whatever triggered it. Extracted once a third modal needed this (ParentModeControl and
 * ActivityModal each had their own copy first) so the mechanics can't drift between them.
 *
 * Content that wants its own initial-focus target (e.g. an activity form's title input)
 * still manages that itself in an effect — this component only owns open/close/trap.
 */
export function CBDialog({ open, label, onClose, children, panelStyle, panelClassName }: CBDialogProps) {
  const triggerRef = useRef<HTMLElement | null>(null)
  const wasOpenRef = useRef(false)
  const dialogRef = useRef<HTMLDivElement>(null)

  // Capture the pre-open focus during RENDER, not an effect — a child's own effect
  // (e.g. focusing its first field) would otherwise run before ours and we'd capture
  // that instead of the real trigger. Runs once per false->true transition.
  if (open && !wasOpenRef.current) {
    triggerRef.current = document.activeElement as HTMLElement | null
  }
  wasOpenRef.current = open

  const close = useCallback(() => {
    onClose()
    triggerRef.current?.focus()
  }, [onClose])

  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }
      if (e.key !== 'Tab' || !dialogRef.current) return
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button, input, textarea, select, [href], [tabindex]:not([tabindex="-1"])',
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, close])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="cb-overlay-in fixed inset-0 z-50 flex overflow-y-auto bg-black/50 p-4"
    >
      {/* Auto margins centre a short panel but, unlike items-center, never push a tall one off the top. */}
      <div className="m-auto flex w-full justify-center">
        <div ref={dialogRef} style={panelStyle} className={`cb-pop-in ${panelClassName ?? 'my-8 w-full max-w-lg'}`}>
          {typeof children === 'function' ? children(close) : children}
        </div>
      </div>
    </div>
  )
}
