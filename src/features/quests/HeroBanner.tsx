import { CB, cbPanel } from '../../design-system'
import { RocketArt } from './RocketArt'

export interface HeroBannerProps {
  pct: number
  earned: number
  goal: number
}

/** Horizontal progress banner, replacing the RocketRail on phone widths. */
export function HeroBanner({ pct, earned, goal }: HeroBannerProps) {
  return (
    <div aria-label="Today's progress" className="mb-4" style={cbPanel({ background: CB.blue, padding: 16 })}>
      <div className="flex items-center gap-3">
        <RocketArt size={26} />
        <div className="relative h-4 flex-1 overflow-hidden" style={{ background: `${CB.paperHi}4d` }}>
          <div
            className="absolute inset-0 origin-left"
            style={{
              transform: `scaleX(${pct / 100})`,
              background: pct >= 100 ? CB.red : CB.yellow,
              transition: 'transform 250ms var(--ease-cb-out)',
            }}
          />
        </div>
        <span className="font-display text-lg text-white">{Math.round(pct)}%</span>
      </div>
      <div className="mt-1 text-center font-body text-xs font-bold text-white">
        ★{earned}/{goal}
      </div>
    </div>
  )
}
