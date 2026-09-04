/**
 * BAK-338 · Cross-family RLS isolation tests.
 *
 * Runs against a live Supabase project when:
 *   VITE_SUPABASE_URL
 *   VITE_SUPABASE_ANON_KEY
 *   SUPABASE_SERVICE_ROLE_KEY   (dashboard → Settings → API → service_role)
 *
 * Without the service role key the suite skips (CI stays green; optional check
 * `npm run test:rls` proves isolation when Leon provides the key locally).
 *
 * Never commit the service_role key.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const url = process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL
const anon = process.env.VITE_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY
const service = process.env.SUPABASE_SERVICE_ROLE_KEY

const configured = Boolean(
  url &&
    anon &&
    service &&
    !url.includes('your-project') &&
    anon !== 'your-anon-key',
)

const describeRls = configured ? describe : describe.skip

type Pair = {
  userId: string
  familyId: string
  email: string
  client: SupabaseClient
}

describeRls('foundation RLS · cross-family isolation (BAK-338)', () => {
  let admin: SupabaseClient
  let familyA: Pair
  let familyB: Pair
  let childAId: string
  let activityAId: string

  async function provisionFamily(label: string): Promise<Pair> {
    const email = `rls-${label}-${Date.now()}@example.com`
    const password = `rls-test-${label}-${Math.random().toString(36).slice(2)}9A!`

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })
    if (createErr || !created.user) {
      throw createErr ?? new Error(`createUser failed for ${label}`)
    }

    const userId = created.user.id
    const { data: fam, error: famErr } = await admin
      .from('family')
      .insert({ auth_user_id: userId, name: `Family ${label}` })
      .select('id')
      .single()
    if (famErr || !fam) throw famErr ?? new Error(`family insert failed for ${label}`)

    const client = createClient(url!, anon!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { error: signErr } = await client.auth.signInWithPassword({ email, password })
    if (signErr) throw signErr

    return { userId, familyId: fam.id as string, email, client }
  }

  beforeAll(async () => {
    admin = createClient(url!, service!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    familyA = await provisionFamily('a')
    familyB = await provisionFamily('b')

    const { data: child, error: childErr } = await familyA.client
      .from('child')
      .insert({
        family_id: familyA.familyId,
        name: 'Kid A',
        avatar: 'hero-1',
        color: '#5b8def',
      })
      .select('id')
      .single()
    if (childErr || !child) throw childErr ?? new Error('child A insert failed')
    childAId = child.id as string

    const { data: activity, error: actErr } = await familyA.client
      .from('activity')
      .insert({
        family_id: familyA.familyId,
        type: 'TASK',
        title: 'Brush teeth',
        time_block: 'MORNING',
        days: ['Mon', 'Tue', 'Wed'],
        icon: '🪥',
        stars: 2,
      })
      .select('id')
      .single()
    if (actErr || !activity) throw actErr ?? new Error('activity A insert failed')
    activityAId = activity.id as string

    const { error: asgErr } = await familyA.client.from('activity_assignee').insert({
      activity_id: activityAId,
      child_id: childAId,
      family_id: familyA.familyId,
    })
    if (asgErr) throw asgErr

    const { error: setErr } = await familyA.client.from('app_settings').insert({
      family_id: familyA.familyId,
      parent_pin_hash: 'kdf-placeholder-hash',
      parent_pin_salt: 'kdf-placeholder-salt',
      sound_enabled: true,
    })
    if (setErr) throw setErr
  }, 60_000)

  afterAll(async () => {
    // Service role cleanup (bypass RLS). Users cascade → family rows.
    if (!admin) return
    for (const pair of [familyA, familyB]) {
      if (!pair?.userId) continue
      await admin.auth.admin.deleteUser(pair.userId)
    }
  })

  it('family A can read its own child / activity / settings', async () => {
    const { data: children, error: cErr } = await familyA.client.from('child').select('id')
    expect(cErr).toBeNull()
    expect(children?.map((r) => r.id)).toContain(childAId)

    const { data: activities, error: aErr } = await familyA.client.from('activity').select('id')
    expect(aErr).toBeNull()
    expect(activities?.map((r) => r.id)).toContain(activityAId)

    const { data: settings, error: sErr } = await familyA.client
      .from('app_settings')
      .select('family_id, parent_pin_salt')
      .maybeSingle()
    expect(sErr).toBeNull()
    expect(settings?.family_id).toBe(familyA.familyId)
    expect(settings?.parent_pin_salt).toBeTruthy()
  })

  it('family B cannot SELECT family A rows', async () => {
    const tables = [
      'child',
      'activity',
      'activity_assignee',
      'completion',
      'bonus_star_event',
      'purchase',
      'daily_progress',
      'daily_variety',
      'app_settings',
    ] as const

    for (const table of tables) {
      const { data, error } = await familyB.client.from(table).select('*')
      expect(error, table).toBeNull()
      expect(data, table).toEqual([])
    }

    const { data: families } = await familyB.client.from('family').select('id')
    expect(families?.map((f) => f.id)).not.toContain(familyA.familyId)
    expect(families?.map((f) => f.id)).toContain(familyB.familyId)
  })

  it('family B cannot INSERT into family A namespace', async () => {
    const { error: childErr } = await familyB.client.from('child').insert({
      family_id: familyA.familyId,
      name: 'Intruder',
      avatar: 'hero-2',
      color: '#000000',
    })
    expect(childErr).toBeTruthy()

    const { error: actErr } = await familyB.client.from('activity').insert({
      family_id: familyA.familyId,
      type: 'TASK',
      title: 'Hijack',
      time_block: 'MORNING',
      days: ['Mon'],
      icon: '😈',
      stars: 1,
    })
    expect(actErr).toBeTruthy()

    const { error: buyErr } = await familyB.client.from('purchase').insert({
      family_id: familyA.familyId,
      reward_id: 'steal',
      cost: 1,
    })
    expect(buyErr).toBeTruthy()
  })

  it('family B cannot UPDATE or DELETE family A child', async () => {
    const { data: updated, error: updErr } = await familyB.client
      .from('child')
      .update({ name: 'Pwned' })
      .eq('id', childAId)
      .select()
    expect(updErr).toBeNull()
    expect(updated ?? []).toEqual([])

    const { data: deleted, error: delErr } = await familyB.client
      .from('child')
      .delete()
      .eq('id', childAId)
      .select()
    expect(delErr).toBeNull()
    expect(deleted ?? []).toEqual([])

    const { data: stillThere } = await familyA.client
      .from('child')
      .select('name')
      .eq('id', childAId)
      .single()
    expect(stillThere?.name).toBe('Kid A')
  })
})
