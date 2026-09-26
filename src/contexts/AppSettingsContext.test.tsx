import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppSettingsProvider, useAppSettings } from './AppSettingsContext'
import { dowOf } from '../lib/date'
import { stopSpeaking } from '../lib/speech'

vi.mock('../lib/speech', () => ({ speak: vi.fn(() => false), stopSpeaking: vi.fn(), speechAvailable: vi.fn(() => false) }))

const wrapper = ({ children }: { children: ReactNode }) => <AppSettingsProvider>{children}</AppSettingsProvider>
const setup = () => renderHook(() => useAppSettings(), { wrapper })

beforeEach(() => {
  localStorage.clear()
  vi.mocked(stopSpeaking).mockClear()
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
})
