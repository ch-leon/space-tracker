import type { ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthValue } from '../contexts/AuthContext'
import { FamilyProvider } from '../contexts/FamilyContext'
import { StarLedgerProvider } from '../contexts/StarLedgerContext'
import { useStars } from './useStars'

type DbResult = { data: unknown; error: { message: string } | null }
type DbCall = { table: string; op: string; args: unknown[] }
type RealtimeSub = { filter: { table?: string; filter?: string }; cb: () => void }

const supabaseDouble = vi.hoisted(() => {
  const calls: DbCall[] = []
  const tables = new Map<string, DbResult>()
  const realtime: RealtimeSub[] = []
  let holdStarStats = false
  let upsertsToHold = 0
  const pendingStarReads: Array<(value: DbResult) => void> = []
  const pendingUpserts: Array<() => void> = []
  const finishedTotals: number[] = []
  const channel = vi.fn(() => channelApi)
  const channelApi = {
    on(_event: string, filter: RealtimeSub['filter'], cb: () => void) {
      realtime.push({ filter, cb })
      return channelApi
    },
    subscribe() {
      return channelApi
    },
  }

  function from(table: string) {
    const result = () => tables.get(table) ?? { data: [], error: null }
    let op = ''
    let upsertPayload: { total_stars_earned?: number } | undefined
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
      upsert(...args: unknown[]) {
        op = 'upsert'
        upsertPayload = args[0] as { total_stars_earned?: number }
        calls.push({ table, op: 'upsert', args })
        return builder
      },
      delete(...args: unknown[]) {
        calls.push({ table, op: 'delete', args })
        return builder
      },
      maybeSingle() {
        calls.push({ table, op: 'maybeSingle', args: [] })
        if (table === 'star_stats' && holdStarStats) {
          return new Promise<DbResult>((resolve) => {
            pendingStarReads.push(resolve)
          })
        }
        return Promise.resolve(result())
      },
      then(onFulfilled?: (value: DbResult) => unknown, onRejected?: (reason: unknown) => unknown) {
        const total = upsertPayload?.total_stars_earned
        const finish = () => {
          if (table === 'star_stats' && op === 'upsert' && typeof total === 'number') finishedTotals.push(total)
          return result()
        }
        if (table === 'star_stats' && op === 'upsert' && upsertsToHold > 0) {
          upsertsToHold -= 1
          return new Promise<DbResult>((resolve) => {
            pendingUpserts.push(() => resolve(finish()))
          }).then(onFulfilled, onRejected)
        }
        return Promise.resolve(finish()).then(onFulfilled, onRejected)
      },
    }
    return builder
  }

  return {
    calls,
    tables,
    realtime,
    channel,
    removeChannel: vi.fn(),
    from: vi.fn(from),
    holdStarStats() {
      holdStarStats = true
    },
    releaseStarStats() {
      const resolve = pendingStarReads.shift()
      resolve?.(tables.get('star_stats') ?? { data: null, error: null })
      if (pendingStarReads.length === 0) holdStarStats = false
    },
    holdNextUpsert() {
      upsertsToHold += 1
    },
    finishedTotals,
    releaseUpserts() {
      const queued = pendingUpserts.splice(0)
      for (const resume of queued) resume()
    },
    reset() {
      calls.length = 0
      tables.clear()
      realtime.length = 0
      holdStarStats = false
      upsertsToHold = 0
      pendingStarReads.length = 0
      pendingUpserts.length = 0
      finishedTotals.length = 0
      this.from.mockClear()
    },
  }
})

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: () => false,
  supabase: null,
  requireSupabase: () => supabaseDouble,
}))

const signedInAuth: AuthValue = {
  mode: 'supabase',
  status: 'ready',
  family: { id: 'fam-session', name: 'Signed-in Crew' },
  session: { user: { id: 'user-session' } } as AuthValue['session'],
  signInWithMagicLink: async () => ({ error: null }),
  signOut: async () => {},
}

const SERVER_STATS = {
  family_id: 'fam-session',
  total_stars_earned: 40,
  completion_history: {},
  streak_awarded_dates: {},
  current_streak: 2,
  longest_streak: 4,
  bonus_by_date: {},
  updated_at: '2026-07-01T00:00:00.000Z',
}

function wrapper({ children }: { children: ReactNode }) {
  return (
    <AuthContext.Provider value={signedInAuth}>
      <FamilyProvider>
        <StarLedgerProvider>{children}</StarLedgerProvider>
      </FamilyProvider>
    </AuthContext.Provider>
  )
}

