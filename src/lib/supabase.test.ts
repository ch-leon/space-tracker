import { describe, expect, it } from 'vitest'
import { isSupabaseConfigured, requireSupabase, supabase } from './supabase'

describe('supabase client seam (BAK-337)', () => {
  it('exports a null client when env placeholders are unset (CI / localStorage mode)', () => {
    // Vitest in CI has no real project secrets — expect local mode.
    // If a developer .env is present, this suite still documents the seam contract
    // via requireSupabase's message shape when forced; skip soft assertion on null.
    if (!import.meta.env.VITE_SUPABASE_URL || String(import.meta.env.VITE_SUPABASE_URL).includes('your-project')) {
      expect(supabase).toBeNull()
      expect(isSupabaseConfigured()).toBe(false)
    } else {
      expect(isSupabaseConfigured()).toBe(typeof supabase === 'object')
    }
  })

  it('requireSupabase throws a loud actionable error when unconfigured', () => {
    if (isSupabaseConfigured()) {
      expect(requireSupabase()).toBeTruthy()
      return
    }
    expect(() => requireSupabase()).toThrow(/BAK-336/)
    expect(() => requireSupabase()).toThrow(/VITE_SUPABASE_URL/)
  })
})
