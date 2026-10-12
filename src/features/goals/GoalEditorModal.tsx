import { useEffect, useRef, useState } from 'react'
import { MC, MC_BLOCKS, CBDialog, mcPanel } from '../../design-system'
import { GOAL_EMOJI_PALETTE } from '../../data/emojis'
import type { FamilyGoal } from '../../types'

const DEFAULT_COST = 100

export interface GoalEditorModalProps {
  open: boolean
  /** Omit for "new goal" mode. */
  initial?: FamilyGoal
  /** Receives everything but `id`/`createdAt`, which the page owns. */
  onSave: (input: { title: string; description?: string; icon: string; cost: number }) => void
  onClose: () => void
}

export function GoalEditorModal({ open, initial, onSave, onClose }: GoalEditorModalProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [icon, setIcon] = useState(GOAL_EMOJI_PALETTE[0])
  const [cost, setCost] = useState(DEFAULT_COST)
  const [error, setError] = useState<string | null>(null)
  const titleInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setTitle(initial?.title ?? '')
    setDescription(initial?.description ?? '')
    setIcon(initial?.icon ?? GOAL_EMOJI_PALETTE[0])
    setCost(initial?.cost ?? DEFAULT_COST)
    setError(null)
    titleInputRef.current?.focus()
  }, [open, initial])

  return (
    <CBDialog
      open={open}
      label={initial ? 'Edit family goal' : 'New family goal'}
      onClose={onClose}
      panelClassName="my-8 w-full max-w-md"
    >
      {(close) => (
        <div style={mcPanel({ padding: 24, background: MC.paperHi })}>
          <form
            // noValidate so our own messages are the single validation authority: native
            // constraint validation would silently block submit on `min`, leaving the
            // parent with a browser tooltip (or nothing at all) instead of the inline error.
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              const trimmed = title.trim()
              if (!trimmed) {
                setError('Give the goal a name.')
                return
              }
              // Integer check also catches the NaN a cleared number input produces. Stars are
              // integral everywhere else in the economy, so a ★2.5 goal would write a
              // fractional spend into the ledger and render "Pledge 2.5 stars" to a child.
              if (!Number.isInteger(cost) || cost < 1) {
                setError('A goal must cost at least 1 whole star.')
                return
              }
              onSave({ title: trimmed, description: description.trim() || undefined, icon, cost })
              close()
            }}
          >
            <h2 className="font-display text-2xl uppercase">{initial ? 'EDIT GOAL' : 'NEW FAMILY GOAL'}</h2>

            <label htmlFor="goal-title" className="mt-4 block font-body text-sm font-bold">
              Title
            </label>
            <input
              id="goal-title"
              ref={titleInputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-mc-ink px-3 py-2 font-body"
            />

            <label htmlFor="goal-description" className="mt-3 block font-body text-sm font-bold">
              Description (optional)
            </label>
            <input
              id="goal-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-mc-ink px-3 py-2 font-body"
            />

            <label htmlFor="goal-cost" className="mt-3 block font-body text-sm font-bold">
              Star cost
            </label>
            <input
              id="goal-cost"
              type="number"
              min={1}
              value={Number.isFinite(cost) ? cost : ''}
              onChange={(e) => setCost(e.target.valueAsNumber)}
              className="mt-1 w-full rounded-xl border-2 border-mc-ink px-3 py-2 font-body"
            />

            <fieldset className="mt-3">
              <legend className="font-body text-sm font-bold">Icon</legend>
              <div className="mt-1 grid grid-cols-10 gap-1">
                {GOAL_EMOJI_PALETTE.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => setIcon(e)}
                    aria-pressed={icon === e}
                    aria-label={`Icon ${e}`}
                    className={`flex h-8 w-8 items-center justify-center border-2 text-lg ${icon === e ? 'border-mc-ink bg-mc-gold' : 'border-transparent'}`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </fieldset>

            {error && (
              <p role="alert" className="mt-3 font-body text-sm font-bold text-mc-night">
                {error}
              </p>
            )}

            <div className="mt-5 flex gap-3">
              <button
                type="submit"
                className="cb-raise flex-1 rounded-xl border-2 border-mc-ink py-3 font-display text-lg tracking-wide"
                style={{ background: MC_BLOCKS.afternoon, color: MC.paperHi, boxShadow: `0 4px 12px rgba(26, 35, 50, 0.12)` }}
              >
                SAVE GOAL
              </button>
              <button
                type="button"
                onClick={close}
                className="rounded-xl border-2 border-mc-ink px-5 py-3 font-display text-lg tracking-wide"
              >
                CANCEL
              </button>
            </div>
          </form>
        </div>
      )}
    </CBDialog>
  )
}
