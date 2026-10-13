// src/features/read/SoundsPage.tsx
import { useEffect, useState } from 'react'
import { MC, mcPanel } from '../../design-system'
import { LETTER_ORDER } from '../../lib/read/content/letters'
import { CLIP_BASE, playClip, unlockAudio } from '../../lib/clips'
import type { PhonemeId } from '../../lib/read/types'

interface ManifestEntry {
  id: string
  letter: string
  exampleWord: string
  source: 'ai' | 'recorded'
  provider?: string
  model?: string
  voice?: string
  generatedAt?: string
}

/** Dev/QA tool, out of the nav like /sprites: hear every phonics clip and where it came from. */
export function SoundsPage() {
  const [manifest, setManifest] = useState<Record<string, ManifestEntry> | null>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    let alive = true
    fetch(`${CLIP_BASE}/manifest.json`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: Record<string, ManifestEntry>) => {
        if (alive) setManifest(data)
      })
      .catch(() => {
        if (alive) setMissing(true)
      })
    return () => {
      alive = false
    }
  }, [])

  function play(phoneme: PhonemeId) {
    unlockAudio()
    void playClip(phoneme)
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 font-display text-2xl text-mc-ink">PHONICS SOUNDS</h1>
      <p className="mb-4 font-body text-sm text-mc-mute">
        Tap a letter to hear its clip. Listen for a clean sound with no "uh" after it.
      </p>
      {missing && (
        <p role="alert" className="mb-4 font-body text-sm font-bold text-mc-ink">
          No clips yet. Run scripts/phonics/generate.mjs.
        </p>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {LETTER_ORDER.map(({ letter, phoneme }) => {
          const entry = manifest?.[phoneme]
          return (
            <li key={letter} className="flex items-center gap-3" style={mcPanel({ padding: 12 })}>
              <button
                type="button"
                onClick={() => play(phoneme)}
                aria-label={`Play ${letter}`}
                className="flex h-16 w-16 shrink-0 items-center justify-center font-reading text-4xl text-mc-ink"
                style={{ background: MC.warm, borderRadius: 12 }}
              >
                {letter}
              </button>
              <span className="font-body text-xs text-mc-ink">
                /{phoneme}/ · {entry ? `${entry.exampleWord} · ${entry.source}${entry.voice ? ` · ${entry.voice}` : ''}` : 'no clip'}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
