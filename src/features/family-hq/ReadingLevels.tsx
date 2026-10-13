// src/features/family-hq/ReadingLevels.tsx
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useReadProgress } from '../../hooks/useReadProgress'
import { knownCount } from '../../lib/read/mastery'
import { stageTotal } from '../../lib/read/groups'
import { STAGES, type Stage } from '../../lib/read/types'
import { CBCaption } from '../../design-system'

const LEVEL: Record<Stage, string> = { sounds: 'Letters', words: 'Words', sentences: 'Sentences' }
const UNIT: Record<Stage, string> = { sounds: 'sounds', words: 'words', sentences: 'sentences' }

/** Family HQ → Mini-apps: each child's Read & Feed level (parent mode) and one line of progress. */
export function ReadingLevels() {
  const { children: crew } = useFamily()
  const { parentMode } = useAppSettings()
  const { progressFor, setStage } = useReadProgress()

  return (
    <div className="mt-4">
      <CBCaption rot={-1}>READING LEVELS</CBCaption>
      <div className="mt-2 flex flex-col gap-2" role="group" aria-label="Reading levels">
        {crew.map((c) => {
          const p = progressFor(c.id)
          return (
            <div key={c.id} className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-mc-ink bg-mc-paper-hi px-3 py-2">
              <span className="min-w-20 font-display">{c.name}</span>
              <div className="flex gap-2">
                {STAGES.map((stage) => (
                  <button
                    key={stage}
                    type="button"
                    disabled={!parentMode}
                    aria-pressed={p.stage === stage}
                    aria-label={`${c.name}: ${LEVEL[stage]}`}
                    // Re-tapping the current level must not reset its unlocks.
                    onClick={() => p.stage !== stage && setStage(c.id, stage)}
                    className={`rounded-xl border-2 border-mc-ink px-3 py-2 font-display disabled:opacity-40 ${p.stage === stage ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`}
                  >
                    {LEVEL[stage]}
                  </button>
                ))}
              </div>
              <span className="font-body text-sm">
                knows {knownCount(p)} of {stageTotal(p.stage)} {UNIT[p.stage]}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
