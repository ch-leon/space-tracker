import { useState } from 'react'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { CB, CBCaption, cbPanel } from '../../design-system'

/** Header lock toggle. Entering parent mode requires the PIN (first use sets it); exiting is immediate. */
export function ParentModeControl() {
  const { parentMode, hasPin, enterParentMode, exitParentMode } = useAppSettings()
  const [promptOpen, setPromptOpen] = useState(false)
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)

  function handleUnlockClick() {
    if (parentMode) {
      exitParentMode()
      return
    }
    setPin('')
    setError(null)
    setPromptOpen(true)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const ok = enterParentMode(pin)
    if (ok) {
      setPromptOpen(false)
      setPin('')
      setError(null)
    } else {
      setError('Wrong PIN — try again.')
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleUnlockClick}
        aria-pressed={parentMode}
        title={parentMode ? 'Exit parent mode' : 'Enter parent mode'}
        className="flex items-center justify-center w-10 h-10 border-[3px] border-cb-ink bg-cb-paper-hi text-lg"
      >
        {parentMode ? '🔓' : '🔒'}
      </button>

      {promptOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enter parent PIN"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <form onSubmit={handleSubmit} style={cbPanel({ padding: 24, width: 280, background: CB.paperHi })}>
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
                onClick={() => setPromptOpen(false)}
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
