import { useState } from 'react'
import { MC, MC_BLOCKS, CBBurst, CBCrewDot, CBDots, mcPanel } from '../../design-system'
import { contributionsByChild, goalProgress } from '../../lib/goals'
import { PledgeControl } from './PledgeControl'
import type { Child, FamilyGoal, Pledge } from '../../types'

export interface GoalPanelProps {
  goal: FamilyGoal
  pledges: Pledge[]
  crew: Child[]
  /** One hero's spendable stars. */
  walletOf: (childId: string) => number
  /** Parent mode unlocks edit + redeem + delete. */
  parentMode: boolean
  onPledge: (childId: string, stars: number) => void
  onEdit: () => void
  onRedeem: () => void
  onDelete: () => void
}

/**
 * One open goal. Progress, status and per-hero contributions are all derived from the
 * pledge list — nothing about the goal's state is stored on the goal itself except
 * `redeemedAt`, and a redeemed goal never reaches this component.
 */
export function GoalPanel({ goal, pledges, crew, walletOf, parentMode, onPledge, onEdit, onRedeem, onDelete }: GoalPanelProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [confirmingRedeem, setConfirmingRedeem] = useState(false)
  const { pledged, remaining, pct, status } = goalProgress(goal, pledges)
  const contributions = contributionsByChild(pledges, goal.id)
  const knownIds = new Set(crew.map((c) => c.id))
  const orphanedContribution = Object.entries(contributions)
    .filter(([childId]) => !knownIds.has(childId))
    .reduce((sum, [, stars]) => sum + stars, 0)
  const reached = status === 'REACHED'

  return (
    <div className="overflow-visible" style={mcPanel()}>
      <div className="absolute inset-0 overflow-hidden">
        <CBDots color={reached ? MC_BLOCKS.afternoon : MC_BLOCKS.bedtime} size={12} opacity={0.16} />
      </div>
      <div className="absolute -right-2.5 -top-3 z-10">
        {/* The stamp itself reports the state: cost while saving, a celebration once reached. */}
        {reached ? (
          <CBBurst size={72} fill={MC_BLOCKS.afternoon} text="DONE!" rot={12} fontSize={17} slap />
        ) : (
          <CBBurst size={62} fill={MC.gold} text={`★${goal.cost}`} textColor={MC.ink} rot={12} fontSize={15} />
        )}
      </div>

      <div className="relative flex flex-col gap-3 px-4 pb-4 pt-5">
        <div
          className="flex h-[62px] w-[62px] items-center justify-center rounded-full border-2 border-mc-ink bg-mc-paper-hi text-3xl"
          style={{ boxShadow: `0 4px 12px rgba(26, 35, 50, 0.12)` }}
        >
          {goal.icon}
        </div>

        <h3 className="font-display text-2xl uppercase leading-[0.95] text-mc-ink">{goal.title}</h3>
        {goal.description && <p className="font-body text-xs font-bold leading-tight text-mc-mute">{goal.description}</p>}

        <div>
          <div className="h-5 w-full rounded-xl border-2 border-mc-ink bg-mc-paper">
            <div className="h-full" style={{ width: `${pct}%`, background: reached ? MC_BLOCKS.afternoon : MC_BLOCKS.bedtime }} />
          </div>
          <div className="mt-1 font-display text-sm tracking-wide text-mc-ink">
            ★{pledged} / ★{goal.cost}
            {!reached && <span className="text-mc-mute"> · ★{remaining} TO GO</span>}
          </div>
        </div>

        {Object.keys(contributions).length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {crew
              .filter((child) => contributions[child.id])
              .map((child) => (
                <div key={child.id} className="flex items-center gap-1">
                  <CBCrewDot child={child} size={30} ring={child.color} />
                  <span className="font-display text-sm text-mc-ink">★{contributions[child.id]}</span>
                </div>
              ))}
            {/* A hero removed from the family keeps their pledge in the ledger (it is
                append-only history), so their stars still count toward the goal. Without
                this the dots would silently sum to less than the displayed total. */}
            {orphanedContribution > 0 && (
              <div className="flex items-center gap-1" title="A hero who has since left the crew">
                <div
                  className="flex h-[30px] w-[30px] items-center justify-center rounded-full border-2 border-mc-ink bg-mc-paper font-display text-sm text-mc-mute"
                  style={{ boxShadow: `0 4px 12px rgba(26, 35, 50, 0.12)` }}
                >
                  ?
                </div>
                <span className="font-display text-sm text-mc-mute">★{orphanedContribution}</span>
              </div>
            )}
          </div>
        )}

        {reached ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="font-display text-xl tracking-wide text-mc-ink">✓ REACHED!</div>
            {/* Redeeming is the one action in this feature with NO undo: a redeemed goal
                can't be edited, deleted or un-redeemed, so a mis-tap is only recoverable by
                hand-editing storage. It therefore gets the same two-step confirm as delete —
                which is strictly less destructive, since delete refunds. */}
            {parentMode &&
              (confirmingRedeem ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-body text-xs font-bold text-mc-mute">
                    Got the real reward? This can&apos;t be undone.
                  </span>
                  <button
                    type="button"
                    onClick={onRedeem}
                    className="rounded-xl border-2 border-mc-ink px-3 py-1.5 font-display text-sm tracking-wide"
                    style={{ background: MC_BLOCKS.afternoon, color: MC.paperHi }}
                  >
                    YES, WE DID IT
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingRedeem(false)}
                    className="rounded-xl border-2 border-mc-ink px-3 py-1.5 font-display text-sm tracking-wide"
                  >
                    NOT YET
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false) // never offer "refund everything" and "burn everything" at once
                    setConfirmingRedeem(true)
                  }}
                  className="cb-raise rounded-xl border-2 border-mc-ink px-3 py-2 font-display text-base tracking-wide"
                  style={{ background: MC_BLOCKS.afternoon, color: MC.paperHi, boxShadow: `0 4px 12px rgba(26, 35, 50, 0.12)` }}
                >
                  WE DID IT!
                </button>
              ))}
          </div>
        ) : (
          <PledgeControl walletOf={walletOf} remaining={remaining} crew={crew} onPledge={onPledge} />
        )}

        {parentMode &&
          (confirmingDelete ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-body text-xs font-bold text-mc-mute">
                Deleting gives each hero back the stars they put in.
              </span>
              <button
                type="button"
                onClick={onDelete}
                className="rounded-xl border-2 border-mc-ink px-3 py-1.5 font-display text-sm tracking-wide"
                style={{ background: MC.night, color: MC.paperHi }}
              >
                YES, DELETE
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="rounded-xl border-2 border-mc-ink px-3 py-1.5 font-display text-sm tracking-wide"
              >
                KEEP IT
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <button type="button" onClick={onEdit} className="font-body text-xs font-bold text-mc-mute underline">
                Edit goal
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmingRedeem(false)
                  setConfirmingDelete(true)
                }}
                className="font-body text-xs font-bold text-mc-mute underline"
              >
                Delete goal
              </button>
            </div>
          ))}
      </div>
    </div>
  )
}
