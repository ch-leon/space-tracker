// Speech wrapper — pinned contract from issue #36 "C7 · Lib: speech wrapper".
// No audio files: uses the browser's Web Speech API (speechSynthesis) directly.
// jsdom has neither `speechSynthesis` nor `SpeechSynthesisUtterance`, so every path
// here degrades to a safe no-op when either is missing — callers never need to guard.

/** Minimal structural type so tests can inject a fake in place of window.speechSynthesis. */
export interface SpeechSynthLike {
  speak(u: SpeechSynthesisUtterance): void
  cancel(): void
  getVoices(): SpeechSynthesisVoice[]
}

export interface SpeakOptions {
  enabled: boolean
  synth?: SpeechSynthLike | null
  /** Injectable utterance constructor — jsdom has no global SpeechSynthesisUtterance. */
  utteranceCtor?: new (text: string) => SpeechSynthesisUtterance
  /** Fires when the browser actually starts speaking (not merely when queued). Browsers may
   *  silently drop an utterance queued outside a user gesture — use this for one-shot flags. */
  onStart?: () => void
  /** Fires once when the utterance finishes or fails (a cancelled one reports an error). Never
   *  fires when nothing was queued: speak() returned false. iOS can drop the event, so cap waits. */
  onEnd?: () => void
}

function defaultSynth(): SpeechSynthLike | null {
  return typeof window !== 'undefined' ? (window.speechSynthesis ?? null) : null
}

function resolveSynth(synth: SpeechSynthLike | null | undefined): SpeechSynthLike | null {
  return synth !== undefined ? synth : defaultSynth()
}

function hasUtteranceCtor(utteranceCtor: (new (text: string) => SpeechSynthesisUtterance) | undefined): boolean {
  if (utteranceCtor) return true
  return typeof SpeechSynthesisUtterance !== 'undefined'
}

/** True when a synth is resolvable AND SpeechSynthesisUtterance exists (never true in jsdom). */
export function speechAvailable(synth?: SpeechSynthLike | null): boolean {
  const resolved = resolveSynth(synth)
  if (!resolved) return false
  return typeof SpeechSynthesisUtterance !== 'undefined'
}

function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const normalized = (lang: string) => lang.toLowerCase().replace('_', '-')
  const isEnAu = (v: SpeechSynthesisVoice) => normalized(v.lang).startsWith('en-au')
  const isEnGb = (v: SpeechSynthesisVoice) => normalized(v.lang).startsWith('en-gb')
  const isEn = (v: SpeechSynthesisVoice) => normalized(v.lang).startsWith('en')
  return voices.find(isEnAu) ?? voices.find(isEnGb) ?? voices.find(isEn)
}

/** Speaks `text` when enabled and a synth is available. Returns true iff an utterance was queued. */
export function speak(text: string, opts: SpeakOptions): boolean {
  const { enabled, utteranceCtor } = opts
  if (!enabled) return false
  if (!text.trim()) return false

  const synth = resolveSynth(opts.synth)
  if (!synth) return false
  if (!hasUtteranceCtor(utteranceCtor)) return false

  const Ctor = utteranceCtor ?? SpeechSynthesisUtterance
  synth.cancel()

  const utterance = new Ctor(text)
  utterance.rate = 0.9
  utterance.pitch = 1.1
  if (opts.onStart) {
    const onStart = opts.onStart
    utterance.onstart = () => onStart()
  }
  if (opts.onEnd) {
    const onEnd = opts.onEnd
    let ended = false
    const end = () => {
      if (ended) return
      ended = true
      onEnd()
    }
    utterance.onend = end
    utterance.onerror = end
  }

  const voice = pickVoice(synth.getVoices())
  if (voice) {
    utterance.voice = voice
    utterance.lang = voice.lang
  } else {
    utterance.lang = 'en-AU'
  }

  synth.speak(utterance)
  return true
}

/** Cancels any in-flight/queued utterance. Safe to call without a synth available. */
export function stopSpeaking(synth?: SpeechSynthLike | null): void {
  const resolved = resolveSynth(synth)
  resolved?.cancel()
}

/**
 * Queues a silent utterance. Call it inside a tap: iOS Safari drops the first speak() made
 * outside a user gesture, and the first word of a game may follow a clip or a pointer-down.
 * Cancels nothing. Not via speak(), which rejects blank text. Returns true iff it was queued.
 */
export function primeSpeech(opts: {
  enabled: boolean
  synth?: SpeechSynthLike | null
  utteranceCtor?: new (text: string) => SpeechSynthesisUtterance
}): boolean {
  if (!opts.enabled) return false
  const synth = resolveSynth(opts.synth)
  if (!synth || !hasUtteranceCtor(opts.utteranceCtor)) return false
  const Ctor = opts.utteranceCtor ?? SpeechSynthesisUtterance
  const utterance = new Ctor(' ')
  utterance.volume = 0
  synth.speak(utterance)
  return true
}
