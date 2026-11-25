/* eslint-disable react-refresh/only-export-components -- context module exports a provider + hook by design */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { DayOfWeek, MiniAppId, StickerSeason } from '../types'
import { usePersistentState } from '../lib/storage'
import { dowOf } from '../lib/date'
import { hashStr } from '../lib/hash'
import { CBSound } from '../lib/audio'
import { stopSpeaking } from '../lib/speech'
import { AuthContext } from './AuthContext'
import { requireSupabase } from '../lib/supabase'
import { hashPin, verifyPin } from '../lib/pin'
import { isMiniAppId } from '../lib/db/mappers'

interface AppSettingsValue {
  selectedDay: DayOfWeek
  setSelectedDay: (d: DayOfWeek) => void
  /** null = "everyone". */
  filterChild: string | null
  setFilterChild: (id: string | null) => void
  soundEnabled: boolean
  setSoundEnabled: (on: boolean) => void
  stickerSeason: StickerSeason
  setStickerSeason: (s: StickerSeason) => void
  enabledMiniApps: MiniAppId[]
  /** Toggle a mini-app; refuses to disable the last enabled one. */
  toggleMiniApp: (id: MiniAppId) => void
  parentMode: boolean
  hasPin: boolean
  /** True until the signed-in settings row has loaded. Local mode is never loading. */
  settingsLoading: boolean
  /**
   * Enter parent mode. First call with no PIN set adopts `pin`.
   * Returns success synchronously for local mode; for Supabase the Promise resolves
   * when the salted hash is verified/stored (ParentModeControl awaits).
   */
  enterParentMode: (pin: string) => boolean | Promise<boolean>
  exitParentMode: () => void
}

// `spell` joins the default for new installs only. Unlike cafe, do not one-shot it onto saved lists.
const ALL_MINI_APPS: MiniAppId[] = ['quests', 'focus', 'days', 'creature', 'cafe', 'read', 'spell']

/** One-shot. Presence means this browser already defaulted Cafe on, so a later Off sticks. */
const CAFE_DEFAULTED_KEY = 'st_cafe_defaulted'

const AppSettingsContext = createContext<AppSettingsValue | null>(null)

function readCafeDefaulted(): boolean {
  try {
    return localStorage.getItem(CAFE_DEFAULTED_KEY) != null
  } catch {
    return false
  }
}

function markCafeDefaulted(): void {
  try {
    localStorage.setItem(CAFE_DEFAULTED_KEY, '1')
  } catch {
    // storage unavailable — a later load can retry
  }
}

/** Insert cafe in the canonical mini-app order. Does not touch any other id. */
function withCafe(apps: MiniAppId[]): MiniAppId[] {
  if (apps.includes('cafe')) return apps
  return ALL_MINI_APPS.filter((id) => apps.includes(id) || id === 'cafe')
}

/** Does not set the flag. Callers mark it only once they commit the result. */
function defaultCafeOnce(apps: MiniAppId[]): { apps: MiniAppId[]; added: boolean } {
  if (readCafeDefaulted() || apps.includes('cafe')) return { apps, added: false }
  return { apps: withCafe(apps), added: true }
}

/**
 * Existing installs saved `st_mini_apps` before Cafe existed. Add it once.
 * Fresh installs have no saved list; the default already includes cafe.
 * Must run before `usePersistentState` reads the key.
 */
function migrateSavedMiniAppsForCafe(): void {
  if (readCafeDefaulted()) return
  let raw: string | null
  try {
    raw = localStorage.getItem('st_mini_apps')
  } catch {
    return
  }
  if (raw == null) {
    markCafeDefaulted()
    return
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      markCafeDefaulted()
      return
    }
    const apps = parsed.filter((item): item is MiniAppId => typeof item === 'string' && isMiniAppId(item))
    const { apps: next, added } = defaultCafeOnce(apps)
    if (added) localStorage.setItem('st_mini_apps', JSON.stringify(next))
    markCafeDefaulted()
  } catch {
    // corrupt or full — leave the flag unset so a later load can retry
  }
}

function sameMiniApps(a: MiniAppId[], b: MiniAppId[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i])
}

function readStoredMiniApps(): MiniAppId[] | null {
  try {
    const raw = localStorage.getItem('st_mini_apps')
    if (raw == null) return null
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return null
    return parsed.filter((item): item is MiniAppId => typeof item === 'string' && isMiniAppId(item))
  } catch {
    return null
  }
}

/**
 * `commitCafeDefault` is true only for a build with no Supabase auth. Whenever
 * Supabase is configured and there is no family yet (still loading, the login
 * screen, or a failed family lookup), this provider must not set
 * `st_cafe_defaulted`. That flag is committed by the signed-in settings write.
 */
