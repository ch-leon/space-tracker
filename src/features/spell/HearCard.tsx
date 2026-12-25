import type { ReactNode } from 'react'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { MC, mcPanel } from '../../design-system'
import { speak } from '../../lib/speech'

/** A choice card with a speaker under it, so a child who can't read yet can hear what it is before picking. */
export function HearCard({ name, says, children }: { name: string; says: string; children: ReactNode }) {
  const { soundEnabled } = useAppSettings()
  return (
    <div className="flex flex-col items-center gap-2">
      {children}
      <button
        type="button"
        onClick={() => speak(says, { enabled: soundEnabled })}
        aria-label={`Hear about ${name}`}
        className="flex h-16 w-24 touch-manipulation items-center justify-center text-3xl"
        style={mcPanel({ background: MC.core })}
      >
        <span aria-hidden>🔊</span>
      </button>
    </div>
  )
}
