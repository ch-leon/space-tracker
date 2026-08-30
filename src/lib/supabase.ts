import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Supabase client seam (BAK-337). Feature contexts still use localStorage today;
 * they swap onto this client in later prod tickets (BAK-338+).
 *
 * Env:
 *   VITE_SUPABASE_URL
 *   VITE_SUPABASE_ANON_KEY
 *
 * Missing env: returns null so the app keeps running on localStorage. Callers
 * that require a live backend should use `requireSupabase()`.
 */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

function looksConfigured(u?: string, k?: string): u is string {
  return Boolean(u && k && !u.includes('your-project') && k !== 'your-anon-key' && u.startsWith('http'))
}

/** Shared client when env is configured; otherwise null (localStorage mode). */
export const supabase: SupabaseClient | null = looksConfigured(url, anon)
  ? createClient(url, anon!)
  : null

/** True when URL + anon key look like a real project (not .env.example placeholders). */
export function isSupabaseConfigured(): boolean {
  return supabase !== null
}

/**
 * Use when a code path must talk to Supabase. Throws a loud, actionable error
 * in dev if Prod 0 (BAK-336) secrets are not filled in.
 */
export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY ' +
        '(see .env.example). Create the project first: Linear BAK-336 (Leon-gated).',
    )
  }
  return supabase
}
