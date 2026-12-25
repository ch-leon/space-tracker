import { useMemo, type ReactNode } from 'react'
import { CrewGearContext } from '../design-system'
import { ownsUnlock } from '../lib/ledger'
import { useFamily } from './FamilyContext'
import { useStarLedger } from './StarLedgerContext'

/** Derives what each hero wears from the unlocks they bought in the Star Shop. */
export function CrewGearProvider({ children }: { children: ReactNode }) {
  const { children: crew } = useFamily()
  const { purchases } = useStarLedger()
  const gear = useMemo(
    () => ({ capes: new Set(crew.filter((c) => ownsUnlock(purchases, 'cape', c.id)).map((c) => c.id)) }),
    [crew, purchases],
  )
  return <CrewGearContext.Provider value={gear}>{children}</CrewGearContext.Provider>
}
