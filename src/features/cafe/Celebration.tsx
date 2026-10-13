import { MC, mcPanel } from '../../design-system'

interface Props {
  face: string
  text?: string
  note?: string
}

/** The soft "well done" between customers (purely visual; ShiftScreen owns the live announcement). Dismisses itself; nobody taps through praise. */
export function Celebration({ face, text = 'YUM!\nTHANK YOU!', note }: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
      <span className="text-6xl" aria-hidden="true">{face}</span>
      <div
        className="whitespace-pre-line text-center font-display text-sm"
        style={mcPanel({ background: MC.gold, color: MC.ink, padding: 16 })}
      >
        {text}
      </div>
      {note && <span className="font-body text-sm font-bold">{note}</span>}
    </div>
  )
}
