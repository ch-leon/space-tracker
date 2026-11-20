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

const ALL_MINI_APPS: MiniAppId[] = ['quests', 'focus', 'days', 'creature', 'cafe', 'read']

const AppSettingsContext = createContext<AppSettingsValue | null>(null)

function LocalAppSettingsProvider({ children }: { children: ReactNode }) {
  const [soundEnabled, setSoundEnabled] = usePersistentState<boolean>('st_sound', true)
  const [stickerSeason, setStickerSeason] = usePersistentState<StickerSeason>('st_sticker_season', 'auto')
  const [enabledMiniApps, setEnabledMiniApps] = usePersistentState<MiniAppId[]>('st_mini_apps', ALL_MINI_APPS)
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

  const persist = useCallback(
    async (patch: {
      sound_enabled?: boolean
      enabled_mini_apps?: string[]
      parent_pin_hash?: string | null
      parent_pin_salt?: string | null
    }) => {
      const current = snapshotRef.current
      const next: SettingsSnapshot = {
        soundEnabled: patch.sound_enabled ?? current.soundEnabled,
        enabledMiniApps: (patch.enabled_mini_apps as MiniAppId[] | undefined) ?? current.enabledMiniApps,
        pinHash: patch.parent_pin_hash === undefined ? current.pinHash : patch.parent_pin_hash,
        pinSalt: patch.parent_pin_salt === undefined ? current.pinSalt : patch.parent_pin_salt,
      }
      snapshotRef.current = next
      const { error } = await client.from('app_settings').upsert({
        family_id: familyId,
        sound_enabled: next.soundEnabled,
        enabled_mini_apps: next.enabledMiniApps,
        parent_pin_hash: next.pinHash,
        parent_pin_salt: next.pinSalt,
        updated_at: new Date().toISOString(),
      })
      if (error) {
        console.error('app_settings upsert', error)
        throw error
      }
    },
    [client, familyId],
  )

  const reload = useCallback(async () => {
    const { data, error } = await client.from('app_settings').select('*').eq('family_id', familyId).maybeSingle()
    if (error) throw error
    if (!data) {
      const created: SettingsSnapshot = {
        soundEnabled: true,
        enabledMiniApps: ALL_MINI_APPS,
        pinHash: null,
        pinSalt: null,
      }
      const { error: insertError } = await client.from('app_settings').insert({
        family_id: familyId,
        sound_enabled: created.soundEnabled,
        enabled_mini_apps: created.enabledMiniApps,
      })
      if (insertError) throw insertError
      applySnapshot(created)
      loadedRef.current = true
      setSettingsLoading(false)
      return
    }
    const apps = Array.isArray(data.enabled_mini_apps)
      ? (data.enabled_mini_apps as string[]).filter(isMiniAppId)
      : ALL_MINI_APPS
    applySnapshot({
      soundEnabled: Boolean(data.sound_enabled),
      enabledMiniApps: apps.length ? apps : ALL_MINI_APPS,
      pinHash: (data.parent_pin_hash as string | null) ?? null,
      pinSalt: (data.parent_pin_salt as string | null) ?? null,
    })
    loadedRef.current = true
    setSettingsLoading(false)
  }, [applySnapshot, client, familyId])

  useEffect(() => {
    const safeReload = () => {
      void reload().catch((err) => console.error('app_settings reload failed', err))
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
      void client.removeChannel(channel)
    }
  }, [client, familyId, reload])

  useEffect(() => {
    CBSound.enabled = soundEnabled
    if (!soundEnabled) stopSpeaking()
  }, [soundEnabled])

  const setSoundEnabled = useCallback(
    (on: boolean) => {
      snapshotRef.current = { ...snapshotRef.current, soundEnabled: on }
      setSoundEnabledState(on)
      void persist({ sound_enabled: on }).catch((err) => console.error('app_settings upsert', err))
    },
    [persist],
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
      snapshotRef.current = { ...snapshotRef.current, enabledMiniApps: next }
      setEnabledMiniApps(next)
      void persist({ enabled_mini_apps: next }).catch((err) => console.error('app_settings upsert', err))
    },
    [persist],
  )

  const enterParentMode = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!loadedRef.current) return false
      const { pinHash: storedHash, pinSalt: storedSalt } = snapshotRef.current
      if (storedHash == null || storedSalt == null) {
        const previous = snapshotRef.current
        const { hash, salt } = await hashPin(pin)
        snapshotRef.current = { ...snapshotRef.current, pinHash: hash, pinSalt: salt }
        setPinHash(hash)
        try {
          await persist({ parent_pin_hash: hash, parent_pin_salt: salt })
        } catch (err) {
          snapshotRef.current = previous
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
    [persist],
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
  return <LocalAppSettingsProvider>{children}</LocalAppSettingsProvider>
}

export function useAppSettings(): AppSettingsValue {
  const ctx = useContext(AppSettingsContext)
  if (!ctx) throw new Error('useAppSettings must be used within an AppSettingsProvider')
  return ctx
}
