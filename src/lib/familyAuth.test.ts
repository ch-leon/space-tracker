import { describe, expect, it, vi } from 'vitest'
import { loadOrCreateFamily } from './familyAuth'

function mockClient(handlers: {
  existing?: { id: string; name: string } | null
  selectError?: Error
  created?: { id: string; name: string }
  insertError?: Error
}) {
  const maybeSingle = vi.fn(async () => ({
    data: handlers.existing === undefined ? null : handlers.existing,
    error: handlers.selectError ?? null,
  }))
  const selectEq = vi.fn(() => ({ maybeSingle }))
  const select = vi.fn(() => ({ eq: selectEq }))

  const single = vi.fn(async () => ({
    data: handlers.created ?? null,
    error: handlers.insertError ?? null,
  }))
  const insertSelect = vi.fn(() => ({ single }))
  const insert = vi.fn(() => ({ select: insertSelect }))

  return {
    client: { from: vi.fn(() => ({ select, insert })) } as never,
    select,
    insert,
    maybeSingle,
  }
}

describe('loadOrCreateFamily (BAK-339)', () => {
  it('returns an existing family row for the auth user', async () => {
    const { client, insert } = mockClient({
      existing: { id: 'fam-1', name: 'Baker Crew' },
    })
    const family = await loadOrCreateFamily(client, 'user-1')
    expect(family).toEqual({ id: 'fam-1', name: 'Baker Crew' })
    expect(insert).not.toHaveBeenCalled()
  })

  it('inserts a default-named family when none exists', async () => {
    const { client, insert } = mockClient({
      existing: null,
      created: { id: 'fam-new', name: 'The Crew' },
    })
    const family = await loadOrCreateFamily(client, 'user-2')
    expect(family).toEqual({ id: 'fam-new', name: 'The Crew' })
    expect(insert).toHaveBeenCalled()
  })

  it('surfaces select errors', async () => {
    const { client } = mockClient({ selectError: new Error('boom') })
    await expect(loadOrCreateFamily(client, 'user-3')).rejects.toThrow('boom')
  })
})
