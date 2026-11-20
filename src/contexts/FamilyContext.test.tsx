import type { ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthValue } from './AuthContext'
import { FamilyProvider, useFamily } from './FamilyContext'
import type { Activity } from '../types'

type DbResult = { data: unknown; error: { message: string } | null }
type DbCall = { table: string; op: string; args: unknown[] }
type RealtimeSub = {
  filter: { table?: string; filter?: string }
  cb: () => void
}

const supabaseDouble = vi.hoisted(() => {
  const calls: DbCall[] = []
  const tables = new Map<string, DbResult>()
  const realtime: RealtimeSub[] = []
  const removeChannel = vi.fn()
  const subscribe = vi.fn()
  const channel = vi.fn()
  let channelName: string | null = null

  const channelApi = {
    on(_event: string, filter: RealtimeSub['filter'], cb: () => void) {
      realtime.push({ filter, cb })
      return channelApi
    },
    subscribe() {
      subscribe()
      return channelApi
    },
  }

  function from(table: string) {
    const result = () => tables.get(table) ?? { data: [], error: null }
    const builder = {
      select(...args: unknown[]) {
        calls.push({ table, op: 'select', args })
        return builder
      },
      eq(...args: unknown[]) {
        calls.push({ table, op: 'eq', args })
        return builder
      },
      insert(...args: unknown[]) {
        calls.push({ table, op: 'insert', args })
        return builder
      },
      update(...args: unknown[]) {
        calls.push({ table, op: 'update', args })
        return builder
      },
      upsert(...args: unknown[]) {
        calls.push({ table, op: 'upsert', args })
        return builder
      },
      delete(...args: unknown[]) {
        calls.push({ table, op: 'delete', args })
        return builder
      },
      maybeSingle() {
        calls.push({ table, op: 'maybeSingle', args: [] })
        return Promise.resolve(result())
      },
      then(onFulfilled?: (value: DbResult) => unknown, onRejected?: (reason: unknown) => unknown) {
        return Promise.resolve(result()).then(onFulfilled, onRejected)
      },
    }
    return builder
  }

  channel.mockImplementation((name: string) => {
    channelName = name
    return channelApi
  })

  return {
    calls,
    tables,
    realtime,
    removeChannel,
    subscribe,
    channel,
    from: vi.fn(from),
    channelName: () => channelName,
    reset() {
      calls.length = 0
      tables.clear()
      realtime.length = 0
      channelName = null
      removeChannel.mockClear()
      subscribe.mockClear()
      channel.mockClear()
      this.from.mockClear()
    },
  }
})

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: () => false,
  supabase: null,
  requireSupabase: () => supabaseDouble,
}))

const wrapper = ({ children }: { children: ReactNode }) => <FamilyProvider>{children}</FamilyProvider>
const setup = () => renderHook(() => useFamily(), { wrapper })

const signedOutAuth: AuthValue = {
  mode: 'supabase',
  status: 'ready',
  family: null,
  session: null,
  signInWithMagicLink: async () => ({ error: null }),
  signOut: async () => {},
}

const signedInAuth: AuthValue = {
  mode: 'supabase',
  status: 'ready',
  family: { id: 'fam-session', name: 'Signed-in Crew' },
  session: { user: { id: 'user-session' } } as AuthValue['session'],
  signInWithMagicLink: async () => ({ error: null }),
  signOut: async () => {},
}

function withAuth(auth: AuthValue) {
  return ({ children }: { children: ReactNode }) => (
    <AuthContext.Provider value={auth}>
      <FamilyProvider>{children}</FamilyProvider>
    </AuthContext.Provider>
  )
}

beforeEach(() => {
  localStorage.clear()
  supabaseDouble.reset()
})

