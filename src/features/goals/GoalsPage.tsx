import { useState } from 'react'
import { useStars } from '../../hooks/useStars'
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useStarLedger } from '../../contexts/StarLedgerContext'
import { pledgedFor } from '../../lib/goals'
import { CBSound } from '../../lib/audio'
import { newId } from '../../lib/id'
import { MC, MC_BLOCKS, CBCaption, CBDots, mcPanel } from '../../design-system'
import { GoalPanel } from './GoalPanel'
import { GoalEditorModal } from './GoalEditorModal'
import { PurchaseHistory } from './PurchaseHistory'
import type { FamilyGoal } from '../../types'

export function GoalsPage() {
  const stars = useStars()
  const { children: crew } = useFamily()
  const { parentMode } = useAppSettings()
  const { openGoals, redeemedGoals, pledges, purchases, addPledge, saveGoal, deleteGoal, redeemGoal } = useStarLedger()
  const [editorOpen, setEditorOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<FamilyGoal | undefined>(undefined)

  const committed = openGoals.reduce((sum, g) => sum + pledgedFor(pledges, g.id), 0)

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-6">
        <div>
          <CBCaption color={MC_BLOCKS.bedtime} rot={-2}>
            ⭐ FAMILY GOALS
          </CBCaption>
          <h1 className="mt-3 font-display text-2xl uppercase leading-snug text-mc-ink sm:text-4xl">
            SAVE UP <span className="text-mc-night">TOGETHER!</span>
          </h1>
          {parentMode && (
            <button
              type="button"
              onClick={() => {
                setEditTarget(undefined)
                setEditorOpen(true)
              }}
              className="cb-raise mt-3 rounded-xl border-2 border-mc-ink px-4 py-2 font-display text-lg tracking-wide"
              style={{ background: MC_BLOCKS.afternoon, color: MC.ink, boxShadow: `0 4px 12px rgba(26, 35, 50, 0.12)` }}
            >
              + NEW GOAL
            </button>
          )}
        </div>
        <div
          className="relative flex items-center gap-3 overflow-hidden px-5 py-3"
          style={{ background: MC_BLOCKS.bedtime, border: `2px solid ${MC.ink}`, boxShadow: `0 4px 12px rgba(26, 35, 50, 0.12)` }}
        >
          <CBDots color={MC.paperHi} size={11} opacity={0.18} />
          <div className="relative text-4xl">⭐</div>
          <div className="relative">
            <div className="font-display text-sm tracking-wide text-white">STAR BANK</div>
            <div className="font-display text-4xl leading-[0.9] text-white" style={{ textShadow: 'none' }}>
              {stars.available}
            </div>
            <div className="font-body text-xs font-bold text-white/85">★{committed} saved into goals</div>
          </div>
        </div>
      </div>

      {openGoals.length === 0 ? (
        <div className="flex items-center gap-3 px-5 py-6" style={mcPanel({ background: MC.paperHi })}>
          <span className="text-3xl">🎯</span>
          <span className="font-display text-2xl uppercase text-mc-ink">Ask a grown-up to set a family goal!</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {openGoals.map((goal) => (
            <GoalPanel
              key={goal.id}
              goal={goal}
              pledges={pledges}
              crew={crew}
              available={stars.available}
              parentMode={parentMode}
              onPledge={(childId, amount) => {
                // A pledge that completes the goal earns the bigger fanfare.
                const reaches = pledgedFor(pledges, goal.id) + amount >= goal.cost
                CBSound.play(reaches ? 'tada' : 'coin')
                addPledge(goal.id, childId, amount)
              }}
              onEdit={() => {
                setEditTarget(goal)
                setEditorOpen(true)
              }}
              onRedeem={() => redeemGoal(goal.id)}
              onDelete={() => deleteGoal(goal.id)}
            />
          ))}
        </div>
      )}

      {redeemedGoals.length > 0 && (
        <section className="mt-9">
          <div className="mb-4 flex items-center gap-4">
            <CBCaption color={MC.gold} rot={-2}>
              TROPHY SHELF
            </CBCaption>
            <div className="h-1 flex-1 bg-mc-ink" />
          </div>
          <div className="flex flex-wrap gap-3">
            {redeemedGoals.map((goal) => (
              <div key={goal.id} className="flex items-center gap-2 px-3 py-2" style={mcPanel({ background: MC.paperHi })}>
                <span className="text-2xl">{goal.icon}</span>
                <span className="font-display text-lg uppercase text-mc-ink">{goal.title}</span>
                <span className="font-display text-lg text-mc-ink">✓</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <PurchaseHistory purchases={purchases} />

      <GoalEditorModal
        open={editorOpen}
        initial={editTarget}
        onClose={() => setEditorOpen(false)}
        onSave={(input) =>
          saveGoal({
            ...input,
            id: editTarget?.id ?? newId('goal'),
            createdAt: editTarget?.createdAt ?? new Date().toISOString(),
            redeemedAt: editTarget?.redeemedAt,
          })
        }
      />
    </div>
  )
}
