// src/lib/clips.ts
// Phonics clip player: decoded mp3s on the shared Web Audio context (see audio.ts).
// Clips live at public/sounds/phonics/<phoneme>.mp3 (spec: Read & Feed, "Audio").
// Behind the same sound toggle as CBSound. Safe no-op without Web Audio (jsdom).
import { CBSound, getAudioContext } from './audio'
import type { PhonemeId } from './read/types'

export const CLIP_BASE = '/sounds/phonics'

/** How long past a clip's length playClip waits for `ended` before it gives up on the clip. */
const END_GRACE_MS = 1000

const buffers = new Map<PhonemeId, AudioBuffer>()
const loading = new Map<PhonemeId, Promise<AudioBuffer | null>>()

/** One stopper per clip loading or playing and per sequence gap: stopClips() runs them all. */
const stoppers = new Set<() => void>()
/** Bumped by stopClips(), so a sequence that began before it takes no further step. */
let generation = 0

function load(id: PhonemeId): Promise<AudioBuffer | null> {
  const cached = buffers.get(id)
  if (cached) return Promise.resolve(cached)
  const inFlight = loading.get(id)
  if (inFlight) return inFlight
  const ac = getAudioContext()
  if (!ac) return Promise.resolve(null)
  const pending = fetch(`${CLIP_BASE}/${id}.mp3`)
    .then((res) => {
      if (!res.ok) throw new Error(`clip ${id}: HTTP ${res.status}`)
      return res.arrayBuffer()
    })
    .then((data) => ac.decodeAudioData(data))
    .then((buffer) => {
      buffers.set(id, buffer)
      return buffer
    })
    .catch(() => null) // a missing or broken clip plays as silence
    .finally(() => loading.delete(id))
  loading.set(id, pending)
  return pending
}

/** load(id), but settling with null as soon as stopClips() runs. */
function loadUnlessStopped(id: PhonemeId): Promise<AudioBuffer | null> {
  return new Promise((resolve) => {
    const stop = () => resolve(null)
    stoppers.add(stop)
    void load(id).then((buffer) => {
      stoppers.delete(stop)
      resolve(buffer)
    })
  })
}

/** Waits `ms`, or less if stopClips() runs first. */
function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      stoppers.delete(done)
      resolve()
    }
    const timer = setTimeout(done, ms)
    stoppers.add(done)
  })
}

/** Warm the cache so the first tap doesn't wait on the network. */
export function preloadClips(ids: readonly PhonemeId[]): void {
  for (const id of ids) void load(id)
}

/** Resume the shared context. Call from a tap handler: iOS only unlocks audio inside a gesture. */
export function unlockAudio(): void {
  getAudioContext()
}

/**
 * Silences every clip: stops the ones playing, drops the ones still loading (they never start)
 * and ends a running sequence before its next step. Their promises resolve at once. Call it when
 * leaving a screen, switching child or starting over.
 */
export function stopClips(): void {
  generation += 1
  const pending = [...stoppers]
  stoppers.clear()
  for (const stop of pending) stop()
}

/**
 * Plays one clip. Resolves when it ends, immediately if muted, missing or unsupported, at once
 * when stopClips() runs, and at the latest END_GRACE_MS after it should have ended: a suspended
 * or interrupted iOS context never fires `ended`, and whatever is chained after the clip
 * (speech, the sounding-out hint) must not hang on it.
 */
export async function playClip(id: PhonemeId): Promise<void> {
  if (!CBSound.enabled) return
  const ac = getAudioContext()
  if (!ac) return
  const started = generation
  const buffer = await loadUnlessStopped(id)
  if (!buffer || !CBSound.enabled || started !== generation) return // muted or stopped while loading
  await new Promise<void>((resolve) => {
    const source = ac.createBufferSource()
    source.buffer = buffer
    source.connect(ac.destination)
    const settle = () => {
      clearTimeout(giveUp)
      source.onended = null
      stoppers.delete(halt)
      resolve()
    }
    const halt = () => {
      settle()
      try {
        source.stop() // so it can't play on, or late if the context resumes
      } catch {
        // already stopped
      }
    }
    const giveUp = setTimeout(halt, buffer.duration * 1000 + END_GRACE_MS)
    source.onended = settle
    stoppers.add(halt)
    source.start()
  })
}

/**
 * Plays clips one after another with a gap, calling onStep(i) as clip i starts, so the
 * sounding-out hint can light tile i in step. Steps fire even when muted. The last step is held
 * for one more gap before it settles, so its tile shows too when a clip ends at once (muted,
 * missing). stopClips() ends it before its next step, or ends the hold, at once.
 */
export async function playSequence(ids: readonly PhonemeId[], gapMs = 250, onStep?: (i: number) => void): Promise<void> {
  const started = generation
  for (let i = 0; i < ids.length && started === generation; i++) {
    if (i > 0) {
      await pause(gapMs)
      if (started !== generation) return
    }
    onStep?.(i)
    await playClip(ids[i])
  }
  if (ids.length > 0 && started === generation) await pause(gapMs)
}
