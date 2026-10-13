import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useAuth } from '../../contexts/AuthContext'
import { MC } from '../../design-system'
import { ParentModeControl } from './ParentModeControl'

/** Sticky top chrome: brand tag + sound toggle + parent-mode lock.
 * The "+ NEW PANEL" quick-add button lands with the activity modal (BAK-123). */
export function Header() {
  const { soundEnabled, setSoundEnabled } = useAppSettings()
  const { mode, signOut } = useAuth()

  return (
    <header
      className="sticky top-0 z-40 flex items-center justify-between gap-3 px-4 py-2"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 0.5rem)',
        background: MC.paper,
        color: MC.ink,
        borderBottom: `2px solid ${MC.ink}`,
      }}
    >
      <span className="font-display text-xs tracking-wide sm:text-sm" style={{ color: MC.ink }}>
        ★ SPACE TRACKER
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSoundEnabled(!soundEnabled)}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-lg"
          style={{ border: `2px solid ${MC.ink}`, background: MC.paperHi, color: MC.ink }}
        >
          {soundEnabled ? '🔊' : '🔇'}
        </button>
        {mode === 'supabase' && (
          <button
            type="button"
            onClick={() => void signOut()}
            aria-label="Sign out"
            title="Sign out"
            className="rounded-xl px-2 py-1 font-display text-xs tracking-wide"
            style={{ border: `2px solid ${MC.ink}`, background: MC.paperHi, color: MC.ink }}
          >
            SIGN OUT
          </button>
        )}
        <ParentModeControl />
      </div>
    </header>
  )
}
