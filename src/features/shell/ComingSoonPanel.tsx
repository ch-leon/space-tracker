import { MC, mcPanel } from '../../design-system'

interface ComingSoonPanelProps {
  title: string
  emoji: string
  issue: string
}

/** Placeholder for a surface not built yet, so routing/nav is fully real end-to-end. */
export function ComingSoonPanel({ title, emoji, issue }: ComingSoonPanelProps) {
  return (
    <div style={mcPanel({ padding: 32, maxWidth: 480, background: MC.paperHi })}>
      <span
        className="rounded-xl px-3 py-1.5 font-display text-xs"
        style={{ border: `2px solid ${MC.ink}`, background: MC.gold, color: MC.ink }}
      >
        {issue}
      </span>
      <h1 className="mt-4 font-display text-xl" style={{ color: MC.ink }}>
        <span aria-hidden>{emoji}</span> {title}
      </h1>
      <p className="mt-2 font-body text-sm" style={{ color: MC.mute }}>Coming soon!</p>
    </div>
  )
}
