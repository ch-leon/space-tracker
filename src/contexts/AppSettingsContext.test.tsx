import type { ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthValue } from './AuthContext'
import { AppSettingsProvider, useAppSettings } from './AppSettingsContext'
import { dowOf } from '../lib/date'
import { stopSpeaking } from '../lib/speech'

vi.mock('../lib/speech', () => ({ speak: vi.fn(() => false), stopSpeaking: vi.fn(), speechAvailable: vi.fn(() => false) }))

type DbResult = { data: unknown; error: { message: string } | null }
type DbCall = { table: string; op: string; args: unknown[] }
type RealtimeSub = {
  filter: { table?: string; filter?: string }
  cb: () => void
}

const pinDelay = vi.hoisted(() => ({
  gate: null as Promise<void> | null,
}))

vi.mock('../lib/pin', async () => {
  const actual = await vi.importActual<typeof import('../lib/pin')>('../lib/pin')
  return {
    hashPin: (pin: string, salt?: string) => {
      const run = () => actual.hashPin(pin, salt)
      return pinDelay.gate ? pinDelay.gate.then(run) : run()
    },
    verifyPin: actual.verifyPin,
  }
})

const supabaseDouble = vi.hoisted(() => {
  const calls: DbCall[] = []
  const tables = new Map<string, DbResult>()
  const realtime: RealtimeSub[] = []
  const removeChannel = vi.fn()
  const subscribe = vi.fn()
  const channel = vi.fn()
  let channelName: string | null = null
  let holdReads = false
  let upsertsToHold = 0
  let insertsToHold = 0
  let upsertError: { message: string } | null = null
  const pendingReads: Array<() => void> = []
  const pendingUpserts: Array<() => void> = []
  const pendingInserts: Array<() => void> = []
  const finishedUpserts: unknown[] = []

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
    const result = () => tables.get(table) ?? { data: null, error: null }
    let op = ''
    let upsertPayload: unknown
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
        op = 'insert'
        calls.push({ table, op: 'insert', args })
        return builder
      },
      update(...args: unknown[]) {
        calls.push({ table, op: 'update', args })
        return builder
      },
      upsert(...args: unknown[]) {
        op = 'upsert'
        upsertPayload = args[0]
        calls.push({ table, op: 'upsert', args })
        return builder
      },
      delete(...args: unknown[]) {
        calls.push({ table, op: 'delete', args })
        return builder
      },
      maybeSingle() {
        calls.push({ table, op: 'maybeSingle', args: [] })
        if (holdReads) {
          return new Promise<DbResult>((resolve) => {
            pendingReads.push(() => resolve(result()))
          })
        }
        return Promise.resolve(result())
      },
      then(onFulfilled?: (value: DbResult) => unknown, onRejected?: (reason: unknown) => unknown) {
        const payload = upsertPayload
        const finish = () => {
          if (op === 'upsert') {
            finishedUpserts.push(payload)
            if (upsertError) return { data: null, error: upsertError }
          }
          return result()
        }
        if (op === 'insert' && insertsToHold > 0) {
          insertsToHold -= 1
          return new Promise<DbResult>((resolve) => {
            pendingInserts.push(() => resolve(result()))
          }).then(onFulfilled, onRejected)
        }
        if (op === 'upsert' && upsertsToHold > 0) {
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
    holdReads() {
      holdReads = true
    },
    releaseReads() {
      holdReads = false
      const queued = pendingReads.splice(0)
      for (const resume of queued) resume()
    },
    releaseReadAt(index: number) {
      const [resume] = pendingReads.splice(index, 1)
      resume?.()
    },
    holdNextInsert() {
      insertsToHold += 1
    },
    releaseInserts() {
      const queued = pendingInserts.splice(0)
      for (const resume of queued) resume()
    },
    holdNextUpsert() {
      upsertsToHold += 1
    },
    failUpserts(message: string) {
      upsertError = { message }
    },
    clearUpsertError() {
      upsertError = null
    },
    finishedUpserts,
    releaseUpserts() {
      const queued = pendingUpserts.splice(0)
      for (const resume of queued) resume()
    },
    reset() {
      calls.length = 0
      tables.clear()
      realtime.length = 0
      channelName = null
      holdReads = false
      upsertsToHold = 0
      insertsToHold = 0
      upsertError = null
      pendingReads.length = 0
      pendingUpserts.length = 0
      pendingInserts.length = 0
      finishedUpserts.length = 0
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

const wrapper = ({ children }: { children: ReactNode }) => <AppSettingsProvider>{children}</AppSettingsProvider>
const setup = () => renderHook(() => useAppSettings(), { wrapper })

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
      <AppSettingsProvider>{children}</AppSettingsProvider>
    </AuthContext.Provider>
  )
}

/** This browser already ran the one-shot Cafe default, so a saved list is left as stored. */
function markCafeAlreadyDefaulted() {
  localStorage.setItem('st_cafe_defaulted', '1')
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(stopSpeaking).mockClear()
  pinDelay.gate = null
  supabaseDouble.reset()
})

describe('AppSettingsContext', () => {
  it('defaults selected day to the real today', () => {
    const { result } = setup()
    expect(result.current.selectedDay).toBe(dowOf())
  })

  it('toggles mini-apps but refuses to disable the last one', () => {
    const { result } = setup()
    expect(result.current.enabledMiniApps).toContain('quests')
    act(() => result.current.toggleMiniApp('focus'))
    act(() => result.current.toggleMiniApp('days'))
    act(() => result.current.toggleMiniApp('creature'))
    act(() => result.current.toggleMiniApp('cafe'))
    act(() => result.current.toggleMiniApp('read'))
    act(() => result.current.toggleMiniApp('spell'))
    expect(result.current.enabledMiniApps).toEqual(['quests'])
    act(() => result.current.toggleMiniApp('quests')) // last one — refused
    expect(result.current.enabledMiniApps).toEqual(['quests'])
    act(() => result.current.toggleMiniApp('focus')) // re-enable keeps canonical order
    expect(result.current.enabledMiniApps).toEqual(['quests', 'focus'])
  })

  it('adopts a PIN on first entry, then validates it', async () => {
    const { result } = setup()
    expect(result.current.hasPin).toBe(false)
    let ok = false
    await act(async () => {
      ok = await Promise.resolve(result.current.enterParentMode('1234'))
    })
    expect(ok).toBe(true)
    expect(result.current.parentMode).toBe(true)
    expect(result.current.hasPin).toBe(true)

    act(() => result.current.exitParentMode())
    expect(result.current.parentMode).toBe(false)

    let wrong = true
    await act(async () => {
      wrong = await Promise.resolve(result.current.enterParentMode('0000'))
    })
    expect(wrong).toBe(false)
    expect(result.current.parentMode).toBe(false)

    await act(async () => {
      await Promise.resolve(result.current.enterParentMode('1234'))
    })
    expect(result.current.parentMode).toBe(true)
  })

  it('muting cuts any speech in flight; unmuting does not', () => {
    const { result } = setup()
    expect(stopSpeaking).not.toHaveBeenCalled()
    act(() => result.current.setSoundEnabled(false))
    expect(stopSpeaking).toHaveBeenCalledTimes(1)
    act(() => result.current.setSoundEnabled(true))
    expect(stopSpeaking).toHaveBeenCalledTimes(1)
  })

  it('persists the Days sticker season and defaults to auto', () => {
    const { result } = setup()
    expect(result.current.stickerSeason).toBe('auto')
    act(() => result.current.setStickerSeason('space'))
    expect(result.current.stickerSeason).toBe('space')
    expect(JSON.parse(localStorage.getItem('st_sticker_season')!)).toBe('space')
  })

  it('reflects sound toggle', () => {
    const { result } = setup()
    act(() => result.current.setSoundEnabled(false))
    expect(result.current.soundEnabled).toBe(false)
  })

  it('without a Supabase session, sound and the parent PIN stay in localStorage', async () => {
    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedOutAuth) })
    act(() => result.current.setSoundEnabled(false))
    expect(JSON.parse(localStorage.getItem('st_sound')!)).toBe(false)
    expect(result.current.soundEnabled).toBe(false)

    let adopted = false
    await act(async () => {
      adopted = await Promise.resolve(result.current.enterParentMode('1234'))
    })
    expect(adopted).toBe(true)
    expect(localStorage.getItem('st_parent_pin')).not.toBeNull()
    expect(supabaseDouble.channel).not.toHaveBeenCalled()
    expect(supabaseDouble.from).not.toHaveBeenCalled()
  })

  it('with a Supabase session, app settings load from Supabase and subscribe to Realtime', async () => {
    markCafeAlreadyDefaulted()
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: false,
        enabled_mini_apps: ['quests', 'days'],
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })

    const { result, unmount } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })

    await waitFor(() => {
      expect(result.current.soundEnabled).toBe(false)
    })
    expect(result.current.enabledMiniApps).toEqual(['quests', 'days'])
    expect(result.current.hasPin).toBe(false)
    expect(localStorage.getItem('st_sound')).toBeNull()
    expect(supabaseDouble.channel).toHaveBeenCalledWith('settings-fam-session')
    expect(supabaseDouble.channelName()).toBe('settings-fam-session')
    expect(supabaseDouble.realtime.map((sub) => sub.filter.table)).toEqual(['app_settings'])
    expect(supabaseDouble.realtime[0]?.filter.filter).toBe('family_id=eq.fam-session')
    expect(supabaseDouble.subscribe).toHaveBeenCalledTimes(1)

    const reads = () => supabaseDouble.calls.filter((call) => call.table === 'app_settings' && call.op === 'maybeSingle').length
    const beforeReload = reads()
    act(() => {
      supabaseDouble.realtime[0]?.cb()
    })
    await waitFor(() => expect(reads()).toBeGreaterThan(beforeReload))

    act(() => result.current.setSoundEnabled(true))
    await waitFor(() => {
      expect(supabaseDouble.calls.some((call) => call.table === 'app_settings' && call.op === 'upsert')).toBe(true)
    })
    const upsert = supabaseDouble.calls.find((call) => call.table === 'app_settings' && call.op === 'upsert')
    expect(upsert?.args[0]).toMatchObject({
      family_id: 'fam-session',
      sound_enabled: true,
      enabled_mini_apps: ['quests', 'days'],
    })
    expect(localStorage.getItem('st_sound')).toBeNull()

    unmount()
    expect(supabaseDouble.removeChannel).toHaveBeenCalledTimes(1)
  })

  it('with a Supabase session, cafe and read stay enabled when the row includes them', async () => {
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: false,
        enabled_mini_apps: ['quests', 'focus', 'days', 'creature', 'cafe', 'read'],
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })

    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })

    await waitFor(() => {
      expect(result.current.soundEnabled).toBe(false)
    })
    expect(result.current.enabledMiniApps).toEqual([
      'quests',
      'focus',
      'days',
      'creature',
      'cafe',
      'read',
    ])
    expect(localStorage.getItem('st_mini_apps')).toBeNull()
  })

  it('submitting before the initial Supabase load does not overwrite the stored PIN or mini-apps', async () => {
    supabaseDouble.holdReads()
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: false,
        enabled_mini_apps: ['quests', 'cafe', 'read'],
        parent_pin_hash: 'stored-hash',
        parent_pin_salt: 'stored-salt',
      },
      error: null,
    })

    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    expect(result.current.settingsLoading).toBe(true)

    let adopted = true
    await act(async () => {
      adopted = await Promise.resolve(result.current.enterParentMode('9999'))
    })
    expect(adopted).toBe(false)
    expect(supabaseDouble.calls.some((call) => call.op === 'upsert')).toBe(false)

    supabaseDouble.releaseReads()
    await waitFor(() => expect(result.current.settingsLoading).toBe(false))
    expect(result.current.hasPin).toBe(true)
    expect(result.current.enabledMiniApps).toEqual(['quests', 'cafe', 'read'])
    expect(supabaseDouble.calls.some((call) => call.op === 'upsert')).toBe(false)
  })

  it('keeps PIN writes blocked when the initial settings load fails', async () => {
    supabaseDouble.tables.set('app_settings', { data: null, error: { message: 'boom' } })
    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(supabaseDouble.calls.some((call) => call.op === 'maybeSingle')).toBe(true))

    let adopted = true
    await act(async () => {
      adopted = await Promise.resolve(result.current.enterParentMode('1234'))
    })
    expect(adopted).toBe(false)
    expect(result.current.settingsLoading).toBe(true)
    expect(result.current.hasPin).toBe(false)
    expect(supabaseDouble.calls.some((call) => call.op === 'upsert')).toBe(false)
  })

  it('keeps sound and mini-apps when they change while a new PIN is still saving', async () => {
    markCafeAlreadyDefaulted()
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: ['quests', 'focus'],
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })
    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(result.current.enabledMiniApps).toEqual(['quests', 'focus']))

    let releaseHash!: () => void
    pinDelay.gate = new Promise<void>((resolve) => {
      releaseHash = resolve
    })
    let entered!: Promise<boolean>
    act(() => {
      entered = Promise.resolve(result.current.enterParentMode('1234'))
    })
    await act(async () => {
      await Promise.resolve()
    })

    act(() => {
      result.current.setSoundEnabled(false)
      result.current.toggleMiniApp('focus')
    })
    releaseHash()
    await act(async () => {
      expect(await entered).toBe(true)
    })

    const pinWrite = supabaseDouble.calls.find((call) => {
      if (call.op !== 'upsert') return false
      const row = call.args[0] as { parent_pin_hash?: string | null }
      return Boolean(row.parent_pin_hash)
    })
    expect(pinWrite?.args[0]).toMatchObject({
      sound_enabled: false,
      enabled_mini_apps: ['quests'],
    })
  })

  it('does not upsert a null PIN when sound or mini-apps change before the initial load', async () => {
    markCafeAlreadyDefaulted()
    supabaseDouble.holdReads()
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: ['quests', 'focus'],
        parent_pin_hash: 'stored-hash',
        parent_pin_salt: 'stored-salt',
      },
      error: null,
    })
    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    act(() => {
      result.current.setSoundEnabled(false)
      result.current.toggleMiniApp('focus')
    })
    expect(supabaseDouble.calls.some((call) => call.op === 'upsert')).toBe(false)

    supabaseDouble.releaseReads()
    await waitFor(() => expect(result.current.settingsLoading).toBe(false))
    expect(result.current.hasPin).toBe(true)
    expect(result.current.soundEnabled).toBe(false)
    expect(result.current.enabledMiniApps).toEqual(['quests'])
    await waitFor(() => {
      const upserts = supabaseDouble.calls.filter((call) => call.op === 'upsert')
      expect(upserts.length).toBeGreaterThan(0)
      expect(upserts.every((call) => (call.args[0] as { parent_pin_hash?: string | null }).parent_pin_hash === 'stored-hash')).toBe(true)
    })
    const merged = supabaseDouble.calls.find((call) => call.op === 'upsert')
    expect(merged?.args[0]).toMatchObject({
      sound_enabled: false,
      enabled_mini_apps: ['quests'],
      parent_pin_hash: 'stored-hash',
      parent_pin_salt: 'stored-salt',
    })
  })

  it('does not let a slow sound write finish after the PIN upsert with a null hash', async () => {
    markCafeAlreadyDefaulted()
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: ['quests'],
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })
    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(result.current.settingsLoading).toBe(false))

    supabaseDouble.holdNextUpsert()
    act(() => {
      result.current.setSoundEnabled(false)
    })
    await waitFor(() => expect(supabaseDouble.calls.some((call) => call.op === 'upsert')).toBe(true))

    let entered!: Promise<boolean>
    act(() => {
      entered = Promise.resolve(result.current.enterParentMode('1234'))
    })
    await act(async () => {
      await Promise.resolve()
    })
    supabaseDouble.releaseUpserts()
    await act(async () => {
      expect(await entered).toBe(true)
    })

    const hashes = supabaseDouble.finishedUpserts.map(
      (row) => (row as { parent_pin_hash?: string | null }).parent_pin_hash ?? null,
    )
    const pinAt = hashes.findIndex((hash) => Boolean(hash))
    expect(pinAt).toBeGreaterThanOrEqual(0)
    expect(hashes.slice(pinAt).every((hash) => Boolean(hash))).toBe(true)
  })

  it('a late settings reload does not clobber a newer local edit', async () => {
    markCafeAlreadyDefaulted()
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: ['quests'],
        parent_pin_hash: 'stored-hash',
        parent_pin_salt: 'stored-salt',
      },
      error: null,
    })
    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(result.current.settingsLoading).toBe(false))

    supabaseDouble.holdReads()
    const refresh = supabaseDouble.realtime.find((sub) => sub.filter.table === 'app_settings')?.cb
    expect(refresh).toBeTypeOf('function')
    act(() => {
      refresh?.()
    })
    act(() => {
      result.current.setSoundEnabled(false)
    })
    supabaseDouble.releaseReads()
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(result.current.soundEnabled).toBe(false)
    expect(result.current.hasPin).toBe(true)
  })

  it('ignores a slower overlapping initial load after a faster one saved a PIN', async () => {
    markCafeAlreadyDefaulted()
    supabaseDouble.holdReads()
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: ['quests', 'focus'],
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })
    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(supabaseDouble.calls.filter((call) => call.op === 'maybeSingle')).toHaveLength(1))
    act(() => {
      result.current.setSoundEnabled(false)
    })
    const refresh = supabaseDouble.realtime.find((sub) => sub.filter.table === 'app_settings')?.cb
    expect(refresh).toBeTypeOf('function')
    act(() => {
      refresh?.()
    })
    await waitFor(() => expect(supabaseDouble.calls.filter((call) => call.op === 'maybeSingle')).toHaveLength(2))

    supabaseDouble.releaseReadAt(1)
    await waitFor(() => expect(result.current.settingsLoading).toBe(false))
    expect(result.current.soundEnabled).toBe(false)

    let entered = false
    await act(async () => {
      entered = await Promise.resolve(result.current.enterParentMode('1234'))
    })
    expect(entered).toBe(true)
    expect(result.current.hasPin).toBe(true)

    supabaseDouble.releaseReadAt(0)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
    expect(result.current.soundEnabled).toBe(false)
    expect(result.current.hasPin).toBe(true)
    const hashes = supabaseDouble.finishedUpserts.map(
      (row) => (row as { parent_pin_hash?: string | null }).parent_pin_hash ?? null,
    )
    const pinAt = hashes.findIndex((hash) => Boolean(hash))
    expect(pinAt).toBeGreaterThanOrEqual(0)
    expect(hashes.slice(pinAt).every((hash) => Boolean(hash))).toBe(true)
  })

  it('keeps a sound change made while the first settings insert is in flight', async () => {
    supabaseDouble.holdNextInsert()
    supabaseDouble.tables.set('app_settings', { data: null, error: null })
    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(supabaseDouble.calls.some((call) => call.op === 'insert')).toBe(true))

    act(() => {
      result.current.setSoundEnabled(false)
      result.current.toggleMiniApp('focus')
    })
    expect(result.current.soundEnabled).toBe(false)
    supabaseDouble.releaseInserts()
    await waitFor(() => expect(result.current.settingsLoading).toBe(false))
    expect(result.current.soundEnabled).toBe(false)
    expect(result.current.enabledMiniApps).not.toContain('focus')
    await waitFor(() => {
      const upsert = supabaseDouble.calls.find((call) => call.op === 'upsert')
      expect(upsert?.args[0]).toMatchObject({
        sound_enabled: false,
        enabled_mini_apps: expect.not.arrayContaining(['focus']),
      })
    })
  })
})

