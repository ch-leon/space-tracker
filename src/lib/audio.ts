// CBSound — pure Web Audio synthesis (no asset files), ported from the prototype.
// Honours a global `enabled` flag wired to the header sound toggle. Fails silently
// where Web Audio is unavailable (e.g. SSR/tests).

type Cue = 'pop' | 'unpop' | 'whoosh' | 'coin' | 'tick' | 'fanfare' | 'tada' | 'nope'

let ctx: AudioContext | null = null

/** The app's one AudioContext — shared with clips.ts so iOS has a single context to unlock. */
export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!ctx) ctx = new Ctor()
  // Resume unless running or closed: Safari also reports a non-standard 'interrupted' state. The call
  // stays synchronous because iOS only unlocks audio inside the tap that triggers it. A rejected
  // resume (e.g. autoplay policy) is swallowed so it can't surface as an unhandled rejection.
  if (ctx.state !== 'running' && ctx.state !== 'closed') {
    const resumed = ctx.resume()
    if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {})
  }
  return ctx
}

interface ToneOpts {
  freq: number
  dur?: number
  type?: OscillatorType
  gain?: number
  slideTo?: number
  delay?: number
}

function tone(ac: AudioContext, { freq, dur = 0.15, type = 'sine', gain = 0.12, slideTo, delay = 0 }: ToneOpts): void {
  const t0 = ac.currentTime + delay
  const osc = ac.createOscillator()
  const g = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g).connect(ac.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

function noise(ac: AudioContext, dur = 0.2, gain = 0.1): void {
  const t0 = ac.currentTime
  const frames = Math.floor(ac.sampleRate * dur)
  const buffer = ac.createBuffer(1, frames, ac.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1
  const src = ac.createBufferSource()
  src.buffer = buffer
  const filter = ac.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 1200
  const g = ac.createGain()
  g.gain.setValueAtTime(gain, t0)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(filter).connect(g).connect(ac.destination)
  src.start(t0)
}

const cues: Record<Cue, (ac: AudioContext) => void> = {
  pop: (ac) => tone(ac, { freq: 520, slideTo: 880, dur: 0.12, type: 'triangle', gain: 0.14 }),
  unpop: (ac) => tone(ac, { freq: 480, slideTo: 220, dur: 0.12, type: 'triangle', gain: 0.12 }),
  whoosh: (ac) => noise(ac, 0.35, 0.08),
  coin: (ac) => {
    tone(ac, { freq: 988, dur: 0.08, type: 'square', gain: 0.1 })
    tone(ac, { freq: 1319, dur: 0.12, type: 'square', gain: 0.1, delay: 0.08 })
  },
  tick: (ac) => tone(ac, { freq: 660, dur: 0.04, type: 'square', gain: 0.06 }),
  fanfare: (ac) => {
    ;[523, 659, 784, 1047].forEach((f, i) => tone(ac, { freq: f, dur: 0.22, type: 'sawtooth', gain: 0.09, delay: i * 0.1 }))
  },
  tada: (ac) => {
    tone(ac, { freq: 784, dur: 0.16, type: 'triangle', gain: 0.12 })
    tone(ac, { freq: 1047, dur: 0.3, type: 'triangle', gain: 0.12, delay: 0.14 })
    noise(ac, 0.25, 0.05)
  },
  nope: (ac) => tone(ac, { freq: 220, slideTo: 110, dur: 0.25, type: 'sawtooth', gain: 0.1 }),
}

export const CBSound = {
  enabled: true,
  play(cue: Cue): void {
    if (!this.enabled) return
    const ac = getAudioContext()
    if (!ac) return
    cues[cue](ac)
  },
}

export type { Cue }
