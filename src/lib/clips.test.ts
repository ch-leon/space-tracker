// src/lib/clips.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PhonemeId } from './read/types'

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

  it('stopClips ends a sequence in its gap at once, with no further steps', async () => {
    vi.useFakeTimers()
    const { playSequence, stopClips } = await import('./clips')
    const steps: number[] = []
    let finished = false
    void playSequence(['p', 'i', 'g'], 250, (i) => steps.push(i)).then(() => {
      finished = true
    })
    await vi.advanceTimersByTimeAsync(0) // step 0 played (silently); the 250 ms gap has begun
    expect(steps).toEqual([0])
    stopClips()
    await vi.advanceTimersByTimeAsync(0) // no time passes
    expect(finished).toBe(true)
    await vi.runAllTimersAsync()
    expect(steps).toEqual([0])
    vi.useRealTimers()
  })

  it('holds the last step for one gap before settling, so the last tile shows as long as the rest', async () => {
    vi.useFakeTimers()
    const { playSequence } = await import('./clips')
    const steps: number[] = []
    let finished = false
    void playSequence(['p', 'i', 'g'], 250, (i) => steps.push(i)).then(() => {
      finished = true
    })
    await vi.advanceTimersByTimeAsync(500) // the last step starts at 500 ms; its clip settles at once
    expect(steps).toEqual([0, 1, 2])
    expect(finished).toBe(false)
    await vi.advanceTimersByTimeAsync(249)
    expect(finished).toBe(false)
    await vi.advanceTimersByTimeAsync(1) // one gap after the last step
    expect(finished).toBe(true)
    vi.useRealTimers()
  })

  it('stopClips ends the hold on the last step at once', async () => {
    vi.useFakeTimers()
    const { playSequence, stopClips } = await import('./clips')
    let finished = false
    void playSequence(['p', 'i', 'g'], 250).then(() => {
      finished = true
    })
    await vi.advanceTimersByTimeAsync(500) // holding the last step
    expect(finished).toBe(false)
    stopClips()
    await vi.advanceTimersByTimeAsync(0) // no time passes
    expect(finished).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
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
        stop: vi.fn(),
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
    vi.useRealTimers()
    vi.restoreAllMocks() // spies on FakeContext.prototype must not leak into the next test
    vi.unstubAllGlobals()
  })

  it('fetches each clip once, then plays it from the cache', async () => {
    const { playClip } = await import('./clips')
    await playClip('s')
    await playClip('s')
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith('/sounds/phonics/s.mp3')
  })

  it('shares one fetch between a preload and a play that arrives while it is in flight', async () => {
    const { preloadClips, playClip } = await import('./clips')
    preloadClips(['s'])
    await playClip('s')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('stays silent when the sound toggle is off', async () => {
    const { playClip } = await import('./clips')
    const { CBSound } = await import('./audio')
    CBSound.enabled = false
    await playClip('s')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('stays silent if the sound is switched off while the clip is still loading', async () => {
    const createSource = vi.spyOn(FakeContext.prototype, 'createBufferSource')
    const { playClip } = await import('./clips')
    const { CBSound } = await import('./audio')
    const playing = playClip('s') // fetch and decode are still pending
    CBSound.enabled = false
    await playing
    expect(fetch).toHaveBeenCalledTimes(1) // the load really was under way
    expect(createSource).not.toHaveBeenCalled()
  })

  it('treats a missing clip as silence, not an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) })))
    const createSource = vi.spyOn(FakeContext.prototype, 'createBufferSource')
    const { playClip } = await import('./clips')
    await expect(playClip('zz' as PhonemeId)).resolves.toBeUndefined()
    expect(fetch).toHaveBeenCalledWith('/sounds/phonics/zz.mp3') // it tried, got the 404...
    expect(createSource).not.toHaveBeenCalled() // ...and played nothing
  })

  it('cancels the grace timer when a clip ends on its own', async () => {
    const { playClip } = await import('./clips')
    vi.useFakeTimers()
    await playClip('s')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('forgets a clip that ended on its own, so stopClips leaves it alone', async () => {
    const createSource = vi.spyOn(FakeContext.prototype, 'createBufferSource')
    const { playClip, stopClips } = await import('./clips')
    await playClip('s')
    stopClips()
    expect(createSource.mock.results[0].value.stop).not.toHaveBeenCalled()
  })

  it('plays clips started after stopClips as usual', async () => {
    const createSource = vi.spyOn(FakeContext.prototype, 'createBufferSource')
    const { playClip, stopClips } = await import('./clips')
    stopClips()
    await playClip('s')
    expect(createSource).toHaveBeenCalledTimes(1)
    expect(createSource.mock.results[0].value.start).toHaveBeenCalledTimes(1)
  })

  it('stopClips cancels a clip still loading: it resolves at once and never starts', async () => {
    let respond!: (response: unknown) => void
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => (respond = resolve))))
    const createSource = vi.spyOn(FakeContext.prototype, 'createBufferSource')
    const { playClip, stopClips } = await import('./clips')
    vi.useFakeTimers()
    let settled = false
    void playClip('s').then(() => {
      settled = true
    })
    await vi.advanceTimersByTimeAsync(0)
    expect(fetch).toHaveBeenCalledTimes(1) // the load is under way
    stopClips()
    await vi.advanceTimersByTimeAsync(0) // no time passes
    expect(settled).toBe(true)
    respond({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) }) // the load lands late
    await vi.advanceTimersByTimeAsync(0)
    expect(createSource).not.toHaveBeenCalled()
  })

  describe('on a context that never plays (a suspended or interrupted iOS context)', () => {
    // Its sources start but never fire `ended`.
    const sources: Array<ReturnType<FakeContext['createBufferSource']>> = []
    class StalledContext extends FakeContext {
      createBufferSource() {
        const source = super.createBufferSource()
        source.start.mockImplementation(() => {})
        sources.push(source)
        return source
      }
    }

    beforeEach(() => {
      sources.length = 0
      vi.stubGlobal('AudioContext', StalledContext)
    })

    it('settles once the clip should have ended plus a grace period, and stops the source so it cannot play late', async () => {
      const { playClip } = await import('./clips')
      vi.useFakeTimers()
      let settled = false
      void playClip('s').then(() => {
        settled = true
      })
      await vi.advanceTimersByTimeAsync(1199) // the clip is 0.2 s, the grace period 1 s
      expect(settled).toBe(false)
      expect(sources[0].stop).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(2) // 1201 ms in all
      expect(settled).toBe(true)
      expect(sources[0].stop).toHaveBeenCalledTimes(1)
    })

    it('still settles if stopping the source throws', async () => {
      const { playClip } = await import('./clips')
      vi.useFakeTimers()
      let settled = false
      void playClip('s').then(() => {
        settled = true
      })
      await vi.advanceTimersByTimeAsync(0) // let the clip load and start
      sources[0].stop.mockImplementation(() => {
        throw new Error('InvalidStateError')
      })
      await vi.advanceTimersByTimeAsync(1201)
      expect(settled).toBe(true)
    })

    it('keeps a sounding-out sequence moving through clips that never end', async () => {
      const { playSequence } = await import('./clips')
      vi.useFakeTimers()
      const steps: number[] = []
      let finished = false
      void playSequence(['p', 'i', 'g'], 250, (i) => steps.push(i)).then(() => {
        finished = true
      })
      await vi.runAllTimersAsync()
      expect(finished).toBe(true)
      expect(steps).toEqual([0, 1, 2])
    })

    it('stopClips stops a playing clip, and its promise resolves at once', async () => {
      const { playClip, stopClips } = await import('./clips')
      vi.useFakeTimers()
      let settled = false
      void playClip('s').then(() => {
        settled = true
      })
      await vi.advanceTimersByTimeAsync(0) // let the clip load and start
      expect(sources).toHaveLength(1)
      stopClips()
      await vi.advanceTimersByTimeAsync(0) // no time passes
      expect(settled).toBe(true)
      expect(sources[0].stop).toHaveBeenCalledTimes(1)
      expect(vi.getTimerCount()).toBe(0) // its grace timer is gone too
    })

    it('stopClips ends a sequence mid-clip at once, with no further steps', async () => {
      const { playSequence, stopClips } = await import('./clips')
      vi.useFakeTimers()
      const steps: number[] = []
      let finished = false
      void playSequence(['p', 'i', 'g'], 250, (i) => steps.push(i)).then(() => {
        finished = true
      })
      await vi.advanceTimersByTimeAsync(0) // step 0's clip is playing
      expect(steps).toEqual([0])
      stopClips()
      await vi.advanceTimersByTimeAsync(0) // no time passes
      expect(finished).toBe(true)
      expect(sources[0].stop).toHaveBeenCalledTimes(1)
      await vi.runAllTimersAsync()
      expect(steps).toEqual([0])
      expect(sources).toHaveLength(1)
    })
  })
})