function useLocalEnabledMiniApps(commitCafeDefault: boolean) {
  const [enabled, setEnabled] = usePersistentState<MiniAppId[]>('st_mini_apps', ALL_MINI_APPS)
  useEffect(() => {
    if (!commitCafeDefault) return
    migrateSavedMiniAppsForCafe()
    const stored = readStoredMiniApps()
    if (!stored) return
    setEnabled((prev) => (sameMiniApps(prev, stored) ? prev : stored))
  }, [commitCafeDefault, setEnabled])
  return [enabled, setEnabled] as const
}

function LocalAppSettingsProvider({
  children,
  commitCafeDefault,
}: {
  children: ReactNode
  commitCafeDefault: boolean
}) {
  const [soundEnabled, setSoundEnabled] = usePersistentState<boolean>('st_sound', true)
  const [stickerSeason, setStickerSeason] = usePersistentState<StickerSeason>('st_sticker_season', 'auto')
  const [enabledMiniApps, setEnabledMiniApps] = useLocalEnabledMiniApps(commitCafeDefault)
  const [pinHash, setPinHash] = usePersistentState<number | null>('st_parent_pin', null)
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() => dowOf())
  const [filterChild, setFilterChild] = useState<string | null>(null)
  const [parentMode, setParentMode] = useState(false)

  useEffect(() => {
    CBSound.enabled = soundEnabled
    // Speech is behind the same toggle: muting must also cut an utterance in flight.
    if (!soundEnabled) stopSpeaking()
  }, [soundEnabled])

  const toggleMiniApp = useCallback(
    (id: MiniAppId) => {
      setEnabledMiniApps((prev) => {
        if (prev.includes(id)) {
          if (prev.length <= 1) return prev
          return prev.filter((m) => m !== id)
        }
        return ALL_MINI_APPS.filter((m) => prev.includes(m) || m === id)
      })
    },
    [setEnabledMiniApps],
  )

  const enterParentMode = useCallback(
    (pin: string): boolean => {
      const h = hashStr(pin)
      if (pinHash == null) {
        setPinHash(h)
        setParentMode(true)
        return true
      }
      if (h === pinHash) {
        setParentMode(true)
        return true
      }
      return false
    },
    [pinHash, setPinHash],
  )

  const exitParentMode = useCallback(() => setParentMode(false), [])

  const value = useMemo<AppSettingsValue>(
    () => ({
      selectedDay,
      setSelectedDay,
      filterChild,
      setFilterChild,
      soundEnabled,
      setSoundEnabled,
      stickerSeason,
      setStickerSeason,
      enabledMiniApps,
      toggleMiniApp,
      parentMode,
      hasPin: pinHash != null,
      settingsLoading: false,
      enterParentMode,
      exitParentMode,
    }),
    [
      selectedDay,
      filterChild,
      soundEnabled,
      setSoundEnabled,
      stickerSeason,
      setStickerSeason,
      enabledMiniApps,
      toggleMiniApp,
      parentMode,
      pinHash,
      enterParentMode,
      exitParentMode,
    ],
  )

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>
}

type PendingSettingsEdits = { soundEnabled?: boolean; toggledMiniApps?: MiniAppId[] }

function readPending(ref: { current: PendingSettingsEdits | null }): PendingSettingsEdits | null {
  return ref.current
}

function applyMiniAppToggles(apps: MiniAppId[], toggles: MiniAppId[]): MiniAppId[] {
  let next = apps
  for (const id of toggles) {
    if (next.includes(id)) {
      if (next.length <= 1) continue
      next = next.filter((app) => app !== id)
    } else {
      next = ALL_MINI_APPS.filter((app) => next.includes(app) || app === id)
    }
  }
  return next
}

interface SettingsSnapshot {
  soundEnabled: boolean
  enabledMiniApps: MiniAppId[]
  pinHash: string | null
  pinSalt: string | null
}

