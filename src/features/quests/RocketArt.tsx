// Placeholder rocket art. Per the design handoff, the rocket animation is a stand-in
// the client intends to replace later — isolated here so that swap never has to touch
// Quests/Focus logic, only this file.
export function RocketArt({ size = 32 }: { size?: number }) {
  return (
    <span role="img" aria-label="Rocket" style={{ fontSize: size, lineHeight: 1, display: 'block' }}>
      🚀
    </span>
  )
}
