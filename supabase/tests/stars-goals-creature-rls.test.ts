/**
 * BAK-341 · Cross-family RLS isolation for stars / goals / creature tables.
 *
 * Same env gate as foundation-rls.test.ts (service_role required).
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const url = process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL
const anon = process.env.VITE_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY
const service = process.env.SUPABASE_SERVICE_ROLE_KEY

/** Packet-declared Supabase project. The ref is public; never log URL or keys. */
const DECLARED_PROJECT_REF = 'aptmsbimtuccduodzmsj'

function projectRef(supabaseUrl: string): string | null {
  try {
    const host = new URL(supabaseUrl).hostname
    const ref = host.split('.')[0]
    return ref || null
  } catch {
    return null
  }
}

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

describeRls('stars/goals/creature RLS · cross-family isolation (BAK-341)', () => {
  let admin: SupabaseClient
  let familyA: Pair
  let familyB: Pair
  let childAId: string
  let goalAId: string
  let spendAId: string
  let creatureAId: string

  async function provisionFamily(label: string): Promise<Pair> {
    const email = `rls-sgc-${label}-${Date.now()}@example.com`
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
      .insert({ auth_user_id: userId, name: `SGC Family ${label}` })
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
    if (projectRef(url!) !== DECLARED_PROJECT_REF) {
      throw new Error('RLS suite must run against the declared Supabase project ref')
    }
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

    const { data: goal, error: goalErr } = await familyA.client
      .from('family_goal')
      .insert({
        family_id: familyA.familyId,
        title: 'Ice cream',
        cost: 50,
        icon: '🍦',
      })
      .select('id')
      .single()
    if (goalErr || !goal) throw goalErr ?? new Error('goal A insert failed')
    goalAId = goal.id as string

    const { data: spend, error: spendErr } = await familyA.client
      .from('star_spend')
      .insert({
        family_id: familyA.familyId,
        kind: 'PURCHASE',
        ref_id: 'shop-item-1',
        cost: 10,
        date: '2026-09-04',
        child_id: childAId,
      })
      .select('id')
      .single()
    if (spendErr || !spend) throw spendErr ?? new Error('spend A insert failed')
    spendAId = spend.id as string

    const { error: statsErr } = await familyA.client.from('star_stats').insert({
      family_id: familyA.familyId,
      total_stars_earned: 20,
    })
    if (statsErr) throw statsErr

    const { data: creature, error: crErr } = await familyA.client
      .from('creature')
      .insert({
        family_id: familyA.familyId,
        child_id: childAId,
        species_key: 'sabertiger',
        name: 'Stripe',
      })
      .select('id')
      .single()
    if (crErr || !creature) throw crErr ?? new Error('creature A insert failed')
    creatureAId = creature.id as string

    const { error: careErr } = await familyA.client.from('creature_care_event').insert({
      family_id: familyA.familyId,
      creature_id: creatureAId,
      action: 'feed',
    })
    if (careErr) throw careErr
  }, 60_000)

  afterAll(async () => {
    if (!admin) return
    for (const pair of [familyA, familyB]) {
      if (!pair?.userId) continue
      await admin.auth.admin.deleteUser(pair.userId)
    }
  })

  it('executes against the declared Supabase project', () => {
    expect(projectRef(url!)).toBe(DECLARED_PROJECT_REF)
  })

  it('family A can read its own goals / spends / creature', async () => {
    const { data: goals, error: gErr } = await familyA.client.from('family_goal').select('id')
    expect(gErr).toBeNull()
    expect(goals?.map((r) => r.id)).toContain(goalAId)

    const { data: spends, error: sErr } = await familyA.client.from('star_spend').select('id')
    expect(sErr).toBeNull()
    expect(spends?.map((r) => r.id)).toContain(spendAId)

    const { data: creatures, error: cErr } = await familyA.client.from('creature').select('id')
    expect(cErr).toBeNull()
    expect(creatures?.map((r) => r.id)).toContain(creatureAId)
  })

  it('family B cannot SELECT family A ledger / creature rows', async () => {
    const tables = [
      'family_goal',
      'star_spend',
      'star_stats',
      'creature',
      'creature_care_event',
      'creature_adventure',
      'creature_postcard_seen',
    ] as const

    for (const table of tables) {
      const { data, error } = await familyB.client.from(table).select('*')
      expect(error, table).toBeNull()
      expect(data, table).toEqual([])
    }
  })

  it('family B cannot INSERT into family A namespace', async () => {
    const { error: goalErr } = await familyB.client.from('family_goal').insert({
      family_id: familyA.familyId,
      title: 'Stolen',
      cost: 1,
      icon: '😈',
    })
    expect(goalErr).toBeTruthy()

    const { error: spendErr } = await familyB.client.from('star_spend').insert({
      family_id: familyA.familyId,
      kind: 'PURCHASE',
      ref_id: 'steal',
      cost: 1,
      date: '2026-09-04',
    })
    expect(spendErr).toBeTruthy()

    const { error: crErr } = await familyB.client.from('creature').insert({
      family_id: familyA.familyId,
      child_id: childAId,
      species_key: 'gearwolf',
      name: 'Intruder',
    })
    expect(crErr).toBeTruthy()
  })

  it('family B cannot UPDATE or DELETE family A goal', async () => {
    const { data: updated, error: updErr } = await familyB.client
      .from('family_goal')
      .update({ title: 'Pwned' })
      .eq('id', goalAId)
      .select()
    expect(updErr).toBeNull()
    expect(updated ?? []).toEqual([])

    const { data: deleted, error: delErr } = await familyB.client
      .from('family_goal')
      .delete()
      .eq('id', goalAId)
      .select()
    expect(delErr).toBeNull()
    expect(deleted ?? []).toEqual([])

    const { data: stillThere } = await familyA.client
      .from('family_goal')
      .select('title')
      .eq('id', goalAId)
      .single()
    expect(stillThere?.title).toBe('Ice cream')
  })
})
