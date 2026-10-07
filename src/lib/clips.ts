// src/lib/clips.ts
// Phonics clip player: decoded mp3s on the shared Web Audio context (see audio.ts).
// Clips live at public/sounds/phonics/<phoneme>.mp3 (spec: Read & Feed, "Audio").
// Behind the same sound toggle as CBSound. Safe no-op without Web Audio (jsdom).
import { CBSound, getAudioContext } from './audio'

export const CLIP_BASE = '/sounds/phonics'

const buffers = new Map<string, AudioBuffer>()
const loading = new Map<string, Promise<AudioBuffer | null>>()

function load(id: string): Promise<AudioBuffer | null> {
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
export function preloadClips(ids: readonly string[]): void {
  for (const id of ids) void load(id)
}

/** Resume the shared context. Call from a tap handler: iOS only unlocks audio inside a gesture. */
export function unlockAudio(): void {
  getAudioContext()
}

/** Plays one clip; resolves when it ends (immediately if muted, missing or unsupported). */
export async function playClip(id: string): Promise<void> {
  if (!CBSound.enabled) return
  const ac = getAudioContext()
  if (!ac) return
  const buffer = await load(id)
  if (!buffer) return
  await new Promise<void>((resolve) => {
    const source = ac.createBufferSource()
    source.buffer = buffer
    source.connect(ac.destination)
    source.onended = () => resolve()
    source.start()
  })
}

/**
 * Plays clips one after another with a gap, calling onStep(i) as clip i starts, so the
 * sounding-out hint can light tile i in step. Steps fire even when muted.
 */
export async function playSequence(ids: readonly string[], gapMs = 250, onStep?: (i: number) => void): Promise<void> {
  for (let i = 0; i < ids.length; i++) {
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, gapMs))
    onStep?.(i)
    await playClip(ids[i])
  }
}
