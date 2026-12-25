import { useCallback, type ReactNode } from 'react'
import { useView } from './view'

/** A zero-size anchor that rides on something in the room. Children position around it. */
export function Pin({ name, children }: { name: string; children: ReactNode }) {
  const view = useView()
  const ref = useCallback((el: HTMLDivElement | null) => view.pin(name, el), [name, view])
  return (
    <div ref={ref} className="absolute left-0 top-0 h-0 w-0" style={{ visibility: 'hidden' }}>
      {children}
    </div>
  )
}

export function Pic({ id, size }: { id: string; size: number }) {
  const { thumbs } = useView()
  return <img src={thumbs[id]} alt="" draggable={false} width={size} height={size} className="pointer-events-none select-none" />
}

/** The bouncing "tap here" arrow. */
export function Arrow() {
  return (
    <span aria-hidden className="cafe-arrow pointer-events-none absolute left-1/2 z-10 -ml-5 -mt-10 block h-10 w-10" data-testid="hint">
      <svg viewBox="0 0 40 40" width="40" height="40">
        <path d="M13 3h14v16h9L20 37 4 19h9z" className="fill-mc-gold stroke-mc-ink" strokeWidth="3" strokeLinejoin="round" />
      </svg>
    </span>
  )
}
