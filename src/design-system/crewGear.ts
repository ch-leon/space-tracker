import { createContext } from 'react'

export interface CrewGear {
  /** Child ids whose portrait wears the Hero cape. */
  capes: ReadonlySet<string>
}

/**
 * What each hero is wearing. A context rather than a prop, so every crew dot in the app
 * shows a bought cape without each screen having to pass it along.
 */
export const CrewGearContext = createContext<CrewGear>({ capes: new Set() })
