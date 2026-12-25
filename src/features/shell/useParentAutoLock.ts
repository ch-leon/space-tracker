import { useEffect } from 'react'
import { useAppSettings } from '../../contexts/AppSettingsContext'

/** How long an untouched iPad stays in parent mode. */
export const PARENT_IDLE_MS = 5 * 60_000

/** Leaves parent mode after five minutes without a touch or key press, so a forgotten unlock doesn't stay open. */
export function useParentAutoLock() {
  const { parentMode, exitParentMode } = useAppSettings()

  useEffect(() => {
    if (!parentMode) return
    let lastActive = Date.now()
    const check = () => {
      if (Date.now() - lastActive >= PARENT_IDLE_MS) exitParentMode()
    }
    const touch = () => {
      // iPadOS pauses timers while the screen is off: lock before counting this as activity.
      check()
      lastActive = Date.now()
    }
    const id = window.setInterval(check, 10_000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pointerdown', touch, true)
    window.addEventListener('keydown', touch, true)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pointerdown', touch, true)
      window.removeEventListener('keydown', touch, true)
    }
  }, [parentMode, exitParentMode])
}
