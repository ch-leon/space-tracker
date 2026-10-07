// src/lib/clips.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('clips without Web Audio (jsdom)', () => {
  it('playClip resolves without throwing', async () => {
    const { playClip } = await import('./clips')
    await expect(playClip('s')).resolves.toBeUndefined()
  })

  it('playSequence still steps through every clip, so the visual hint works when muted', async () => {
    vi.useFakeTimers()
    const { playSequence } = await import('./clips')
    const steps: number[] = []
    const done = playSequence(['p', 'i', 'g'], 250, (i) => steps.push(i))
    await vi.runAllTimersAsync()
    await done
    expect(steps).toEqual([0, 1, 2])
    vi.useRealTimers()
  })
})

describe('clips with Web Audio', () => {
  // Just the parts of Web Audio that clips.ts touches.
  class FakeContext {
    state = 'running'
    destination = {}
    resume = vi.fn()
    decodeAudioData = vi.fn(async () => ({ duration: 0.2 }) as unknown as AudioBuffer)
    createBufferSource() {
      const source = {
        buffer: null as AudioBuffer | null,
        onended: null as null | (() => void),
        connect: vi.fn(),
        start: vi.fn(() => queueMicrotask(() => source.onended?.())),
      }
      return source
    }
  }

  beforeEach(() => {
    vi.resetModules() // fresh audio.ts: its AudioContext and CBSound.enabled are module state
    vi.stubGlobal('AudioContext', FakeContext)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) })),
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('fetches each clip once, then plays it from the cache', async () => {
    const { playClip } = await import('./clips')
    await playClip('s')
    await playClip('s')
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith('/sounds/phonics/s.mp3')
  })

  it('stays silent when the sound toggle is off', async () => {
    const { playClip } = await import('./clips')
    const { CBSound } = await import('./audio')
    CBSound.enabled = false
    await playClip('s')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('treats a missing clip as silence, not an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) })))
    const { playClip } = await import('./clips')
    await expect(playClip('zz')).resolves.toBeUndefined()
  })
})
