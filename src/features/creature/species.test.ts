import { describe, expect, it } from 'vitest'
import { CLIP_NAMES, STARTER_SPECIES, clipFor, speciesFor } from './species'

describe('starter species registry', () => {
  it('offers at least 3 starters with unique keys', () => {
    expect(STARTER_SPECIES.length).toBeGreaterThanOrEqual(3)
    const keys = STARTER_SPECIES.map((s) => s.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('every species declares every clip with sane metadata', () => {
    for (const species of STARTER_SPECIES) {
      for (const name of CLIP_NAMES) {
        const clip = species.clips[name]
        expect(clip.src).toContain(`/sprites/${species.key}/`)
        expect(clip.frameCount).toBeGreaterThan(0)
        expect(clip.fps).toBeGreaterThan(0)
      }
    }
  })

  it('speciesFor finds by key and falls back to the first starter for unknown keys', () => {
    expect(speciesFor('ember').key).toBe('ember')
    expect(speciesFor('nonsense').key).toBe(STARTER_SPECIES[0].key)
  })

  it('clipFor falls back to idle for a clip name the species lacks', () => {
    const species = STARTER_SPECIES[0]
    // simulate art-not-ready by asking for a clip we removed
    const stripped = { ...species, clips: { ...species.clips } }
    // @ts-expect-error — deliberately deleting to simulate missing art
    delete stripped.clips.celebrate
    expect(clipFor(stripped, 'celebrate')).toBe(stripped.clips.idle)
  })
})
