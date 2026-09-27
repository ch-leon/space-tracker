import { useCallback, useEffect, useRef, useState } from 'react'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { CB, CBCaption, cbPanel } from '../../design-system'

/** Header lock toggle. Entering parent mode requires the PIN (first use sets it); exiting is immediate. */
export function ParentModeControl() {
  const { parentMode, hasPin, enterParentMode, exitParentMode } = useAppSettings()
  const [promptOpen, setPromptOpen] = useState(false)
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  const closePrompt = useCallback(() => {
    setPromptOpen(false)
    // Return focus to the control that opened the dialog.
    triggerRef.current?.focus()
  }, [])

  function handleUnlockClick() {
    if (parentMode) {
      exitParentMode()
      return
    }
    setPin('')
    setError(null)
    setPromptOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (pin.length === 0) {
      setError('Enter a PIN first.')
      return
    }
    const ok = await Promise.resolve(enterParentMode(pin))
    if (ok) {
      setPin('')
      setError(null)
      closePrompt()
    } else {
      setError('Wrong PIN — try again.')
    }
  }

  // Escape-to-close + a Tab focus trap while the dialog is open — this is the app's
  // first modal, so the pattern here is what BAK-123's activity modal should follow
  // (or extract into a shared CBDialog primitive if a third modal needs it).
  useEffect(() => {
    if (!promptOpen) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        closePrompt()
        return
      }
      if (e.key !== 'Tab' || !dialogRef.current) return
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button, input, [href], select, textarea, [tabindex]:not([tabindex="-1"])',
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
  }, [promptOpen, closePrompt])

  return (
    <>
      {parentMode && (
        <span className="border-[3px] border-cb-ink bg-cb-yellow px-2 py-1 font-display text-xs tracking-wide">
          PARENT MODE
        </span>
      )}
      <button
        ref={triggerRef}
        type="button"
        onClick={handleUnlockClick}
        aria-pressed={parentMode}
        aria-label={parentMode ? 'Exit parent mode' : 'Enter parent mode'}
        title={parentMode ? 'Exit parent mode' : 'Enter parent mode'}
        className={`flex items-center justify-center w-11 h-11 border-[3px] border-cb-ink text-lg cb-raise ${parentMode ? 'bg-cb-yellow' : 'bg-cb-paper-hi'}`}
      >
        {parentMode ? '🔓' : '🔒'}
      </button>

      {promptOpen && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Enter parent PIN"
          className="cb-overlay-in fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <form className="cb-pop-in" onSubmit={handleSubmit} style={cbPanel({ padding: 24, width: 280, background: CB.paperHi })}>
            <CBCaption rot={-1.5}>{hasPin ? 'PARENT PIN' : 'SET A PIN'}</CBCaption>
            <label htmlFor="parent-pin" className="block mt-4 mb-1 font-body font-bold text-sm">
              {hasPin ? 'Enter your PIN' : 'Choose a PIN for parent mode'}
            </label>
            <input
              id="parent-pin"
              type="password"
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full border-[3px] border-cb-ink px-3 py-2 font-body text-lg tracking-widest"
            />
            {error && (
              <p role="alert" className="mt-2 text-sm font-body font-bold text-cb-red">
                {error}
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={closePrompt}
                className="flex-1 border-[3px] border-cb-ink bg-cb-paper-hi py-2 font-display"
              >
                CANCEL
              </button>
              <button type="submit" className="flex-1 border-[3px] border-cb-ink bg-cb-yellow py-2 font-display">
                {hasPin ? 'UNLOCK' : 'SET PIN'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
