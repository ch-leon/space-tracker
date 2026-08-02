import { useState } from 'react'
import { CB, CBBurst, CBCrewDot, CBDots, cbPanel } from '../../design-system'
import { hashStr } from '../../lib/hash'
import { contributionsByChild, goalProgress } from '../../lib/goals'
import { PledgeControl } from './PledgeControl'
import type { Child, FamilyGoal, Pledge } from '../../types'

export interface GoalPanelProps {
  goal: FamilyGoal
  pledges: Pledge[]
  crew: Child[]
  available: number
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
export function GoalPanel({ goal, pledges, crew, available, parentMode, onPledge, onEdit, onRedeem, onDelete }: GoalPanelProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [confirmingRedeem, setConfirmingRedeem] = useState(false)
  const { pledged, remaining, pct, status } = goalProgress(goal, pledges)
  const contributions = contributionsByChild(pledges, goal.id)
  const knownIds = new Set(crew.map((c) => c.id))
  const orphanedContribution = Object.entries(contributions)
    .filter(([childId]) => !knownIds.has(childId))
    .reduce((sum, [, stars]) => sum + stars, 0)
  // Deterministic per-goal tilt — never random, so it can't jitter between renders.
  const rot = ((hashStr(goal.id) % 100) / 100 - 0.5) * 1.6
  const reached = status === 'REACHED'

  return (
    <div className="overflow-visible" style={{ ...cbPanel(), transform: `rotate(${rot}deg)` }}>
      <div className="absolute inset-0 overflow-hidden">
        <CBDots color={reached ? CB.green : CB.purple} size={12} opacity={0.16} />
      </div>
      <div className="absolute -right-2.5 -top-3 z-10">
        {/* The stamp itself reports the state: cost while saving, a celebration once reached. */}
        {reached ? (
          <CBBurst size={72} fill={CB.green} text="DONE!" rot={12} fontSize={17} slap />
        ) : (
          <CBBurst size={62} fill={CB.yellow} text={`★${goal.cost}`} textColor={CB.ink} rot={12} fontSize={15} />
        )}
      </div>

      <div className="relative flex flex-col gap-3 px-4 pb-4 pt-5">
        <div
          className="flex h-[62px] w-[62px] items-center justify-center rounded-full border-[3.5px] border-cb-ink bg-cb-paper-hi text-3xl"
          style={{ boxShadow: `2px 2px 0 0 ${CB.ink}` }}
        >
          {goal.icon}
        </div>

        <h3 className="font-display text-2xl uppercase leading-[0.95] text-cb-ink">{goal.title}</h3>
        {goal.description && <p className="font-body text-xs font-bold leading-tight text-cb-mute">{goal.description}</p>}

        <div>
          <div className="h-5 w-full border-[3px] border-cb-ink bg-cb-paper">
            <div className="h-full" style={{ width: `${pct}%`, background: reached ? CB.green : CB.purple }} />
          </div>
          <div className="mt-1 font-display text-sm tracking-wide text-cb-ink">
            ★{pledged} / ★{goal.cost}
            {!reached && <span className="text-cb-mute"> · ★{remaining} TO GO</span>}
          </div>
        </div>

        {Object.keys(contributions).length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {crew
              .filter((child) => contributions[child.id])
              .map((child) => (
                <div key={child.id} className="flex items-center gap-1">
                  <CBCrewDot child={child} size={30} ring={child.color} />
                  <span className="font-display text-sm text-cb-ink">★{contributions[child.id]}</span>
                </div>
              ))}
            {/* A hero removed from the family keeps their pledge in the ledger (it is
                append-only history), so their stars still count toward the goal. Without
                this the dots would silently sum to less than the displayed total. */}
            {orphanedContribution > 0 && (
              <div className="flex items-center gap-1" title="A hero who has since left the crew">
                <div
                  className="flex h-[30px] w-[30px] items-center justify-center rounded-full border-[3px] border-cb-ink bg-cb-paper font-display text-sm text-cb-mute"
                  style={{ boxShadow: `2px 2px 0 0 ${CB.ink}` }}
                >
                  ?
                </div>
                <span className="font-display text-sm text-cb-mute">★{orphanedContribution}</span>
              </div>
            )}
          </div>
        )}

        {reached ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="font-display text-xl tracking-wide text-cb-green">✓ REACHED!</div>
            {/* Redeeming is the one action in this feature with NO undo: a redeemed goal
                can't be edited, deleted or un-redeemed, so a mis-tap is only recoverable by
                hand-editing storage. It therefore gets the same two-step confirm as delete —
                which is strictly less destructive, since delete refunds. */}
            {parentMode &&
              (confirmingRedeem ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-body text-xs font-bold text-cb-mute">
                    Got the real reward? This can&apos;t be undone.
                  </span>
                  <button
                    type="button"
                    onClick={onRedeem}
                    className="border-[3px] border-cb-ink px-3 py-1.5 font-display text-sm tracking-wide"
                    style={{ background: CB.green, color: CB.paperHi }}
                  >
                    YES, WE DID IT
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingRedeem(false)}
                    className="border-[3px] border-cb-ink px-3 py-1.5 font-display text-sm tracking-wide"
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
                  className="cb-raise border-[3.5px] border-cb-ink px-3 py-2 font-display text-base tracking-wide"
                  style={{ background: CB.green, color: CB.paperHi, boxShadow: `3px 3px 0 0 ${CB.ink}` }}
                >
                  WE DID IT!
                </button>
              ))}
          </div>
        ) : (
          <PledgeControl available={available} remaining={remaining} crew={crew} onPledge={onPledge} />
        )}

        {parentMode &&
          (confirmingDelete ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-body text-xs font-bold text-cb-mute">
                Deleting gives ★{pledged} back to the bank.
              </span>
              <button
                type="button"
                onClick={onDelete}
                className="border-[3px] border-cb-ink px-3 py-1.5 font-display text-sm tracking-wide"
                style={{ background: CB.red, color: CB.paperHi }}
              >
                YES, DELETE
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="border-[3px] border-cb-ink px-3 py-1.5 font-display text-sm tracking-wide"
              >
                KEEP IT
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <button type="button" onClick={onEdit} className="font-body text-xs font-bold text-cb-mute underline">
                Edit goal
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmingRedeem(false)
                  setConfirmingDelete(true)
                }}
                className="font-body text-xs font-bold text-cb-mute underline"
              >
                Delete goal
              </button>
            </div>
          ))}
      </div>
    </div>
  )
}
