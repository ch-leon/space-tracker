/* eslint-disable react-refresh/only-export-components -- context module exports provider + hook */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Family } from '../types'
import { SEED_FAMILY } from '../data/seed'
import { loadOrCreateFamily } from '../lib/familyAuth'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

export type AuthMode = 'local' | 'supabase'
export type AuthStatus = 'loading' | 'ready'

export interface AuthValue {
  /** `local` = CI / no secrets (SEED_FAMILY). `supabase` = magic-link household auth. */
  mode: AuthMode
  status: AuthStatus
  /** Null while loading or signed out in supabase mode. */
  family: Family | null
  session: Session | null
  signInWithMagicLink: (email: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export { AuthContext }

const LOCAL_VALUE: AuthValue = {
  mode: 'local',
  status: 'ready',
  family: SEED_FAMILY,
  session: null,
  signInWithMagicLink: async () => ({ error: 'Supabase is not configured' }),
  signOut: async () => {},
}

function SupabaseAuthProvider({ children }: { children: ReactNode }) {
  const client = supabase!
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [session, setSession] = useState<Session | null>(null)
  const [family, setFamily] = useState<Family | null>(null)

  const syncFamily = useCallback(
    async (next: Session | null) => {
      if (!next?.user) {
        setSession(null)
        setFamily(null)
        setStatus('ready')
        return
      }
      setSession(next)
      try {
        const fam = await loadOrCreateFamily(client, next.user.id)
        setFamily(fam)
      } catch (err) {
        console.error('Failed to resolve family', err)
        setFamily(null)
      } finally {
        setStatus('ready')
      }
    },
    [client],
  )

  useEffect(() => {
    let cancelled = false
    client.auth.getSession().then(({ data }) => {
      if (!cancelled) void syncFamily(data.session)
    })
    const { data: sub } = client.auth.onAuthStateChange((_event, next) => {
      void syncFamily(next)
    })
    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [client, syncFamily])

  const signInWithMagicLink = useCallback(async (email: string) => {
    const trimmed = email.trim()
    if (!trimmed) return { error: 'Enter an email address' }
    const redirectTo = `${window.location.origin}/`
    const { error } = await client.auth.signInWithOtp({
      email: trimmed,
      options: { emailRedirectTo: redirectTo },
    })
    return { error: error?.message ?? null }
  }, [client])

  const signOut = useCallback(async () => {
    await client.auth.signOut()
    setFamily(null)
    setSession(null)
  }, [client])

  const value = useMemo<AuthValue>(
    () => ({
      mode: 'supabase',
      status,
      family,
      session,
      signInWithMagicLink,
      signOut,
    }),
    [status, family, session, signInWithMagicLink, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/**
 * BAK-339: magic-link AuthContext when Supabase env is set.
 * Without secrets (CI), keeps the local SEED_FAMILY seam so unit tests stay green.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured()) {
    return <AuthContext.Provider value={LOCAL_VALUE}>{children}</AuthContext.Provider>
  }
  return <SupabaseAuthProvider>{children}</SupabaseAuthProvider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
