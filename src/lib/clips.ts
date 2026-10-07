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

/** Warm the cache so the first tap doesn't wait on the network. */
export function preloadClips(ids: readonly PhonemeId[]): void {
  for (const id of ids) void load(id)
}

/** Resume the shared context. Call from a tap handler: iOS only unlocks audio inside a gesture. */
export function unlockAudio(): void {
  getAudioContext()
}

/**
 * Plays one clip. Resolves when it ends, immediately if muted, missing or unsupported, and at
 * the latest END_GRACE_MS after it should have ended: a suspended or interrupted iOS context
 * never fires `ended`, and whatever is chained after the clip (speech, the sounding-out hint)
 * must not hang on it.
 */
export async function playClip(id: PhonemeId): Promise<void> {
  if (!CBSound.enabled) return
  const ac = getAudioContext()
  if (!ac) return
  const buffer = await load(id)
  if (!buffer || !CBSound.enabled) return // muted while the clip was loading
  await new Promise<void>((resolve) => {
    const source = ac.createBufferSource()
    source.buffer = buffer
    source.connect(ac.destination)
    const giveUp = setTimeout(() => {
      source.onended = null
      try {
        source.stop() // so it can't play late if the context resumes
      } catch {
        // already stopped
      }
      resolve()
    }, buffer.duration * 1000 + END_GRACE_MS)
    source.onended = () => {
      clearTimeout(giveUp)
      resolve()
    }
    source.start()
  })
}

/**
 * Plays clips one after another with a gap, calling onStep(i) as clip i starts, so the
 * sounding-out hint can light tile i in step. Steps fire even when muted.
 */
export async function playSequence(ids: readonly PhonemeId[], gapMs = 250, onStep?: (i: number) => void): Promise<void> {
  for (let i = 0; i < ids.length; i++) {
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, gapMs))
    onStep?.(i)
    await playClip(ids[i])
  }
}