const FULL_MINI_APPS = ['quests', 'focus', 'days', 'creature', 'cafe', 'read', 'spell']
const PRE_CAFE_MINI_APPS = ['quests', 'focus', 'days', 'creature']

describe('cafe one-shot default', () => {
  it('adds cafe once to a saved mini-app list that predates cafe', () => {
    localStorage.setItem('st_mini_apps', JSON.stringify(PRE_CAFE_MINI_APPS))

    const first = setup()
    expect(first.result.current.enabledMiniApps).toEqual([...PRE_CAFE_MINI_APPS, 'cafe'])
    expect(localStorage.getItem('st_cafe_defaulted')).toBe('1')
    expect(JSON.parse(localStorage.getItem('st_mini_apps')!)).toEqual([...PRE_CAFE_MINI_APPS, 'cafe'])
    first.unmount()

    const second = setup()
    expect(second.result.current.enabledMiniApps).toEqual([...PRE_CAFE_MINI_APPS, 'cafe'])
    expect(JSON.parse(localStorage.getItem('st_mini_apps')!).filter((id: string) => id === 'cafe')).toHaveLength(1)
  })

  it('does not turn cafe back on after a parent disables it', () => {
    localStorage.setItem('st_mini_apps', JSON.stringify(PRE_CAFE_MINI_APPS))
    const first = setup()
    expect(first.result.current.enabledMiniApps).toContain('cafe')

    act(() => first.result.current.toggleMiniApp('cafe'))
    expect(first.result.current.enabledMiniApps).toEqual(PRE_CAFE_MINI_APPS)
    first.unmount()

    const second = setup()
    expect(second.result.current.enabledMiniApps).toEqual(PRE_CAFE_MINI_APPS)
    expect(second.result.current.enabledMiniApps).not.toContain('cafe')
    expect(localStorage.getItem('st_cafe_defaulted')).toBe('1')
  })

  it('keeps a fresh install on the full default list and sets the flag', () => {
    const { result } = setup()
    expect(result.current.enabledMiniApps).toEqual(FULL_MINI_APPS)
    expect(localStorage.getItem('st_cafe_defaulted')).toBe('1')
    expect(JSON.parse(localStorage.getItem('st_mini_apps')!)).toEqual(FULL_MINI_APPS)
  })

  it('adds cafe once to a signed-in mini-app list that predates cafe', async () => {
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: PRE_CAFE_MINI_APPS,
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })

    const first = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(first.result.current.settingsLoading).toBe(false))
    expect(first.result.current.enabledMiniApps).toEqual([...PRE_CAFE_MINI_APPS, 'cafe'])
    await waitFor(() => {
      const upserts = supabaseDouble.calls.filter((call) => call.op === 'upsert')
      expect(upserts).toHaveLength(1)
      expect(upserts[0]?.args[0]).toMatchObject({
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: [...PRE_CAFE_MINI_APPS, 'cafe'],
      })
      expect(localStorage.getItem('st_cafe_defaulted')).toBe('1')
    })

    act(() => first.result.current.toggleMiniApp('cafe'))
    expect(first.result.current.enabledMiniApps).toEqual(PRE_CAFE_MINI_APPS)
    first.unmount()

    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: PRE_CAFE_MINI_APPS,
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })
    const second = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(second.result.current.settingsLoading).toBe(false))
    expect(second.result.current.enabledMiniApps).toEqual(PRE_CAFE_MINI_APPS)
    const addedCafe = supabaseDouble.calls.filter((call) => {
      if (call.op !== 'upsert') return false
      const apps = (call.args[0] as { enabled_mini_apps?: string[] }).enabled_mini_apps ?? []
      return apps.includes('cafe')
    })
    expect(addedCafe).toHaveLength(1)
  })

  it('leaves a signed-in list without cafe alone once the flag is set', async () => {
    markCafeAlreadyDefaulted()
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: ['quests', 'days'],
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })

    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(result.current.settingsLoading).toBe(false))
    expect(result.current.enabledMiniApps).toEqual(['quests', 'days'])
    expect(supabaseDouble.calls.some((call) => call.op === 'upsert')).toBe(false)
  })

  it('sets the cafe flag on a fresh signed-in install without an extra write', async () => {
    supabaseDouble.tables.set('app_settings', { data: null, error: null })
    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(result.current.settingsLoading).toBe(false))
    expect(result.current.enabledMiniApps).toEqual(FULL_MINI_APPS)
    expect(localStorage.getItem('st_cafe_defaulted')).toBe('1')
    const insert = supabaseDouble.calls.find((call) => call.op === 'insert')
    expect(insert?.args[0]).toMatchObject({ enabled_mini_apps: FULL_MINI_APPS })
    expect(supabaseDouble.calls.some((call) => call.op === 'upsert')).toBe(false)
  })

  it('lets a parent toggle during the initial load win over the cafe default', async () => {
    supabaseDouble.holdReads()
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: PRE_CAFE_MINI_APPS,
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })

    const { result } = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    expect(result.current.settingsLoading).toBe(true)
    act(() => result.current.toggleMiniApp('cafe'))
    supabaseDouble.releaseReads()

    await waitFor(() => expect(result.current.settingsLoading).toBe(false))
    expect(result.current.enabledMiniApps).toEqual(PRE_CAFE_MINI_APPS)
    await waitFor(() => {
      const upserts = supabaseDouble.calls.filter((call) => call.op === 'upsert')
      expect(upserts.length).toBeGreaterThan(0)
      expect(upserts.every((call) => {
        const apps = (call.args[0] as { enabled_mini_apps?: string[] }).enabled_mini_apps ?? []
        return !apps.includes('cafe')
      })).toBe(true)
      expect(localStorage.getItem('st_cafe_defaulted')).toBe('1')
    })
  })

  it('adds cafe for a signed-in family after auth starts unresolved', async () => {
    let auth: AuthValue = {
      mode: 'supabase',
      status: 'loading',
      family: null,
      session: null,
      signInWithMagicLink: async () => ({ error: null }),
      signOut: async () => {},
    }
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthContext.Provider value={auth}>
        <AppSettingsProvider>{children}</AppSettingsProvider>
      </AuthContext.Provider>
    )
    const hook = renderHook(() => useAppSettings(), { wrapper })
    expect(hook.result.current.settingsLoading).toBe(false)
    expect(localStorage.getItem('st_cafe_defaulted')).toBeNull()

    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: PRE_CAFE_MINI_APPS,
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })
    auth = signedInAuth
    hook.rerender()

    await waitFor(() => expect(hook.result.current.settingsLoading).toBe(false))
    expect(hook.result.current.enabledMiniApps).toEqual([...PRE_CAFE_MINI_APPS, 'cafe'])
    await waitFor(() => {
      const upserts = supabaseDouble.calls.filter((call) => call.op === 'upsert')
      expect(upserts).toHaveLength(1)
      expect(upserts[0]?.args[0]).toMatchObject({
        enabled_mini_apps: [...PRE_CAFE_MINI_APPS, 'cafe'],
      })
      expect(localStorage.getItem('st_cafe_defaulted')).toBe('1')
    })
  })

  it('does not let a saved pre-cafe list set the flag while auth is still loading', async () => {
    localStorage.setItem('st_mini_apps', JSON.stringify(PRE_CAFE_MINI_APPS))
    let auth: AuthValue = {
      mode: 'supabase',
      status: 'loading',
      family: null,
      session: null,
      signInWithMagicLink: async () => ({ error: null }),
      signOut: async () => {},
    }
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthContext.Provider value={auth}>
        <AppSettingsProvider>{children}</AppSettingsProvider>
      </AuthContext.Provider>
    )
    const hook = renderHook(() => useAppSettings(), { wrapper })
    expect(localStorage.getItem('st_cafe_defaulted')).toBeNull()
    expect(JSON.parse(localStorage.getItem('st_mini_apps')!)).toEqual(PRE_CAFE_MINI_APPS)

    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: PRE_CAFE_MINI_APPS,
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })
    auth = signedInAuth
    hook.rerender()

    await waitFor(() => expect(hook.result.current.enabledMiniApps).toEqual([...PRE_CAFE_MINI_APPS, 'cafe']))
    await waitFor(() => expect(localStorage.getItem('st_cafe_defaulted')).toBe('1'))
    const upserts = supabaseDouble.calls.filter((call) => call.op === 'upsert')
    expect(upserts).toHaveLength(1)
    expect(upserts[0]?.args[0]).toMatchObject({
      enabled_mini_apps: [...PRE_CAFE_MINI_APPS, 'cafe'],
    })
  })

  it('retries the signed-in cafe default when the upsert fails', async () => {
    supabaseDouble.failUpserts('boom')
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: PRE_CAFE_MINI_APPS,
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })

    const first = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(first.result.current.settingsLoading).toBe(false))
    await waitFor(() => expect(supabaseDouble.calls.some((call) => call.op === 'upsert')).toBe(true))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(localStorage.getItem('st_cafe_defaulted')).toBeNull()
    expect(first.result.current.enabledMiniApps).toContain('cafe')
    first.unmount()

    supabaseDouble.clearUpsertError()
    const second = renderHook(() => useAppSettings(), { wrapper: withAuth(signedInAuth) })
    await waitFor(() => expect(second.result.current.settingsLoading).toBe(false))
    expect(second.result.current.enabledMiniApps).toEqual([...PRE_CAFE_MINI_APPS, 'cafe'])
    await waitFor(() => expect(localStorage.getItem('st_cafe_defaulted')).toBe('1'))
    const cafeUpserts = supabaseDouble.calls.filter((call) => {
      if (call.op !== 'upsert') return false
      const apps = (call.args[0] as { enabled_mini_apps?: string[] }).enabled_mini_apps ?? []
      return apps.includes('cafe')
    })
    expect(cafeUpserts.length).toBeGreaterThanOrEqual(2)
  })

  it('does not set the cafe flag on the signed-out login screen, then adds cafe after sign-in', async () => {
    let auth: AuthValue = {
      mode: 'supabase',
      status: 'loading',
      family: null,
      session: null,
      signInWithMagicLink: async () => ({ error: null }),
      signOut: async () => {},
    }
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthContext.Provider value={auth}>
        <AppSettingsProvider>{children}</AppSettingsProvider>
      </AuthContext.Provider>
    )
    const hook = renderHook(() => useAppSettings(), { wrapper })
    expect(localStorage.getItem('st_cafe_defaulted')).toBeNull()

    auth = signedOutAuth
    hook.rerender()
    expect(localStorage.getItem('st_cafe_defaulted')).toBeNull()
    expect(hook.result.current.enabledMiniApps).toContain('cafe')

    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: PRE_CAFE_MINI_APPS,
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })
    auth = signedInAuth
    hook.rerender()

    await waitFor(() => expect(hook.result.current.enabledMiniApps).toEqual([...PRE_CAFE_MINI_APPS, 'cafe']))
    await waitFor(() => {
      const upserts = supabaseDouble.calls.filter((call) => call.op === 'upsert')
      expect(upserts).toHaveLength(1)
      expect(upserts[0]?.args[0]).toMatchObject({
        enabled_mini_apps: [...PRE_CAFE_MINI_APPS, 'cafe'],
      })
      expect(localStorage.getItem('st_cafe_defaulted')).toBe('1')
    })
  })

  it('does not set the cafe flag when family lookup fails, then adds cafe when it succeeds', async () => {
    localStorage.setItem('st_mini_apps', JSON.stringify(PRE_CAFE_MINI_APPS))
    let auth: AuthValue = {
      mode: 'supabase',
      status: 'loading',
      family: null,
      session: { user: { id: 'user-session' } } as AuthValue['session'],
      signInWithMagicLink: async () => ({ error: null }),
      signOut: async () => {},
    }
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthContext.Provider value={auth}>
        <AppSettingsProvider>{children}</AppSettingsProvider>
      </AuthContext.Provider>
    )
    const hook = renderHook(() => useAppSettings(), { wrapper })

    auth = {
      ...auth,
      status: 'ready',
      family: null,
    }
    hook.rerender()
    expect(localStorage.getItem('st_cafe_defaulted')).toBeNull()
    expect(JSON.parse(localStorage.getItem('st_mini_apps')!)).toEqual(PRE_CAFE_MINI_APPS)

    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: PRE_CAFE_MINI_APPS,
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })
    auth = signedInAuth
    hook.rerender()

    await waitFor(() => expect(hook.result.current.enabledMiniApps).toEqual([...PRE_CAFE_MINI_APPS, 'cafe']))
    await waitFor(() => {
      const upserts = supabaseDouble.calls.filter((call) => call.op === 'upsert')
      expect(upserts).toHaveLength(1)
      expect(upserts[0]?.args[0]).toMatchObject({
        enabled_mini_apps: [...PRE_CAFE_MINI_APPS, 'cafe'],
      })
      expect(localStorage.getItem('st_cafe_defaulted')).toBe('1')
    })
  })
})

