import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useAuth } from '../../contexts/AuthContext'
import { CB } from '../../design-system'
import { ParentModeControl } from './ParentModeControl'

/** Sticky top chrome: brand tag + sound toggle + parent-mode lock.
 * The "+ NEW PANEL" quick-add button lands with the activity modal (BAK-123). */
export function Header() {
  const { soundEnabled, setSoundEnabled } = useAppSettings()
  const { mode, signOut } = useAuth()

  return (
    <header
      className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b-[3.5px] border-cb-ink bg-cb-paper px-4 py-2"
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.5rem)' }}
    >
      <span
        className="font-display tracking-wide text-lg sm:text-2xl px-2 py-0.5 border-[3px] border-cb-ink bg-cb-red text-white"
        style={{ textShadow: `1.5px 1.5px 0 ${CB.ink}` }}
      >
        ★ SPACE TRACKER
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSoundEnabled(!soundEnabled)}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          className="flex items-center justify-center w-11 h-11 border-[3px] border-cb-ink bg-cb-paper-hi text-lg cb-raise"
        >
          {soundEnabled ? '🔊' : '🔇'}
        </button>
        {mode === 'supabase' && (
          <button
            type="button"
            onClick={() => void signOut()}
            aria-label="Sign out"
            title="Sign out"
            className="border-[3px] border-cb-ink bg-cb-paper-hi px-2 py-1 font-display text-xs tracking-wide cb-raise"
          >
            SIGN OUT
          </button>
        )}
        <ParentModeControl />
      </div>
    </header>
  )
}