beforeEach(() => {
  localStorage.clear()
  supabaseDouble.reset()
})

describe('useStars supabase persistence', () => {
  it('keeps stars earned while star_stats is still loading and persists the merged total', async () => {
    supabaseDouble.holdStarStats()
    supabaseDouble.tables.set('star_stats', { data: SERVER_STATS, error: null })
    const { result } = renderHook(() => useStars(), { wrapper })

    act(() => {
      result.current.addBonusStars('kid', 5, 'Mon', '2026-07-06')
    })
    expect(supabaseDouble.calls.some((call) => call.table === 'star_stats' && call.op === 'upsert')).toBe(false)

    supabaseDouble.releaseStarStats()
    await waitFor(() => expect(result.current.totalStarsEarned).toBe(45))
    await waitFor(() => {
      const upsert = supabaseDouble.calls.find((call) => call.table === 'star_stats' && call.op === 'upsert')
      expect(upsert?.args[0]).toMatchObject({ family_id: 'fam-session', total_stars_earned: 45 })
    })
  })

  it('a failing Realtime star_stats reload does not reject unhandled', async () => {
    const reasons: unknown[] = []
    const onUnhandled = (event: PromiseRejectionEvent) => {
      reasons.push(event.reason)
      event.preventDefault()
    }
    window.addEventListener('unhandledrejection', onUnhandled)
    supabaseDouble.tables.set('star_stats', { data: SERVER_STATS, error: null })
    renderHook(() => useStars(), { wrapper })

    await waitFor(() => {
      expect(supabaseDouble.realtime.some((sub) => sub.filter.table === 'star_stats')).toBe(true)
    })

    supabaseDouble.tables.set('star_stats', { data: null, error: { message: 'boom' } })
    const before = supabaseDouble.calls.filter((call) => call.table === 'star_stats' && call.op === 'maybeSingle').length
    const refresh = supabaseDouble.realtime.find((sub) => sub.filter.table === 'star_stats')?.cb
    expect(refresh).toBeTypeOf('function')
    act(() => {
      refresh?.()
    })
    await waitFor(() => {
      const reads = supabaseDouble.calls.filter((call) => call.table === 'star_stats' && call.op === 'maybeSingle').length
      expect(reads).toBeGreaterThan(before)
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
    expect(reasons).toEqual([])
    expect(supabaseDouble.realtime.find((sub) => sub.filter.table === 'star_stats')?.filter.filter).toBe(
      'family_id=eq.fam-session',
    )
    window.removeEventListener('unhandledrejection', onUnhandled)
  })

  it('keeps stars earned while a later star_stats fetch is in flight and persists them', async () => {
    supabaseDouble.tables.set('star_stats', { data: SERVER_STATS, error: null })
    const { result } = renderHook(() => useStars(), { wrapper })
    await waitFor(() => expect(result.current.totalStarsEarned).toBe(40))
    await waitFor(() => {
      expect(supabaseDouble.realtime.some((sub) => sub.filter.table === 'star_stats')).toBe(true)
    })

    supabaseDouble.holdStarStats()
    const refresh = supabaseDouble.realtime.find((sub) => sub.filter.table === 'star_stats')?.cb
    expect(refresh).toBeTypeOf('function')
    act(() => {
      refresh?.()
    })
    act(() => {
      result.current.addBonusStars('kid', 5, 'Mon', '2026-07-06')
    })
    expect(result.current.totalStarsEarned).toBe(45)
    supabaseDouble.tables.set('star_stats', { data: SERVER_STATS, error: null })
    supabaseDouble.releaseStarStats()
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(result.current.totalStarsEarned).toBe(45)
    await waitFor(() => {
      const upserts = supabaseDouble.calls.filter((call) => call.table === 'star_stats' && call.op === 'upsert')
      expect(upserts.at(-1)?.args[0]).toMatchObject({ total_stars_earned: 45 })
    })
  })

  it('persists a newer total when another earn happens while an upsert is in flight', async () => {
    supabaseDouble.tables.set('star_stats', { data: SERVER_STATS, error: null })
    const { result } = renderHook(() => useStars(), { wrapper })
    await waitFor(() => expect(result.current.totalStarsEarned).toBe(40))
    await waitFor(() => {
      expect(supabaseDouble.realtime.some((sub) => sub.filter.table === 'star_stats')).toBe(true)
    })

    supabaseDouble.holdNextUpsert()
    act(() => {
      result.current.addBonusStars('kid', 5, 'Mon', '2026-07-06')
    })
    await waitFor(() => {
      const upserts = supabaseDouble.calls.filter((call) => call.table === 'star_stats' && call.op === 'upsert')
      expect(upserts.some((call) => (call.args[0] as { total_stars_earned?: number }).total_stars_earned === 45)).toBe(true)
    })
    act(() => {
      result.current.addBonusStars('kid', 5, 'Mon', '2026-07-06')
    })
    expect(result.current.totalStarsEarned).toBe(50)
    supabaseDouble.releaseUpserts()
    supabaseDouble.holdStarStats()
    const refresh = supabaseDouble.realtime.find((sub) => sub.filter.table === 'star_stats')?.cb
    act(() => {
      refresh?.()
    })
    supabaseDouble.releaseStarStats()
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(result.current.totalStarsEarned).toBe(50)
    await waitFor(() => {
      const upserts = supabaseDouble.calls.filter((call) => call.table === 'star_stats' && call.op === 'upsert')
      expect(upserts.at(-1)?.args[0]).toMatchObject({ total_stars_earned: 50 })
    })
    expect(result.current.totalStarsEarned).toBe(50)
  })

  it('writes star totals in order when a slow upsert overlaps a newer earn and a reload', async () => {
    supabaseDouble.tables.set('star_stats', { data: SERVER_STATS, error: null })
    const { result } = renderHook(() => useStars(), { wrapper })
    await waitFor(() => expect(result.current.totalStarsEarned).toBe(40))

    supabaseDouble.holdNextUpsert()
    act(() => {
      result.current.addBonusStars('kid', 5, 'Mon', '2026-07-06')
    })
    await waitFor(() => {
      expect(supabaseDouble.calls.some((call) => {
        if (call.table !== 'star_stats' || call.op !== 'upsert') return false
        return (call.args[0] as { total_stars_earned?: number }).total_stars_earned === 45
      })).toBe(true)
    })
    act(() => {
      result.current.addBonusStars('kid', 5, 'Mon', '2026-07-06')
    })
    expect(result.current.totalStarsEarned).toBe(50)

    supabaseDouble.tables.set('star_stats', { data: { ...SERVER_STATS, total_stars_earned: 40 }, error: null })
    supabaseDouble.holdStarStats()
    const refresh = supabaseDouble.realtime.find((sub) => sub.filter.table === 'star_stats')?.cb
    act(() => {
      refresh?.()
    })
    supabaseDouble.releaseStarStats()
    supabaseDouble.releaseUpserts()
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(result.current.totalStarsEarned).toBe(50)
    await waitFor(() => {
      expect(supabaseDouble.finishedTotals.at(-1)).toBe(50)
    })
    const totals = supabaseDouble.finishedTotals
    for (let i = 1; i < totals.length; i++) {
      expect(totals[i]).toBeGreaterThanOrEqual(totals[i - 1]!)
    }
    expect(result.current.totalStarsEarned).toBe(50)
  })

  it('waits for the spend list before sharing out the old bank', async () => {
    supabaseDouble.tables.set('child', { data: [{ id: 'kid', name: 'Kid', avatar: '', color: '' }], error: null })
    supabaseDouble.tables.set('star_stats', { data: SERVER_STATS, error: null })
    // The ledger fails its first load: settling now would hand back stars already spent.
    supabaseDouble.tables.set('star_spend', { data: null, error: { message: 'offline' } })
    const { result } = renderHook(() => useStars(), { wrapper })
    await waitFor(() => expect(result.current.totalStarsEarned).toBe(40))
    expect(result.current.walletBalance('kid')).toBe(0)

    supabaseDouble.tables.set('star_spend', {
      data: [{ id: 's1', family_id: 'fam-session', kind: 'CARE', ref_id: 'feed', cost: 30, date: '2026-07-01', child_id: null }],
      error: null,
    })
    act(() => supabaseDouble.realtime.find((sub) => sub.filter.table === 'star_spend')?.cb())
    await waitFor(() => expect(result.current.walletBalance('kid')).toBe(10))
    await waitFor(() => {
      const upsert = supabaseDouble.calls.filter((c) => c.table === 'star_stats' && c.op === 'upsert').at(-1)
      expect(upsert?.args[0]).toMatchObject({ bonus_by_date: { 'wallet-credits': { kid: 10 }, 'wallets-settled': {} } })
    })
  })
})
