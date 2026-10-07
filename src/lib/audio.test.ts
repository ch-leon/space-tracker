import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Minimal Web Audio node stub — every method returns a chainable node so audio.ts's
// `osc.connect(g).connect(ac.destination)` graph wiring runs without a real AudioContext.
function makeNode() {
  return {
    type: '',
    buffer: null,
    frequency: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: (target: unknown) => target,
    start: vi.fn(),
    stop: vi.fn(),
  }
}

class FakeAudioContext {
  static instances = 0
  static resumeCalls = 0
  state: 'suspended' | 'running' = 'suspended'
  currentTime = 0
  sampleRate = 44100
  destination = {}
  constructor() {
    FakeAudioContext.instances++
  }
  resume = () => {
    this.state = 'running'
    FakeAudioContext.resumeCalls++
    return Promise.resolve()
  }
  createOscillator = () => makeNode()
  createGain = () => makeNode()
  createBufferSource = () => makeNode()
  createBiquadFilter = () => ({ type: '', frequency: { value: 0 }, connect: (t: unknown) => t })
  createBuffer = () => ({ getChannelData: () => new Float32Array(8) })
}

beforeEach(() => {
  FakeAudioContext.instances = 0
  FakeAudioContext.resumeCalls = 0
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('CBSound', () => {
  it('is a no-op when disabled — never creates an AudioContext', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    vi.stubGlobal('webkitAudioContext', undefined)
    vi.resetModules()
    const { CBSound } = await import('./audio')
    CBSound.enabled = false
    CBSound.play('pop')
    expect(FakeAudioContext.instances).toBe(0)
  })

  it('fails silently when Web Audio is unavailable', async () => {
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', undefined)
    vi.resetModules()
    const { CBSound } = await import('./audio')
    CBSound.enabled = true
    expect(() => CBSound.play('coin')).not.toThrow()
  })

  it('lazily creates a single context and resumes it when suspended', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    vi.stubGlobal('webkitAudioContext', undefined)
    vi.resetModules()
    const { CBSound } = await import('./audio')
    CBSound.enabled = true
    CBSound.play('pop')
    CBSound.play('tick')
    expect(FakeAudioContext.instances).toBe(1) // singleton reused across cues
    expect(FakeAudioContext.resumeCalls).toBe(1) // resumed once (from suspended → running)
  })

  it('exercises the noise-based cues without throwing', async () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    vi.stubGlobal('webkitAudioContext', undefined)
    vi.resetModules()
    const { CBSound } = await import('./audio')
    CBSound.enabled = true
    expect(() => {
      CBSound.play('whoosh')
      CBSound.play('tada')
      CBSound.play('fanfare')
    }).not.toThrow()
  })
})

describe('getAudioContext', () => {
  async function loadWith(Ctor: unknown) {
    vi.stubGlobal('AudioContext', Ctor)
    vi.stubGlobal('webkitAudioContext', undefined)
    vi.resetModules()
    return import('./audio')
  }

  // Safari also reports a non-standard 'interrupted' state, e.g. after a call or the lock button.
  it.each([
    ['suspended', 1],
    ['interrupted', 1],
    ['running', 0],
    ['closed', 0],
  ])('context state %s: resume() is called %i time(s)', async (initialState, resumeCalls) => {
    const resume = vi.fn(() => Promise.resolve())
    class StateContext {
      state = initialState
      destination = {}
      resume = resume
    }
    const { getAudioContext } = await loadWith(StateContext)
    expect(getAudioContext()).toBeInstanceOf(StateContext)
    expect(resume).toHaveBeenCalledTimes(resumeCalls)
  })

  it('attaches a handler to resume(), so a blocked resume is never an unhandled rejection', async () => {
    const swallow = vi.fn()
    class BlockedContext {
      state = 'suspended'
      destination = {}
      resume = () => ({ catch: swallow }) // stands in for a promise that will reject
    }
    const { getAudioContext } = await loadWith(BlockedContext)
    getAudioContext()
    expect(swallow).toHaveBeenCalledTimes(1)
    const [onRejected] = swallow.mock.calls[0] as [(reason: unknown) => void]
    expect(() => onRejected(new Error('autoplay blocked'))).not.toThrow()
  })

  it('copes with a resume() that returns nothing', async () => {
    class BareContext {
      state = 'suspended'
      destination = {}
      resume = () => undefined
    }
    const { getAudioContext } = await loadWith(BareContext)
    expect(() => getAudioContext()).not.toThrow()
  })
})
