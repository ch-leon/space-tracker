/* eslint-disable react-refresh/only-export-components -- context module exports a provider + hook by design */
import { createContext, useContext, type ReactNode } from 'react'
import type { Family } from '../types'
import { SEED_FAMILY } from '../data/seed'

interface AuthValue {
  family: Family
  /** No-op in local mode; real sign-out lands with Supabase auth (BAK-141). */
  signOut: () => void
}

const AuthContext = createContext<AuthValue | null>(null)

/**
 * Local mode: a single implicit family, always "signed in". The public shape
 * (`family`, `signOut`) is what the Supabase magic-link provider will implement later.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const value: AuthValue = { family: SEED_FAMILY, signOut: () => {} }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
