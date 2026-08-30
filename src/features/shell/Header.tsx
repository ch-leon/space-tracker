import { useAppSettings } from '../../contexts/AppSettingsContext'
import { MC } from '../../design-system'
import { ParentModeControl } from './ParentModeControl'

/** Sticky top chrome: brand tag + sound toggle + parent-mode lock. */
export function Header() {
  const { soundEnabled, setSoundEnabled } = useAppSettings()

  return (
    <header
      className="sticky top-0 z-40 flex items-center justify-between gap-3 px-4 py-2"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 0.5rem)',
        background: MC.paper,
        borderBottom: `2px solid ${MC.ink}22`,
        boxShadow: '0 2px 8px rgba(26, 35, 50, 0.06)',
      }}
    >
      <span
        className="rounded-xl px-2.5 py-1 font-display text-lg tracking-wide sm:text-2xl"
        style={{
          background: MC.night,
          color: MC.paperHi,
          border: `2px solid ${MC.ink}`,
        }}
      >
        THE CREW
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSoundEnabled(!soundEnabled)}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-lg"
          style={{ border: `2px solid ${MC.ink}`, background: MC.paperHi }}
        >
          {soundEnabled ? '🔊' : '🔇'}
        </button>
        <ParentModeControl />
      </div>
    </header>
  )
}
