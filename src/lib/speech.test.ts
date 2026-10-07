import { describe, expect, it, vi } from 'vitest'
import { primeSpeech, speak, speechAvailable, stopSpeaking, type SpeechSynthLike } from './speech'

// jsdom has neither SpeechSynthesis nor SpeechSynthesisUtterance — a fake utterance
// constructor stands in so tests can inspect what would have been spoken.
class FakeUtterance {
  text: string
  rate = 1
  pitch = 1
  volume = 1
  lang = ''
  voice: SpeechSynthesisVoice | null = null
  onstart: (() => void) | null = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(text: string) {
    this.text = text
  }
}

function fakeVoice(lang: string, name = lang): SpeechSynthesisVoice {
  return { lang, name, default: false, localService: true, voiceURI: name } as SpeechSynthesisVoice
}

function fakeSynth(voices: SpeechSynthesisVoice[] = []): SpeechSynthLike & { speak: ReturnType<typeof vi.fn>; cancel: ReturnType<typeof vi.fn> } {
  return {
    speak: vi.fn(),
    cancel: vi.fn(),
    getVoices: () => voices,
  }
}

describe('speechAvailable', () => {
  it('is false in jsdom by default (no window.speechSynthesis)', () => {
    expect(speechAvailable()).toBe(false)
  })

  it('is false when no synth is provided', () => {
    expect(speechAvailable(null)).toBe(false)
  })

  it('stays false in jsdom even with a synth (no global SpeechSynthesisUtterance)', () => {
    const synth = fakeSynth()
    // speechAvailable only checks for a resolvable synth + a global SpeechSynthesisUtterance;
    // in jsdom the global is absent, so even with a synth it stays false.
    expect(speechAvailable(synth)).toBe(false)
  })
})

describe('speak', () => {
  it('is a no-op without a synth (jsdom path), returns false', () => {
    const result = speak('Tuesday', { enabled: true, synth: null, utteranceCtor: FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance })
    expect(result).toBe(false)
  })

  it('never calls speak or cancel when enabled is false', () => {
    const synth = fakeSynth()
    const result = speak('Tuesday', {
      enabled: false,
      synth,
      utteranceCtor: FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance,
    })
    expect(result).toBe(false)
    expect(synth.speak).not.toHaveBeenCalled()
    expect(synth.cancel).not.toHaveBeenCalled()
  })

  it('cancels the previous utterance before speaking (call order)', () => {
    const synth = fakeSynth()
    const calls: string[] = []
    synth.cancel.mockImplementation(() => calls.push('cancel'))
    synth.speak.mockImplementation(() => calls.push('speak'))
    speak('Tuesday', { enabled: true, synth, utteranceCtor: FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance })
    expect(calls).toEqual(['cancel', 'speak'])
  })

  it('picks the en-AU voice when present', () => {
    const synth = fakeSynth([fakeVoice('en-US'), fakeVoice('en-GB'), fakeVoice('en-AU'), fakeVoice('fr-FR')])
    speak('Tuesday', { enabled: true, synth, utteranceCtor: FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance })
    const utterance = synth.speak.mock.calls[0][0] as unknown as FakeUtterance
    expect(utterance.voice?.lang).toBe('en-AU')
  })

  it('matches en-AU case-insensitively, including en_AU underscore form', () => {
    const synth = fakeSynth([fakeVoice('en-US'), fakeVoice('en_au')])
    speak('Tuesday', { enabled: true, synth, utteranceCtor: FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance })
    const utterance = synth.speak.mock.calls[0][0] as unknown as FakeUtterance
    expect(utterance.voice?.lang).toBe('en_au')
  })

  it('falls back to en-GB when no en-AU voice exists', () => {
    const synth = fakeSynth([fakeVoice('en-US'), fakeVoice('en-GB'), fakeVoice('fr-FR')])
    speak('Tuesday', { enabled: true, synth, utteranceCtor: FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance })
    const utterance = synth.speak.mock.calls[0][0] as unknown as FakeUtterance
    expect(utterance.voice?.lang).toBe('en-GB')
  })

  it('falls back to any en voice when no en-AU or en-GB voice exists', () => {
    const synth = fakeSynth([fakeVoice('fr-FR'), fakeVoice('en-US')])
    speak('Tuesday', { enabled: true, synth, utteranceCtor: FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance })
    const utterance = synth.speak.mock.calls[0][0] as unknown as FakeUtterance
    expect(utterance.voice?.lang).toBe('en-US')
  })

  it('leaves voice unset and sets lang to en-AU when no matching voice exists', () => {
    const synth = fakeSynth([fakeVoice('fr-FR'), fakeVoice('de-DE')])
    speak('Tuesday', { enabled: true, synth, utteranceCtor: FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance })
    const utterance = synth.speak.mock.calls[0][0] as unknown as FakeUtterance
    expect(utterance.voice).toBeNull()
    expect(utterance.lang).toBe('en-AU')
  })

  it('sets rate 0.9 and pitch 1.1', () => {
    const synth = fakeSynth()
    speak('Tuesday', { enabled: true, synth, utteranceCtor: FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance })
    const utterance = synth.speak.mock.calls[0][0] as unknown as FakeUtterance
    expect(utterance.rate).toBe(0.9)
    expect(utterance.pitch).toBe(1.1)
  })

  it('is a no-op for empty or whitespace-only text', () => {
    const synth = fakeSynth()
    expect(speak('', { enabled: true, synth, utteranceCtor: FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance })).toBe(false)
    expect(speak('   ', { enabled: true, synth, utteranceCtor: FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance })).toBe(false)
    expect(synth.speak).not.toHaveBeenCalled()
  })

  it('returns true when an utterance is queued', () => {
    const synth = fakeSynth()
    const result = speak('Tuesday', { enabled: true, synth, utteranceCtor: FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance })
    expect(result).toBe(true)
    expect(synth.speak).toHaveBeenCalledTimes(1)
  })
})

