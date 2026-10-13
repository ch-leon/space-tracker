import { useEffect, useRef, useState } from 'react'
import { MC, CBDialog, mcPanel } from '../../design-system'
import { AVATAR_OPTIONS, COLOR_OPTIONS } from '../../data/avatars'
import type { Child } from '../../types'

export interface HeroEditorModalProps {
  open: boolean
  /** Omit for "add a new hero" mode. */
  initial?: Child
  onSave: (input: Omit<Child, 'id'>) => void
  onClose: () => void
}

export function HeroEditorModal({ open, initial, onSave, onClose }: HeroEditorModalProps) {
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState(AVATAR_OPTIONS[0].src)
  const [color, setColor] = useState<string>(COLOR_OPTIONS[0])
  const [error, setError] = useState<string | null>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setName(initial?.name ?? '')
    setAvatar(initial?.avatar ?? AVATAR_OPTIONS[0].src)
    setColor(initial?.color ?? COLOR_OPTIONS[0])
    setError(null)
    nameInputRef.current?.focus()
  }, [open, initial])

  return (
    <CBDialog open={open} label={initial ? 'Edit hero' : 'New hero'} onClose={onClose} panelClassName="my-8 w-full max-w-md">
      {(close) => (
        <div style={mcPanel({ padding: 24, background: MC.paperHi })}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const trimmed = name.trim()
              if (!trimmed) {
                setError('Give your hero a name.')
                return
              }
              onSave({ name: trimmed, avatar, color })
              close()
            }}
          >
            <h2 className="font-display text-2xl">{initial ? 'EDIT HERO' : 'NEW HERO'}</h2>

            <label htmlFor="hero-name" className="mt-4 block font-body text-sm font-bold">
              Name
            </label>
            <input
              id="hero-name"
              ref={nameInputRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-mc-ink px-3 py-2 font-body"
            />

            <fieldset className="mt-3">
              <legend className="font-body text-sm font-bold">Avatar</legend>
              <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Avatar">
                {AVATAR_OPTIONS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAvatar(a.src)}
                    aria-pressed={avatar === a.src}
                    aria-label={a.id}
                    className={`h-12 w-12 overflow-hidden rounded-full border-2 ${avatar === a.src ? 'border-mc-ink' : 'border-transparent'}`}
                  >
                    <img src={a.src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="mt-3">
              <legend className="font-body text-sm font-bold">Colour</legend>
              <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Colour">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-pressed={color === c}
                    aria-label={c}
                    className={`h-8 w-8 rounded-full border-2 ${color === c ? 'border-mc-ink' : 'border-transparent'}`}
                    style={{ background: c }}
                  />
                ))}
              </div>
            </fieldset>

            {error && (
              <p role="alert" className="mt-3 font-body text-sm font-bold text-mc-night">
                {error}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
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
