import { CB, CBCaption, cbPanel } from '../../design-system'

interface ComingSoonPanelProps {
  title: string
  emoji: string
  issue: string
}

/** Placeholder for a surface not built yet, so routing/nav is fully real end-to-end. */
export function ComingSoonPanel({ title, emoji, issue }: ComingSoonPanelProps) {
  return (
    <div style={cbPanel({ padding: 32, maxWidth: 480, background: CB.paperHi })}>
      <CBCaption rot={-1.5}>{issue}</CBCaption>
      <h1 className="mt-4 font-display text-3xl">
        <span aria-hidden>{emoji}</span> {title}
      </h1>
      <p className="mt-2 font-body font-bold text-cb-mute">Coming soon!</p>
    </div>
  )
}
