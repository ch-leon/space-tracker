/* eslint-disable react-refresh/only-export-components -- context module exports a provider + hook by design */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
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

function SupabaseAppSettingsProvider({ familyId, children }: { familyId: string; children: ReactNode }) {
  const client = requireSupabase()
  const [soundEnabled, setSoundEnabledState] = useState(true)
  const [stickerSeason, setStickerSeason] = usePersistentState<StickerSeason>('st_sticker_season', 'auto')
  const [enabledMiniApps, setEnabledMiniApps] = useState<MiniAppId[]>(ALL_MINI_APPS)
  const [pinHash, setPinHash] = useState<string | null>(null)
  const [pinSalt, setPinSalt] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() => dowOf())
  const [filterChild, setFilterChild] = useState<string | null>(null)
  const [parentMode, setParentMode] = useState(false)

  const persist = useCallback(
    async (patch: {
      sound_enabled?: boolean
      enabled_mini_apps?: string[]
      parent_pin_hash?: string | null
      parent_pin_salt?: string | null
    }) => {
      const { error } = await client.from('app_settings').upsert({
        family_id: familyId,
        sound_enabled: patch.sound_enabled ?? soundEnabled,
        enabled_mini_apps: patch.enabled_mini_apps ?? enabledMiniApps,
        parent_pin_hash: patch.parent_pin_hash === undefined ? pinHash : patch.parent_pin_hash,
        parent_pin_salt: patch.parent_pin_salt === undefined ? pinSalt : patch.parent_pin_salt,
        updated_at: new Date().toISOString(),
      })
      if (error) console.error('app_settings upsert', error)
    },
    [client, familyId, soundEnabled, enabledMiniApps, pinHash, pinSalt],
  )

  const reload = useCallback(async () => {
    const { data, error } = await client.from('app_settings').select('*').eq('family_id', familyId).maybeSingle()
    if (error) {
      console.error(error)
      return
    }
    if (!data) {
      await client.from('app_settings').insert({
        family_id: familyId,
        sound_enabled: true,
        enabled_mini_apps: ALL_MINI_APPS,
      })
      return
    }
    setSoundEnabledState(Boolean(data.sound_enabled))
    const apps = Array.isArray(data.enabled_mini_apps)
      ? (data.enabled_mini_apps as string[]).filter(isMiniAppId)
      : ALL_MINI_APPS
    setEnabledMiniApps(apps.length ? apps : ALL_MINI_APPS)
    setPinHash((data.parent_pin_hash as string | null) ?? null)
    setPinSalt((data.parent_pin_salt as string | null) ?? null)
  }, [client, familyId])

  useEffect(() => {
    void reload()
    const channel = client
      .channel(`settings-${familyId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_settings', filter: `family_id=eq.${familyId}` },
        () => {
          void reload()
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
      setSoundEnabledState(on)
      void persist({ sound_enabled: on })
    },
    [persist],
  )

  const toggleMiniApp = useCallback(
    (id: MiniAppId) => {
      setEnabledMiniApps((prev) => {
        let next: MiniAppId[]
        if (prev.includes(id)) {
          if (prev.length <= 1) return prev
          next = prev.filter((m) => m !== id)
        } else {
          next = ALL_MINI_APPS.filter((m) => prev.includes(m) || m === id)
        }
        void persist({ enabled_mini_apps: next })
        return next
      })
    },
    [persist],
  )

  const enterParentMode = useCallback(
    async (pin: string): Promise<boolean> => {
      if (pinHash == null || pinSalt == null) {
        const { hash, salt } = await hashPin(pin)
        setPinHash(hash)
        setPinSalt(salt)
        setParentMode(true)
        await persist({ parent_pin_hash: hash, parent_pin_salt: salt })
        return true
      }
      const ok = await verifyPin(pin, pinHash, pinSalt)
      if (ok) setParentMode(true)
      return ok
    },
    [pinHash, pinSalt, persist],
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
