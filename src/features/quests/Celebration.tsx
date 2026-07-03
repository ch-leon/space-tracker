import { CB, CBBurst, CBConfetti, cbPanel } from '../../design-system'

export interface CelebrationProps {
  onDismiss: () => void
}

/** Full-screen full-day celebration. Dismiss on tap anywhere. */
export function Celebration({ onDismiss }: CelebrationProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Full star day"
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/50"
    >
      <CBConfetti />
      <div className="text-center" style={cbPanel({ padding: 32, background: CB.paperHi })}>
        <CBBurst size={180} fill={CB.red} text={'KA-POW!\nFULL STAR\nDAY!'} fontSize={22} rot={-4} slap />
        <p className="mt-4 font-body text-sm font-bold text-cb-mute">Tap anywhere to close</p>
      </div>
    </div>
  )
}
