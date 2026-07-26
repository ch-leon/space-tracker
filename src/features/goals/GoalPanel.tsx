import { useState } from 'react'
import { CB, CBBurst, CBCrewDot, CBDots, cbPanel } from '../../design-system'
import { hashStr } from '../../lib/hash'
import { contributionsByChild, goalProgress, pledgeOptions } from '../../lib/goals'
import { PledgeControl } from './PledgeControl'
import type { Child, FamilyGoal, Pledge } from '../../types'

export interface GoalPanelProps {
  goal: FamilyGoal
  pledges: Pledge[]
  crew: Child[]
  available: number
  /** Parent mode unlocks redeem + delete. */
  parentMode: boolean
  onPledge: (childId: string, stars: number) => void
  onRedeem: () => void
  onDelete: () => void
}

/**
 * One open goal. Progress, status and per-hero contributions are all derived from the
 * pledge list — nothing about the goal's state is stored on the goal itself except
 * `redeemedAt`, and a redeemed goal never reaches this component.
 */
export function GoalPanel({ goal, pledges, crew, available, parentMode, onPledge, onRedeem, onDelete }: GoalPanelProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const { pledged, remaining, pct, status } = goalProgress(goal, pledges)
  const contributions = contributionsByChild(pledges, goal.id)
  // Deterministic per-goal tilt — never random, so it can't jitter between renders.
  const rot = ((hashStr(goal.id) % 100) / 100 - 0.5) * 1.6
  const reached = status === 'REACHED'

  return (
    <div className="cb-pop overflow-visible" style={{ ...cbPanel(), transform: `rotate(${rot}deg)` }}>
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
            {/* Only heroes who pledged, in crew order — a hero removed from the family
                simply drops out of the row; their pledge stays in the ledger. */}
            {crew
              .filter((child) => contributions[child.id])
              .map((child) => (
                <div key={child.id} className="flex items-center gap-1">
                  <CBCrewDot child={{ name: child.name, avatar: child.avatar }} size={30} ring={child.color} />
                  <span className="font-display text-sm text-cb-ink">★{contributions[child.id]}</span>
                </div>
              ))}
          </div>
        )}

        {reached ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="font-display text-xl tracking-wide text-cb-green">✓ REACHED!</div>
            {parentMode && (
              <button
                type="button"
                onClick={onRedeem}
                className="cb-raise border-[3.5px] border-cb-ink px-3 py-2 font-display text-base tracking-wide"
                style={{ background: CB.green, color: CB.paperHi, boxShadow: `3px 3px 0 0 ${CB.ink}` }}
              >
                WE DID IT!
              </button>
            )}
          </div>
        ) : (
          <PledgeControl options={pledgeOptions(available, remaining)} crew={crew} onPledge={onPledge} />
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
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="self-start font-body text-xs font-bold text-cb-mute underline"
            >
              Delete goal
            </button>
          ))}
      </div>
    </div>
  )
}
