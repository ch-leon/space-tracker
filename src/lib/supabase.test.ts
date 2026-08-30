import { describe, expect, it } from 'vitest'
import { isSupabaseConfigured, requireSupabase, supabase } from './supabase'

describe('supabase client seam (BAK-337)', () => {
  it('exports a null client when env placeholders are unset (CI / localStorage mode)', () => {
    // Vitest loads without a real .env project — expect localStorage mode.
    expect(supabase).toBeNull()
    expect(isSupabaseConfigured()).toBe(false)
  })

  it('requireSupabase throws a loud actionable error when unconfigured', () => {
    expect(() => requireSupabase()).toThrow(/BAK-336/)
    expect(() => requireSupabase()).toThrow(/VITE_SUPABASE_URL/)
  })
})