describe('spell default', () => {
  it('is on for a fresh install and is not one-shot onto a saved list', () => {
    const fresh = setup()
    expect(fresh.result.current.enabledMiniApps).toContain('spell')
    fresh.unmount()

    localStorage.clear()
    localStorage.setItem('st_cafe_defaulted', '1')
    localStorage.setItem('st_mini_apps', JSON.stringify(['quests', 'focus', 'days', 'creature', 'cafe', 'read']))
    const saved = setup()
    expect(saved.result.current.enabledMiniApps).toEqual(['quests', 'focus', 'days', 'creature', 'cafe', 'read'])
    expect(localStorage.getItem('st_spell_defaulted')).toBeNull()
  })

  it('does not ride along when cafe is one-shot onto an older list', () => {
    localStorage.setItem('st_mini_apps', JSON.stringify(['quests', 'focus', 'days', 'creature']))
    const { result } = setup()
    expect(result.current.enabledMiniApps).toContain('cafe')
    expect(result.current.enabledMiniApps).not.toContain('spell')
    expect(result.current.enabledMiniApps).not.toContain('read')
  })

  it('lets a parent toggle spell off and back on', () => {
    const { result } = setup()
    act(() => result.current.toggleMiniApp('spell'))
    expect(result.current.enabledMiniApps).not.toContain('spell')
    act(() => result.current.toggleMiniApp('spell'))
    expect(result.current.enabledMiniApps).toEqual([
      'quests',
      'focus',
      'days',
      'creature',
      'cafe',
      'read',
      'spell',
    ])
  })
})
