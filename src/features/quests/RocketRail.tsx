import { CB, CBCaption, cbPanel } from '../../design-system'
import { RocketArt } from './RocketArt'

export interface RocketRailProps {
  pct: number
  earned: number
  goal: number
}

/** Sticky vertical progress rail (rail-width layouts, ≥640px). */
export function RocketRail({ pct, earned, goal }: RocketRailProps) {
  const landed = pct >= 100
  return (
    <aside
      aria-label="Today's progress"
      className="sticky top-20 flex h-[520px] w-28 shrink-0 flex-col items-center py-4"
      style={cbPanel({ background: CB.blue })}
    >
      <span aria-hidden className="text-2xl">
        {landed ? '🪐' : '✨'}
      </span>
      <div className="relative my-3 w-3 flex-1" style={{ background: `${CB.paperHi}4d` }}>
        <div
          className="absolute inset-0 origin-bottom"
          style={{
            transform: `scaleY(${pct / 100})`,
            background: landed ? CB.red : CB.yellow,
            transition: 'transform 250ms var(--ease-cb-out)',
          }}
        />
        {/* Full-rail wrapper: translateY(-pct%) of its own height rides the rocket up
            the rail on the GPU (translate % is relative to the element itself). */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ transform: `translateY(-${pct}%)`, transition: 'transform 250ms var(--ease-cb-out)' }}
        >
          <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2">
            <RocketArt size={26} />
          </div>
        </div>
      </div>
      <CBCaption color={CB.yellow} rot={0}>
        {Math.round(pct)}%
      </CBCaption>
      <div className="mt-2 text-center font-body text-xs font-bold text-white">
        ★{earned}/{goal}
      </div>
    </aside>
  )
}
