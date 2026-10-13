import { useEffect, useRef, useState } from 'react'
import { MC, CBCrewDot, CBDialog, mcPanel } from '../../design-system'
import { EMOJI_PALETTE } from '../../data/emojis'
import { newId } from '../../lib/id'
import { DAYS, TIME_BLOCKS, type Activity, type ActivityType, type Child, type DayOfWeek, type TimeBlock } from '../../types'

const STAR_PRESETS = [5, 10, 15, 20, 50] as const

export interface ActivityModalProps {
  open: boolean
  /** Omit for create mode. */
  initial?: Activity
  /** Pre-selected when creating fresh (e.g. from the day currently in view). */
  defaultDay?: DayOfWeek
  crew: Child[]
  onSave: (activity: Activity) => void
  onDelete?: (id: string) => void
  onClose: () => void
}

function toggleInSet<T>(set: Set<T>, value: T): Set<T> {
  const next = new Set(set)
  if (next.has(value)) next.delete(value)
  else next.add(value)
  return next
}

export function ActivityModal({ open, initial, defaultDay, crew, onSave, onDelete, onClose }: ActivityModalProps) {
  const [type, setType] = useState<ActivityType>('TASK')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [icon, setIcon] = useState(EMOJI_PALETTE[0])
  const [timeBlock, setTimeBlock] = useState<TimeBlock>('MORNING')
  const [days, setDays] = useState<Set<DayOfWeek>>(new Set())
  const [assignees, setAssignees] = useState<Set<string>>(new Set())
  const [stars, setStars] = useState<number>(10)
  const [time, setTime] = useState('')
  const [error, setError] = useState<string | null>(null)
  const titleInputRef = useRef<HTMLInputElement>(null)

  // Reset the form whenever the modal opens (create mode, or a specific activity to edit).
  useEffect(() => {
    if (!open) return
    setType(initial?.type ?? 'TASK')
    setTitle(initial?.title ?? '')
    setDescription(initial?.description ?? '')
    setIcon(initial?.icon ?? EMOJI_PALETTE[0])
    setTimeBlock(initial?.timeBlock ?? 'MORNING')
    setDays(new Set(initial?.days ?? (defaultDay ? [defaultDay] : [])))
    setAssignees(new Set(initial?.assignees ?? []))
    setStars(initial?.stars ?? 10)
    setTime(initial?.time ?? '')
    setError(null)
    titleInputRef.current?.focus()
  }, [open, initial, defaultDay])

  function buildActivity(): Activity | null {
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Give it a name first.')
      return null
    }
    if (days.size === 0) {
      setError('Pick at least one day.')
      return null
    }
    const finalAssignees = assignees.size > 0 ? Array.from(assignees) : crew[0] ? [crew[0].id] : []
    return {
      id: initial?.id ?? newId('activity'),
      type,
      title: trimmedTitle,
      description: description.trim() || undefined,
      icon,
      timeBlock,
      days: Array.from(days),
      assignees: finalAssignees,
      stars: type === 'TASK' ? stars : undefined,
      time: type === 'EVENT' ? time.trim() || undefined : undefined,
    }
  }

  return (
    <CBDialog open={open} label={initial ? 'Edit activity' : 'New activity'} onClose={onClose} panelClassName="my-8 w-full max-w-lg">
      {(close) => (
        <div style={mcPanel({ padding: 24, background: MC.paperHi })}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const activity = buildActivity()
              if (!activity) return
              onSave(activity)
              close()
            }}
          >
            <h2 className="font-display text-2xl">{initial ? 'EDIT ACTIVITY' : 'NEW ACTIVITY'}</h2>

            <div className="mt-4 flex gap-2" role="radiogroup" aria-label="Type">
              {(['TASK', 'EVENT'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={type === t}
                  onClick={() => setType(t)}
                  className={`flex-1 rounded-xl border-2 border-mc-ink py-2 font-display text-sm ${type === t ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`}
                >
                  {t === 'TASK' ? '◆ QUEST' : '◇ EVENT'}
                </button>
              ))}
            </div>

            <label htmlFor="activity-title" className="mt-4 block font-body text-sm font-bold">
              Name
            </label>
            <input
              id="activity-title"
              ref={titleInputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-mc-ink px-3 py-2 font-body"
            />

            <label htmlFor="activity-hint" className="mt-3 block font-body text-sm font-bold">
              Hint (optional)
            </label>
            <input
              id="activity-hint"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-mc-ink px-3 py-2 font-body"
            />

            <fieldset className="mt-3">
              <legend className="font-body text-sm font-bold">Icon</legend>
              <div className="mt-1 grid grid-cols-10 gap-1">
                {EMOJI_PALETTE.map((e) => (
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

            {type === 'TASK' ? (
              <fieldset className="mt-3">
                <legend className="font-body text-sm font-bold">Stars</legend>
                <div className="mt-1 flex gap-2">
                  {STAR_PRESETS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStars(s)}
                      aria-pressed={stars === s}
                      className={`flex-1 rounded-xl border-2 border-mc-ink py-1.5 font-display text-sm ${stars === s ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`}
                    >
                      ★{s}
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : (
              <div className="mt-3">
                <label htmlFor="activity-time" className="block font-body text-sm font-bold">
                  Time
                </label>
                <input
                  id="activity-time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="e.g. 16:30"
                  className="mt-1 w-full rounded-xl border-2 border-mc-ink px-3 py-2 font-body"
                />
              </div>
            )}

            <fieldset className="mt-3">
              <legend className="font-body text-sm font-bold">When</legend>
              <div className="mt-1 flex gap-1.5" role="group" aria-label="Time of day">
                {TIME_BLOCKS.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setTimeBlock(b)}
                    aria-pressed={timeBlock === b}
                    className={`flex-1 rounded-xl border-2 border-mc-ink py-1.5 font-display text-xs ${timeBlock === b ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="mt-3">
              <legend className="font-body text-sm font-bold">Which days</legend>
              <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="Days">
                {DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDays((prev) => toggleInSet(prev, d))}
                    aria-pressed={days.has(d)}
                    className={`rounded-xl border-2 border-mc-ink px-2.5 py-1 font-display text-xs ${days.has(d) ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`}
                  >
                    {d.toUpperCase()}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="mt-3">
              <legend className="font-body text-sm font-bold">For who</legend>
              <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Assignees">
                {crew.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setAssignees((prev) => toggleInSet(prev, c.id))}
                    aria-pressed={assignees.has(c.id)}
                    aria-label={c.name}
                    className="rounded-full"
                    style={assignees.has(c.id) ? { boxShadow: `0 0 0 3px ${c.color}` } : undefined}
                  >
                    <CBCrewDot child={c} size={36} />
                  </button>
                ))}
              </div>
            </fieldset>

            {error && (
              <p role="alert" className="mt-3 font-body text-sm font-bold text-mc-night">
                {error}
              </p>
            )}

            <div className="mt-5 flex gap-2">
              {initial && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm(`Delete "${initial.title}"? This can't be undone.`)) return
                    onDelete(initial.id)
                    close()
                  }}
                  className="rounded-xl border-2 border-mc-ink bg-mc-paper-hi px-3 py-2 font-display text-sm text-mc-night"
                >
                  DELETE
                </button>
              )}
              <div className="flex-1" />
              <button type="button" onClick={close} className="rounded-xl border-2 border-mc-ink bg-mc-paper-hi px-4 py-2 font-display">
                CANCEL
              </button>
              <button type="submit" className="rounded-xl border-2 border-mc-ink bg-mc-gold px-4 py-2 font-display">
                SAVE
              </button>
            </div>
          </form>
        </div>
      )}
    </CBDialog>
  )
}
