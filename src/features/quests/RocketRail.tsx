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
      <div className="relative my-3 w-3 flex-1 rounded" style={{ background: 'rgba(255,255,255,0.25)' }}>
        <div
          className="absolute inset-x-0 bottom-0 rounded"
          style={{ height: `${pct}%`, background: landed ? CB.red : CB.yellow, transition: 'height .3s ease' }}
        />
        <div
          className="absolute left-1/2 -translate-x-1/2"
          style={{ bottom: `calc(${pct}% - 14px)`, transition: 'bottom .3s ease' }}
        >
          <RocketArt size={26} />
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
