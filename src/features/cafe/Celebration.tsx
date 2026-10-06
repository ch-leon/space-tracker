// src/features/cafe/Celebration.tsx
import { CB, CBBurst } from '../../design-system'

interface Props {
  face: string
  customer: string
  text?: string
  note?: string
}

/** The soft "well done" between customers. Dismisses itself; nobody taps through praise. */
export function Celebration({ face, customer, text = 'YUM!\nTHANK YOU!', note }: Props) {
  return (
    <div role="status" aria-live="polite" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
      <span className="text-6xl animate-[cb-slap_0.3s]" style={{ ['--r' as string]: '0deg' }} aria-hidden="true">{face}</span>
      <CBBurst size={130} fill={CB.yellow} textColor={CB.ink} text={text} fontSize={16} rot={-5} slap />
      {note && <span className="font-body text-sm font-bold">{note}</span>}
      <span className="sr-only">{customer} is happy with their order.</span>
    </div>
  )
}