describe('stopSpeaking', () => {
  it('cancels when a synth exists', () => {
    const synth = fakeSynth()
    stopSpeaking(synth)
    expect(synth.cancel).toHaveBeenCalledTimes(1)
  })

  it('is safe without a synth', () => {
    expect(() => stopSpeaking(null)).not.toThrow()
    expect(() => stopSpeaking()).not.toThrow()
  })
})

describe('speak onStart', () => {
  it('fires onStart only when the utterance actually starts, not when it is queued', () => {
    const synth = fakeSynth()
    const onStart = vi.fn()
    const utteranceCtor = FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance
    expect(speak('hello', { enabled: true, synth, utteranceCtor, onStart })).toBe(true)
    expect(onStart).not.toHaveBeenCalled() // queued, not started
    const queued = synth.speak.mock.calls[0][0] as unknown as FakeUtterance
    queued.onstart?.()
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('does not fire onStart when disabled', () => {
    const synth = fakeSynth()
    const onStart = vi.fn()
    const utteranceCtor = FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance
    expect(speak('hello', { enabled: false, synth, utteranceCtor, onStart })).toBe(false)
    expect(synth.speak).not.toHaveBeenCalled()
    expect(onStart).not.toHaveBeenCalled()
  })
})

describe('speak onEnd', () => {
  const utteranceCtor = FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance

  it('fires onEnd when the utterance ends, not when it is queued', () => {
    const synth = fakeSynth()
    const onEnd = vi.fn()
    expect(speak('hello', { enabled: true, synth, utteranceCtor, onEnd })).toBe(true)
    expect(onEnd).not.toHaveBeenCalled() // queued, not finished
    const queued = synth.speak.mock.calls[0][0] as unknown as FakeUtterance
    queued.onend?.()
    expect(onEnd).toHaveBeenCalledTimes(1)
  })

  it('fires onEnd when the utterance fails (a cancelled one reports an error)', () => {
    const synth = fakeSynth()
    const onEnd = vi.fn()
    speak('hello', { enabled: true, synth, utteranceCtor, onEnd })
    const queued = synth.speak.mock.calls[0][0] as unknown as FakeUtterance
    queued.onerror?.()
    expect(onEnd).toHaveBeenCalledTimes(1)
  })

  it('fires onEnd once, even when an error is followed by an end', () => {
    const synth = fakeSynth()
    const onEnd = vi.fn()
    speak('hello', { enabled: true, synth, utteranceCtor, onEnd })
    const queued = synth.speak.mock.calls[0][0] as unknown as FakeUtterance
    queued.onerror?.()
    queued.onend?.()
    expect(onEnd).toHaveBeenCalledTimes(1)
  })

  it('never fires onEnd when nothing was queued (the false return is the signal)', () => {
    const synth = fakeSynth()
    const onEnd = vi.fn()
    expect(speak('hello', { enabled: false, synth, utteranceCtor, onEnd })).toBe(false)
    expect(speak('   ', { enabled: true, synth, utteranceCtor, onEnd })).toBe(false)
    expect(onEnd).not.toHaveBeenCalled()
  })
})

describe('primeSpeech', () => {
  const utteranceCtor = FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance

  it('queues one silent utterance and cancels nothing', () => {
    const synth = fakeSynth()
    expect(primeSpeech({ enabled: true, synth, utteranceCtor })).toBe(true)
    expect(synth.speak).toHaveBeenCalledTimes(1)
    expect(synth.cancel).not.toHaveBeenCalled()
    const utterance = synth.speak.mock.calls[0][0] as unknown as FakeUtterance
    expect(utterance.text).toBe(' ')
    expect(utterance.volume).toBe(0)
  })

  it('is a no-op when disabled', () => {
    const synth = fakeSynth()
    expect(primeSpeech({ enabled: false, synth, utteranceCtor })).toBe(false)
    expect(synth.speak).not.toHaveBeenCalled()
    expect(synth.cancel).not.toHaveBeenCalled()
  })

  it('is a no-op when speech is unavailable', () => {
    expect(primeSpeech({ enabled: true, synth: null, utteranceCtor })).toBe(false)
    expect(primeSpeech({ enabled: true })).toBe(false) // jsdom: no window.speechSynthesis
    const synth = fakeSynth()
    expect(primeSpeech({ enabled: true, synth })).toBe(false) // jsdom: no SpeechSynthesisUtterance
    expect(synth.speak).not.toHaveBeenCalled()
  })
})