function SupabaseAppSettingsProvider({ familyId, children }: { familyId: string; children: ReactNode }) {
  const client = requireSupabase()
  const [soundEnabled, setSoundEnabledState] = useState(true)
  const [stickerSeason, setStickerSeason] = usePersistentState<StickerSeason>('st_sticker_season', 'auto')
  const [enabledMiniApps, setEnabledMiniApps] = useState<MiniAppId[]>(ALL_MINI_APPS)
  const [pinHash, setPinHash] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() => dowOf())
  const [filterChild, setFilterChild] = useState<string | null>(null)
  const [parentMode, setParentMode] = useState(false)
  const [settingsLoading, setSettingsLoading] = useState(true)
  const loadedRef = useRef(false)
  const localGenRef = useRef(0)
  const reloadSeqRef = useRef(0)
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve())
  const pendingEditsRef = useRef<PendingSettingsEdits | null>(null)
  const snapshotRef = useRef<SettingsSnapshot>({
    soundEnabled: true,
    enabledMiniApps: ALL_MINI_APPS,
    pinHash: null,
    pinSalt: null,
  })

  const applySnapshot = useCallback((next: SettingsSnapshot) => {
    snapshotRef.current = next
    setSoundEnabledState(next.soundEnabled)
    setEnabledMiniApps(next.enabledMiniApps)
    setPinHash(next.pinHash)
  }, [])

  const markLocalEdit = () => {
    localGenRef.current += 1
  }

  const enqueuePersist = useCallback(() => {
    const run = writeQueueRef.current.then(async () => {
      if (!loadedRef.current) return
      const current = snapshotRef.current
      const { error } = await client.from('app_settings').upsert({
        family_id: familyId,
        sound_enabled: current.soundEnabled,
        enabled_mini_apps: current.enabledMiniApps,
        parent_pin_hash: current.pinHash,
        parent_pin_salt: current.pinSalt,
        updated_at: new Date().toISOString(),
      })
      if (error) {
        console.error('app_settings upsert', error)
        throw error
      }
    })
    writeQueueRef.current = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }, [client, familyId])

  const reload = useCallback(
    async (isCancelled: () => boolean) => {
      const seq = ++reloadSeqRef.current
      const gen = localGenRef.current
      const initialLoad = !loadedRef.current
      const stale = () => isCancelled() || seq !== reloadSeqRef.current || (initialLoad && loadedRef.current)

      const { data, error } = await client.from('app_settings').select('*').eq('family_id', familyId).maybeSingle()
      if (stale()) return
      if (error) throw error
      if (!initialLoad && localGenRef.current !== gen) return

      if (!data) {
        const pending = pendingEditsRef.current
        pendingEditsRef.current = null
        const created: SettingsSnapshot = {
          soundEnabled: pending?.soundEnabled ?? true,
          enabledMiniApps: applyMiniAppToggles(ALL_MINI_APPS, pending?.toggledMiniApps ?? []),
          pinHash: null,
          pinSalt: null,
        }
        const { error: insertError } = await client.from('app_settings').insert({
          family_id: familyId,
          sound_enabled: created.soundEnabled,
          enabled_mini_apps: created.enabledMiniApps,
        })
        if (stale()) return
        if (insertError) throw insertError
        const during = readPending(pendingEditsRef)
        if (stale()) return
        const merged: SettingsSnapshot = {
          soundEnabled: during?.soundEnabled ?? created.soundEnabled,
          enabledMiniApps: applyMiniAppToggles(created.enabledMiniApps, during?.toggledMiniApps ?? []),
          pinHash: null,
          pinSalt: null,
        }
        pendingEditsRef.current = null
        if (stale()) return
        applySnapshot(merged)
        loadedRef.current = true
        setSettingsLoading(false)
        // The insert already saved this list. A follow-up upsert (an edit made
        // while the insert was in flight) has to succeed before the flag sticks,
        // so a failed write can be retried on the next load.
        if (during) await enqueuePersist()
        markCafeDefaulted()
        return
      }

      const apps = Array.isArray(data.enabled_mini_apps)
        ? (data.enabled_mini_apps as string[]).filter(isMiniAppId)
        : ALL_MINI_APPS
      const server: SettingsSnapshot = {
        soundEnabled: Boolean(data.sound_enabled),
        enabledMiniApps: apps.length ? apps : ALL_MINI_APPS,
        pinHash: (data.parent_pin_hash as string | null) ?? null,
        pinSalt: (data.parent_pin_salt as string | null) ?? null,
      }
      if (stale()) return
      if (!initialLoad) {
        if (localGenRef.current !== gen) return
        applySnapshot(server)
        return
      }

      const pending = pendingEditsRef.current
      pendingEditsRef.current = null
      if (stale()) return
      // Initial load only. Insert cafe before in-flight toggles so a parent Off
      // during load wins. markLocalEdit drops a reload that was already in flight.
      const { apps: defaulted, added } = defaultCafeOnce(server.enabledMiniApps)
      const merged: SettingsSnapshot = {
        soundEnabled: pending?.soundEnabled ?? server.soundEnabled,
        enabledMiniApps: applyMiniAppToggles(defaulted, pending?.toggledMiniApps ?? []),
        pinHash: server.pinHash,
        pinSalt: server.pinSalt,
      }
      if (added) markLocalEdit()
      applySnapshot(merged)
      loadedRef.current = true
      setSettingsLoading(false)
      // Set the flag only after the write that commits this decision. A thrown
      // upsert leaves it unset so the next page load retries. A parent Off is
      // marked only once that Off list was persisted.
      if (pending || added) await enqueuePersist()
      markCafeDefaulted()
    },
    [applySnapshot, client, enqueuePersist, familyId],
  )

  useEffect(() => {
    let cancelled = false
    const safeReload = () => {
      void reload(() => cancelled).catch((err) => console.error('app_settings reload failed', err))
    }
    safeReload()
    const channel = client
      .channel(`settings-${familyId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_settings', filter: `family_id=eq.${familyId}` },
        () => {
          safeReload()
        },
      )
      .subscribe()
    return () => {
      cancelled = true
      void client.removeChannel(channel)
    }
  }, [client, familyId, reload])

  useEffect(() => {
    CBSound.enabled = soundEnabled
    if (!soundEnabled) stopSpeaking()
  }, [soundEnabled])

  const setSoundEnabled = useCallback(
    (on: boolean) => {
      markLocalEdit()
      snapshotRef.current = { ...snapshotRef.current, soundEnabled: on }
      setSoundEnabledState(on)
      if (!loadedRef.current) {
        pendingEditsRef.current = { ...pendingEditsRef.current, soundEnabled: on }
        return
      }
      void enqueuePersist().catch((err) => console.error('app_settings upsert', err))
    },
    [enqueuePersist],
  )

  const toggleMiniApp = useCallback(
    (id: MiniAppId) => {
      const prev = snapshotRef.current.enabledMiniApps
      let next: MiniAppId[]
      if (prev.includes(id)) {
        if (prev.length <= 1) return
        next = prev.filter((m) => m !== id)
      } else {
        next = ALL_MINI_APPS.filter((m) => prev.includes(m) || m === id)
      }
      markLocalEdit()
      snapshotRef.current = { ...snapshotRef.current, enabledMiniApps: next }
      setEnabledMiniApps(next)
      if (!loadedRef.current) {
        const pending = pendingEditsRef.current
        pendingEditsRef.current = {
          soundEnabled: pending?.soundEnabled,
          toggledMiniApps: [...(pending?.toggledMiniApps ?? []), id],
        }
        return
      }
      void enqueuePersist().catch((err) => console.error('app_settings upsert', err))
    },
    [enqueuePersist],
  )

  const enterParentMode = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!loadedRef.current) return false
      const { pinHash: storedHash, pinSalt: storedSalt } = snapshotRef.current
      if (storedHash == null || storedSalt == null) {
        const previous = snapshotRef.current
        const previousGen = localGenRef.current
        const { hash, salt } = await hashPin(pin)
        markLocalEdit()
        snapshotRef.current = { ...snapshotRef.current, pinHash: hash, pinSalt: salt }
        setPinHash(hash)
        try {
          await enqueuePersist()
        } catch (err) {
          snapshotRef.current = previous
          localGenRef.current = previousGen
          setPinHash(previous.pinHash)
          throw err
        }
        setParentMode(true)
        return true
      }
      const ok = await verifyPin(pin, storedHash, storedSalt)
      if (ok) setParentMode(true)
      return ok
    },
    [enqueuePersist],
  )

  const exitParentMode = useCallback(() => setParentMode(false), [])

  const value = useMemo<AppSettingsValue>(
    () => ({
      selectedDay,
      setSelectedDay,
      filterChild,
      setFilterChild,
      soundEnabled,
      setSoundEnabled,
      stickerSeason,
      setStickerSeason,
      enabledMiniApps,
      toggleMiniApp,
      parentMode,
      hasPin: !settingsLoading && pinHash != null,
      settingsLoading,
      enterParentMode,
      exitParentMode,
    }),
    [
      selectedDay,
      filterChild,
      soundEnabled,
      setSoundEnabled,
      stickerSeason,
      setStickerSeason,
      enabledMiniApps,
      toggleMiniApp,
      parentMode,
      pinHash,
      settingsLoading,
      enterParentMode,
      exitParentMode,
    ],
  )

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>
}

/** BAK-340: app_settings in Supabase when signed in; localStorage otherwise. */
export function AppSettingsProvider({ children }: { children: ReactNode }) {
  // Optional: unit tests mount AppSettingsProvider without AuthProvider.
  const auth = useContext(AuthContext)
  if (auth?.mode === 'supabase' && auth.family) {
    return (
      <SupabaseAppSettingsProvider familyId={auth.family.id}>{children}</SupabaseAppSettingsProvider>
    )
  }
  // No family yet: loading, signed out, or family lookup failed. Do not consume
  // the one-shot flag here. A later sign-in still has to update enabled_mini_apps.
  const commitCafeDefault = !auth || auth.mode === 'local'
  return <LocalAppSettingsProvider commitCafeDefault={commitCafeDefault}>{children}</LocalAppSettingsProvider>
}

export function useAppSettings(): AppSettingsValue {
  const ctx = useContext(AppSettingsContext)
  if (!ctx) throw new Error('useAppSettings must be used within an AppSettingsProvider')
  return ctx
}