describe('FamilyContext', () => {
  it('seeds a demo family on first run', () => {
    const { result } = setup()
    expect(result.current.children.length).toBeGreaterThanOrEqual(3)
    expect(result.current.activities.length).toBeGreaterThan(0)
  })

  it('adds a child', () => {
    const { result } = setup()
    const before = result.current.children.length
    act(() => {
      result.current.addChild({ name: 'Kit', avatar: 'x', color: '#000' })
    })
    expect(result.current.children.length).toBe(before + 1)
    expect(result.current.children.at(-1)?.name).toBe('Kit')
  })

  it('toggles completion on and off and reports isComplete', () => {
    const { result } = setup()
    const a = result.current.activities[0]
    const child = a.assignees[0]
    expect(result.current.isComplete(a.id, child, '2026-07-01')).toBe(false)
    act(() => result.current.toggleCompletion(a.id, child, '2026-07-01'))
    expect(result.current.isComplete(a.id, child, '2026-07-01')).toBe(true)
    act(() => result.current.toggleCompletion(a.id, child, '2026-07-01'))
    expect(result.current.isComplete(a.id, child, '2026-07-01')).toBe(false)
  })

  it('completion is scoped to the specific date', () => {
    const { result } = setup()
    const a = result.current.activities[0]
    const child = a.assignees[0]
    act(() => result.current.toggleCompletion(a.id, child, '2026-07-01'))
    expect(result.current.isComplete(a.id, child, '2026-07-02')).toBe(false)
  })

  it('deleteActivity removes the activity and its completions', () => {
    const { result } = setup()
    const a = result.current.activities[0]
    act(() => result.current.toggleCompletion(a.id, a.assignees[0], '2026-07-01'))
    act(() => result.current.deleteActivity(a.id))
    expect(result.current.activities.some((x) => x.id === a.id)).toBe(false)
    expect(result.current.completions.some((c) => c.activityId === a.id)).toBe(false)
  })

  it('removeChild strips assignments/completions but never removes the last child', () => {
    const { result } = setup()
    const first = result.current.children[0].id
    act(() => result.current.toggleCompletion(result.current.activities[0].id, first, '2026-07-01'))
    act(() => result.current.removeChild(first))
    expect(result.current.children.some((c) => c.id === first)).toBe(false)
    expect(result.current.completions.some((c) => c.childId === first)).toBe(false)
    expect(result.current.activities.every((a) => !a.assignees.includes(first))).toBe(true)

    // drain to one, then the last removal must be a TRUE no-op (not a partial data wipe)
    act(() => {
      for (const c of [...result.current.children].slice(1)) result.current.removeChild(c.id)
    })
    expect(result.current.children.length).toBe(1)
    const lastId = result.current.children[0].id
    const act0 = result.current.activities[0]
    act(() => {
      result.current.saveActivity({ ...act0, assignees: [lastId] })
      result.current.toggleCompletion(act0.id, lastId, '2026-07-05')
    })
    act(() => result.current.removeChild(lastId))
    expect(result.current.children.length).toBe(1)
    // refused removal must NOT destroy the surviving child's data
    expect(result.current.isComplete(act0.id, lastId, '2026-07-05')).toBe(true)
    expect(result.current.activities.find((a) => a.id === act0.id)?.assignees).toContain(lastId)
  })

  it('saveActivity upserts and prunes completions of dropped assignees', () => {
    const { result } = setup()
    const created: Activity = {
      id: 'new_1',
      type: 'TASK',
      title: 'Water Plants',
      icon: '🪴',
      timeBlock: 'AFTERNOON',
      days: ['Mon'],
      stars: 5,
      assignees: [result.current.children[0].id, result.current.children[1].id],
    }
    act(() => result.current.saveActivity(created))
    expect(result.current.activities.some((a) => a.id === 'new_1')).toBe(true)

    act(() => {
      result.current.toggleCompletion('new_1', result.current.children[1].id, '2026-07-01')
      result.current.saveActivity({ ...created, assignees: [result.current.children[0].id] })
    })
    // child[1] dropped from assignees → their completion pruned
    expect(result.current.completions.some((c) => c.activityId === 'new_1')).toBe(false)
  })

  it('without a Supabase session, family data stays in localStorage', () => {
    const { result } = renderHook(() => useFamily(), { wrapper: withAuth(signedOutAuth) })
    expect(result.current.children.map((child) => child.id)).toEqual(expect.arrayContaining(['leo', 'mia', 'sam']))
    expect(localStorage.getItem('st_children')).toContain('leo')
    expect(supabaseDouble.channel).not.toHaveBeenCalled()
    expect(supabaseDouble.from).not.toHaveBeenCalled()
  })

  it('with a Supabase session, family data loads from Supabase and subscribes to Realtime', async () => {
    supabaseDouble.tables.set('child', {
      data: [{ id: 'child-db', family_id: 'fam-session', name: 'Nova', avatar: 'hero', color: '#111111' }],
      error: null,
    })
    supabaseDouble.tables.set('activity', {
      data: [
        {
          id: 'act-db',
          family_id: 'fam-session',
          type: 'TASK',
          title: 'Pack bag',
          description: null,
          time_block: 'MORNING',
          days: ['Mon'],
          icon: '🎒',
          stars: 2,
          time: null,
        },
      ],
      error: null,
    })
    supabaseDouble.tables.set('activity_assignee', {
      data: [{ activity_id: 'act-db', child_id: 'child-db', family_id: 'fam-session' }],
      error: null,
    })
    supabaseDouble.tables.set('completion', { data: [], error: null })

    const { result, unmount } = renderHook(() => useFamily(), { wrapper: withAuth(signedInAuth) })

    await waitFor(() => {
      expect(result.current.children.map((child) => child.name)).toEqual(['Nova'])
    })
    expect(result.current.activities.map((activity) => activity.title)).toEqual(['Pack bag'])
    expect(result.current.activities[0]?.assignees).toEqual(['child-db'])
    expect(localStorage.getItem('st_children')).toBeNull()
    expect(supabaseDouble.channel).toHaveBeenCalledWith('family-fam-session')
    expect(supabaseDouble.channelName()).toBe('family-fam-session')
    expect(supabaseDouble.realtime.map((sub) => sub.filter.table).sort()).toEqual([
      'activity',
      'activity_assignee',
      'child',
      'completion',
    ])
    expect(supabaseDouble.realtime.every((sub) => sub.filter.filter === 'family_id=eq.fam-session')).toBe(true)
    expect(supabaseDouble.subscribe).toHaveBeenCalledTimes(1)

    const selects = () => supabaseDouble.calls.filter((call) => call.table === 'child' && call.op === 'select').length
    const beforeReload = selects()
    act(() => {
      supabaseDouble.realtime.find((sub) => sub.filter.table === 'child')?.cb()
    })
    await waitFor(() => expect(selects()).toBeGreaterThan(beforeReload))

    act(() => {
      result.current.addChild({ name: 'Kit', avatar: 'x', color: '#000000' })
    })
    await waitFor(() => {
      expect(supabaseDouble.calls.some((call) => call.table === 'child' && call.op === 'insert')).toBe(true)
    })
    const insert = supabaseDouble.calls.find((call) => call.table === 'child' && call.op === 'insert')
    expect(insert?.args[0]).toMatchObject({ family_id: 'fam-session', name: 'Kit' })
    expect(localStorage.getItem('st_children')).toBeNull()

    unmount()
    expect(supabaseDouble.removeChannel).toHaveBeenCalledTimes(1)
  })

  it('a failing Realtime reload does not reject unhandled', async () => {
    const reasons: unknown[] = []
    const onUnhandled = (event: PromiseRejectionEvent) => {
      reasons.push(event.reason)
      event.preventDefault()
    }
    window.addEventListener('unhandledrejection', onUnhandled)
    renderHook(() => useFamily(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(supabaseDouble.subscribe).toHaveBeenCalled())

    supabaseDouble.tables.set('child', { data: null, error: { message: 'boom' } })
    const refresh = supabaseDouble.realtime.find((sub) => sub.filter.table === 'child')?.cb
    expect(refresh).toBeTypeOf('function')
    act(() => {
      refresh?.()
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
    expect(reasons).toEqual([])
    window.removeEventListener('unhandledrejection', onUnhandled)
  })
})
