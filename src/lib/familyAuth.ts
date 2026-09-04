import type { SupabaseClient } from '@supabase/supabase-js'
import type { Family } from '../types'

type FamilyRow = { id: string; name: string }

/**
 * Load the signed-in user's `family` row, or create one on first login (BAK-339).
 * Uses the authenticated client so RLS (`auth_user_id = auth.uid()`) applies.
 */
export async function loadOrCreateFamily(
  client: SupabaseClient,
  authUserId: string,
  defaultName = 'The Crew',
): Promise<Family> {
  const { data: existing, error: selectErr } = await client
    .from('family')
    .select('id, name')
    .eq('auth_user_id', authUserId)
    .maybeSingle()

  if (selectErr) throw selectErr
  if (existing) return mapFamily(existing as FamilyRow)

  const { data: created, error: insertErr } = await client
    .from('family')
    .insert({ auth_user_id: authUserId, name: defaultName })
    .select('id, name')
    .single()

  if (insertErr) throw insertErr
  if (!created) throw new Error('family insert returned no row')
  return mapFamily(created as FamilyRow)
}

function mapFamily(row: FamilyRow): Family {
  return { id: row.id, name: row.name }
}
