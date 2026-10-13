/* eslint-disable react-refresh/only-export-components -- context module exports a provider + hook by design */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { DayOfWeek, MiniAppId, StickerSeason } from '../types'
import { usePersistentState } from '../lib/storage'
import { dowOf } from '../lib/date'
import { hashStr } from '../lib/hash'
import { CBSound } from '../lib/audio'
import { stopSpeaking } from '../lib/speech'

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
  /** Enter parent mode. First call with no PIN set adopts `pin`. Returns success. */
  enterParentMode: (pin: string) => boolean
  exitParentMode: () => void
}

const ALL_MINI_APPS: MiniAppId[] = ['quests', 'focus', 'days', 'creature', 'cafe', 'read']

const AppSettingsContext = createContext<AppSettingsValue | null>(null)

export function AppSettingsProvider({ children }: { children: ReactNode }) {
  // Persisted preferences.
  const [soundEnabled, setSoundEnabled] = usePersistentState<boolean>('st_sound', true)
  const [stickerSeason, setStickerSeason] = usePersistentState<StickerSeason>('st_sticker_season', 'auto')
  const [enabledMiniApps, setEnabledMiniApps] = usePersistentState<MiniAppId[]>('st_mini_apps', ALL_MINI_APPS)
  const [pinHash, setPinHash] = usePersistentState<number | null>('st_parent_pin', null)

  // Ephemeral session state (reset each load).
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
          if (prev.length <= 1) return prev // keep at least one enabled
          return prev.filter((m) => m !== id)
        }
        // preserve canonical order
        return ALL_MINI_APPS.filter((m) => prev.includes(m) || m === id)
      })
    },
    [setEnabledMiniApps],
  )

  const enterParentMode = useCallback(
    (pin: string): boolean => {
      const h = hashStr(pin)
      if (pinHash == null) {
        setPinHash(h) // first use adopts the PIN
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

export function useAppSettings(): AppSettingsValue {
  const ctx = useContext(AppSettingsContext)
  if (!ctx) throw new Error('useAppSettings must be used within an AppSettingsProvider')
  return ctx
}
