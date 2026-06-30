import type { ReactNode } from 'react'
import { CB, CBBubble, CBBurst, CBCaption, CBCrewDot, CBDots, cbPanel } from '../../design-system'
import { rotationFor } from '../../lib/hash'
import { CBSound } from '../../lib/audio'

function avatar(color: string, initial: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="${color}"/><text x="40" y="54" font-size="42" text-anchor="middle" fill="${CB.ink}" font-family="sans-serif">${initial}</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

const CREW = [
  { name: 'Leo', avatar: avatar(CB.blue, '🦁') },
  { name: 'Mia', avatar: avatar(CB.pink, '🐱') },
  { name: 'Sam', avatar: avatar(CB.green, '🐉') },
]

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={cbPanel({ padding: 20, marginBottom: 22 })}>
      <CBDots color={CB.ink} opacity={0.06} />
      <div style={{ position: 'relative' }}>
        <CBCaption rot={rotationFor(title)}>{title}</CBCaption>
        <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
          {children}
        </div>
      </div>
    </section>
  )
}

/** Design-system preview gallery — renders every Comic Book primitive for visual QA. */
export function PreviewGallery() {
  return (
    <main style={{ maxWidth: 980, margin: '0 auto', padding: '32px 20px 80px' }}>
      <h1
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: 'clamp(40px, 7vw, 68px)',
          color: CB.red,
          textShadow: `3px 3px 0 ${CB.ink}`,
          letterSpacing: '0.02em',
          margin: '0 0 4px',
        }}
      >
        ★ SPACE TRACKER
      </h1>
      <p style={{ fontFamily: 'var(--font-body)', fontWeight: 700, color: CB.mute, marginTop: 0 }}>
        Comic Book design system — primitives preview
      </p>

      <Section title="CBBurst">
        <CBBurst size={84} fill={CB.yellow} text={'+5'} textColor={CB.ink} rot={-8} />
        <CBBurst size={104} fill={CB.red} text={'DONE!'} rot={6} />
        <CBBurst size={120} fill={CB.blue} text={'KA-\nPOW!'} rot={-4} spikes={14} />
      </Section>

      <Section title="CBCaption">
        <CBCaption>ISSUE #21</CBCaption>
        <CBCaption color={CB.pink} rot={2}>TODAY'S MISSION!</CBCaption>
        <CBCaption color={CB.green} rot={-2}>3/5 CLEARED</CBCaption>
      </Section>

      <Section title="CBBubble">
        <CBBubble>Brush your teeth! 🪥</CBBubble>
        <CBBubble tail="br" style={{ maxWidth: 220 }}>Meanwhile… bedtime in 10 minutes.</CBBubble>
      </Section>

      <Section title="CBCrewDot">
        {CREW.map((c, i) => (
          <CBCrewDot key={c.name} child={c} done={i === 0} size={56} />
        ))}
        <CBCrewDot child={CREW[1]} locked size={56} />
      </Section>

      <Section title="CBDots (halftone)">
        <div style={{ position: 'relative', width: 220, height: 90, background: CB.blue, border: `3.5px solid ${CB.ink}` }}>
          <CBDots color="#ffffff" opacity={0.3} size={14} />
        </div>
      </Section>

      <Section title="cbPanel + sound">
        <div style={cbPanel({ padding: 16, width: 220 })}>
          <span style={{ fontFamily: 'var(--font-body)', fontWeight: 700 }}>An inked panel.</span>
        </div>
        <button
          type="button"
          onClick={() => CBSound.play('pop')}
          style={{
            ...cbPanel({ padding: '10px 18px', background: CB.yellow, cursor: 'pointer' }),
            fontFamily: 'var(--font-display)',
            letterSpacing: '0.03em',
          }}
        >
          PLAY POP 🔊
        </button>
      </Section>
    </main>
  )
}
