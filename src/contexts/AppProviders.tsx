import type { ReactNode } from 'react'
import { AuthProvider } from './AuthContext'
import { FamilyProvider } from './FamilyContext'
import { StarLedgerProvider } from './StarLedgerContext'
import { CrewGearProvider } from './CrewGearProvider'
import { AppSettingsProvider } from './AppSettingsContext'

/**
 * The app's context tree, declared once so `App.tsx` and every test render the same stack.
 * Order matters only in that `AppSettingsProvider` is innermost (it reads nothing from the
 * others, but keeps parent-mode state closest to the UI that gates on it).
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <FamilyProvider>
        <StarLedgerProvider>
          <CrewGearProvider>
            <AppSettingsProvider>{children}</AppSettingsProvider>
          </CrewGearProvider>
        </StarLedgerProvider>
      </FamilyProvider>
    </AuthProvider>
  )
}
